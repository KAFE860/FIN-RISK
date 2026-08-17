import csv
import datetime
import io
import pickle

import numpy as np
from fastapi import FastAPI, UploadFile, File, Depends, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from config import SIMILARITY_THRESHOLD, MAX_UPLOAD_BYTES
from database import engine, Base, sync_schema, SessionLocal, RiskRegistry, DocumentLog, ExtractedFlag
from pipeline.embeddings import get_embedding, get_embeddings

app = FastAPI(title="Financial Risk Assessor API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

Base.metadata.create_all(bind=engine)
sync_schema()


def get_db():
    """Dependency that yields a database session and always closes it."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# --- Domain helpers ---

def risk_level_for(total_flags: int, pending_review: int) -> str:
    """Derives a label from raw and unverified flag counts."""
    if total_flags > 4:
        return "Critical"
    if total_flags > 2:
        return "High"
    if total_flags > 0:
        return "Low"
    return "Safe"


def serialize_document(doc: DocumentLog, db: Session) -> dict:
    """Builds the document row used by the dashboard."""
    flags = doc.flags
    total_flags = len(flags)
    pending_review = sum(1 for f in flags if f.review_status == "Unverified")
    confirmed = sum(1 for f in flags if f.review_status == "Confirmed")

    return {
        "id": doc.document_id,
        "name": doc.filename,
        "status": doc.status,
        "flags": total_flags,
        "pendingReview": pending_review,
        "confirmedFlags": confirmed,
        "riskLevel": risk_level_for(total_flags, pending_review),
        "date": doc.upload_timestamp.strftime("%m/%d/%Y") if doc.upload_timestamp else "",
    }


def match_risks(chunks, risk_registry, db: Session, document_id: int) -> int:
    """Scores every chunk against the registry and inserts a flag for the
    best-scoring chunk per risk category.

    Chunks are embedded in one batched SBERT call and compared against the
    (normalized) registry vectors with a single matrix product, which keeps
    whole-document analysis fast even for long filings.
    """
    clean_chunks = [chunk.strip() for chunk in chunks if chunk and chunk.strip()]
    if not clean_chunks:
        return 0

    chunk_vectors = get_embeddings(clean_chunks)  # (n_chunks, dim)
    chunk_vectors = chunk_vectors / np.linalg.norm(chunk_vectors, axis=1, keepdims=True)

    risk_vectors = []
    for risk in risk_registry:
        vector = np.asarray(pickle.loads(risk.embedding_vector), dtype=float)
        norm = np.linalg.norm(vector)
        risk_vectors.append(vector / norm if norm else vector)
    risk_matrix = np.vstack(risk_vectors)  # (n_risks, dim)

    similarities = chunk_vectors @ risk_matrix.T  # (n_chunks, n_risks)

    best_by_risk = {}
    for risk_index, risk in enumerate(risk_registry):
        scores = similarities[:, risk_index]
        best_index = int(np.argmax(scores))
        best_score = float(scores[best_index])
        if best_score >= SIMILARITY_THRESHOLD:
            best_by_risk[risk.risk_id] = (best_score, clean_chunks[best_index])

    for risk_id, (score, chunk) in best_by_risk.items():
        flag = ExtractedFlag(
            document_id=document_id,
            anonymized_text=chunk,
            matched_risk_id=risk_id,
            similarity_score=round(score, 3),
            review_status="Unverified",
        )
        db.add(flag)

    return len(best_by_risk)


# --- Endpoints ---

@app.post("/api/upload")
async def upload_document(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    """Receives a PDF, runs the full NLP pipeline, and flags risks."""
    doc_log = DocumentLog(filename=file.filename, status="Processing")
    db.add(doc_log)
    db.commit()
    db.refresh(doc_log)

    try:
        file_bytes = await file.read()
        if len(file_bytes) > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail="File exceeds the 15 MB size limit.")

        if not file_bytes:
            raise HTTPException(status_code=400, detail="Uploaded file is empty.")

        from pipeline.extractor import extract_text
        from pipeline.anonymizer import anonymize_text
        from pipeline.chunker import create_overlap_chunks

        raw_text = extract_text(file_bytes)
        if not raw_text.strip():
            raise HTTPException(
                status_code=422,
                detail="No readable text found in the PDF. It may be scanned or image-only.",
            )

        clean_text = anonymize_text(raw_text)
        chunks = create_overlap_chunks(clean_text)

        risks = db.query(RiskRegistry).all()
        if not risks:
            raise HTTPException(
                status_code=500,
                detail="Risk registry is empty. Call /api/seed first.",
            )

        flag_count = match_risks(chunks, risks, db, doc_log.document_id)

        doc_log.status = "Completed"
        db.commit()
        return {
            "message": "Success",
            "document_id": doc_log.document_id,
            "flags": flag_count,
        }
    except HTTPException:
        doc_log.status = "Failed"
        db.commit()
        raise
    except Exception as exc:
        doc_log.status = "Failed"
        db.commit()
        raise HTTPException(status_code=500, detail=str(exc))


@app.get("/api/queue")
def get_review_queue(
    sort_by_score: bool = Query(False, description="Sort unverified flags by similarity score, highest first."),
    db: Session = Depends(get_db),
):
    """Fetches all unverified flags for the Human-in-the-Loop frontend."""
    query = db.query(ExtractedFlag).filter(ExtractedFlag.review_status == "Unverified")
    if sort_by_score:
        query = query.order_by(ExtractedFlag.similarity_score.desc())

    result = []
    for flag in query.all():
        result.append({
            "flag_id": flag.flag_id,
            "document_id": flag.document_id,
            "anonymized_text": flag.anonymized_text,
            "risk_category": flag.risk.risk_category if flag.risk else "Unknown",
            "similarity_score": float(flag.similarity_score),
            "filename": flag.document.filename if flag.document else "Unknown",
        })
    return result


class ReviewUpdate(BaseModel):
    status: str


@app.put("/api/review/{flag_id}")
def update_review_status(flag_id: int, review: ReviewUpdate, db: Session = Depends(get_db)):
    """Updates the status of a flag (Confirmed or False Alarm) from React."""
    if review.status not in {"Confirmed", "False Alarm"}:
        raise HTTPException(status_code=400, detail="Status must be Confirmed or False Alarm")

    flag = db.query(ExtractedFlag).filter(ExtractedFlag.flag_id == flag_id).first()
    if not flag:
        raise HTTPException(status_code=404, detail="Flag not found")

    flag.review_status = review.status
    flag.reviewed_at = datetime.datetime.utcnow()
    db.commit()
    return {"message": f"Flag {flag_id} updated to {review.status}."}


@app.get("/api/documents")
def get_documents(db: Session = Depends(get_db)):
    """Fetches all processed documents for the dashboard."""
    docs = db.query(DocumentLog).order_by(DocumentLog.upload_timestamp.desc()).all()
    return [serialize_document(doc, db) for doc in docs]


@app.get("/api/documents/{document_id}")
def get_document_detail(document_id: int, db: Session = Depends(get_db)):
    """Fetches one document plus the full breakdown of its flags."""
    doc = db.query(DocumentLog).filter(DocumentLog.document_id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    flags = []
    for flag in doc.flags:
        flags.append({
            "flag_id": flag.flag_id,
            "anonymized_text": flag.anonymized_text,
            "risk_category": flag.risk.risk_category if flag.risk else "Unknown",
            "similarity_score": float(flag.similarity_score),
            "review_status": flag.review_status,
        })

    return {**serialize_document(doc, db), "flags": flags}


@app.get("/api/stats")
def get_stats(db: Session = Depends(get_db)):
    """Aggregated metrics for the dashboard summary cards."""
    flags = db.query(ExtractedFlag).all()
    total_documents = db.query(DocumentLog).count()
    total_flags = len(flags)
    pending_review = sum(1 for f in flags if f.review_status == "Unverified")
    confirmed = sum(1 for f in flags if f.review_status == "Confirmed")

    by_category = {}
    for flag in flags:
        category = flag.risk.risk_category if flag.risk else "Unknown"
        by_category[category] = by_category.get(category, 0) + 1

    return {
        "totalDocuments": total_documents,
        "totalFlags": total_flags,
        "pendingReview": pending_review,
        "confirmedFlags": confirmed,
        "byCategory": by_category,
    }


@app.get("/api/export")
def export_documents(db: Session = Depends(get_db)):
    """Streams every processed document as a CSV report for analysts."""
    docs = db.query(DocumentLog).order_by(DocumentLog.upload_timestamp.desc()).all()
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow([
        "Document Name", "Upload Date", "Status", "Total Flags",
        "Pending Review", "Confirmed", "Risk Level",
    ])

    for doc in docs:
        row = serialize_document(doc, db)
        writer.writerow([
            row["name"], row["date"], row["status"], row["flags"],
            row["pendingReview"], row["confirmedFlags"], row["riskLevel"],
        ])

    buffer.seek(0)
    filename = f"risk-report-{datetime.date.today().isoformat()}.csv"
    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.get("/api/sample")
def get_sample_document():
    """Streams a ready-made loan-agreement PDF laced with risk clauses so you
    can test the full pipeline without hunting for a real filing."""
    from sample_document import build_sample_pdf

    return Response(
        content=build_sample_pdf(),
        media_type="application/pdf",
        headers={
            "Content-Disposition": 'attachment; filename="sample-loan-agreement.pdf"',
        },
    )


@app.post("/api/seed")
def seed_database(db: Session = Depends(get_db)):
    """Helper route: adds a sample risk registry so the app works immediately."""
    if db.query(RiskRegistry).first():
        return {"message": "Already seeded. Delete rows from risk_registry to reseed."}

    samples = [
        ("Liquidity Risk",
         "The company lacks sufficient cash on hand to cover upcoming debt obligations or operational expenses."),
        ("Credit Risk",
         "Clients or partners are failing to meet their monthly payment obligations, leading to potential default."),
        ("Operational Risk",
         "Internal processes, systems, or security protocols have failed, resulting in compromised data."),
        ("Market Risk",
         "The portfolio is highly exposed to adverse movements in equity prices, interest rates, or commodity prices."),
        ("Regulatory Compliance Risk",
         "The entity is at risk of violating SEC, FINRA, or banking regulations, exposing it to fines and legal action."),
        ("Fraud Risk",
         "Unexplained discrepancies in financial records suggest possible misappropriation of funds or fraudulent activity."),
        ("Reputational Risk",
         "Negative public perception from disclosed violations could damage brand trust and customer retention."),
        ("Interest Rate Risk",
         "Earnings are sensitive to changes in benchmark interest rates, threatening net interest margin."),
        ("Concentration Risk",
         "A large share of revenue depends on a single client, sector, or geographic region."),
        ("Cybersecurity Risk",
         "Inadequate data protection controls expose customer information to breach and regulatory penalties."),
    ]

    for category, description in samples:
        vector = get_embedding(description)
        risk = RiskRegistry(
            risk_category=category,
            risk_description=description,
            embedding_vector=pickle.dumps(vector),
        )
        db.add(risk)
    db.commit()
    return {"message": f"Seeded {len(samples)} risk indicators."}
