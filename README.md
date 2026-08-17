# Financial Risk Assessor

An automated financial document risk assessment app. Upload financial PDFs and the system extracts, anonymizes, and semantically matches contract clauses against a known registry of financial risk indicators.

## How It Works

1. **Upload** – A financial PDF (SEC filing, loan application, contract) is uploaded in the React frontend.
2. **Extract** – `pdfminer.six` pulls raw text out of the PDF.
3. **Anonymize** – `spaCy` replaces PII (names, orgs, dates, money) with `<TAG>` placeholders for privacy compliance.
4. **Chunk** – Text is split into overlapping 100-word chunks so context survives sentence boundaries.
5. **Match** – Sentence-BERT (`all-MiniLM-L6-v2`) embeds each chunk and computes cosine similarity against every seeded risk indicator. Chunks scoring ≥ 0.70 become flags (best-scoring chunk per risk category, so overlapping chunks don't duplicate).
6. **Human-in-the-Loop** – Analysts confirm or reject each flag in the Review Queue. Every decision is written back to PostgreSQL for the historical risk profile.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19 + Vite + Tailwind CSS 4 |
| Backend | FastAPI (Python 3.11) |
| NLP | spaCy, pdfminer.six, SBERT (`sentence-transformers`) |
| Database | PostgreSQL 17 via SQLAlchemy |

## Project Structure

```
FINTECH/
├── backend/
│   ├── main.py               # FastAPI app + endpoints
│   ├── config.py             # Env-driven settings (DB URL, threshold, model)
│   ├── database.py           # SQLAlchemy models + dev schema sync
│   ├── requirements.txt
│   └── pipeline/
│       ├── extractor.py      # PDF → text (pdfminer.six)
│       ├── anonymizer.py     # PII redaction (spaCy)
│       ├── chunker.py        # Overlapping chunk splitting
│       └── embeddings.py     # SBERT embeddings + cosine similarity
└── frontend/my-auto-fin/
    └── src/
        ├── App.jsx                   # Tab navigation (desktop + mobile)
        ├── api.js                    # API base URL
        └── components/
            ├── UploadSection.jsx     # PDF upload
            ├── RiskDashboard.jsx     # Stats, category breakdown, export
            ├── DocumentDetailModal.jsx
            ├── HumanInTheLoopQueue.jsx
            └── ReviewCard.jsx
```

## Prerequisites

- Python 3.11+
- Node.js 18+
- PostgreSQL running locally

## Backend Setup

```bash
cd backend
python -m venv venv
venv\Scripts\activate            # Windows
# source venv/bin/activate      # macOS / Linux

pip install -r requirements.txt
python -m spacy download en_core_web_sm

# Create the database (once)
psql -U postgres -c "CREATE DATABASE auto_fin;"

# Start the API
uvicorn main:app --reload --app-dir backend
```

The API is served at `http://127.0.0.1:8000`. On first boot it creates the tables automatically and the frontend's **Seed Data** button (or `POST /api/seed`) loads 10 sample risk indicators. The first analysis also downloads the SBERT model (~80 MB) on demand.

### Configuration (environment variables)

All defaults live in `backend/config.py`:

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `postgresql://postgres:kafe20@localhost:5432/auto_fin` | PostgreSQL connection string |
| `SIMILARITY_THRESHOLD` | `0.70` | Minimum cosine score to flag a clause |
| `MODEL_NAME` | `all-MiniLM-L6-v2` | SBERT embedding model |
| `MAX_UPLOAD_BYTES` | `15728640` (15 MB) | Upload size limit |

## Frontend Setup

```bash
cd frontend/my-auto-fin
npm install
npm run dev
```

Open `http://localhost:5173`. If your backend runs on a different port, update `src/api.js`.

## API Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/upload` | Upload a PDF, run the pipeline, return flags |
| `GET` | `/api/documents` | All processed documents |
| `GET` | `/api/documents/{id}` | One document with its full flag breakdown |
| `GET` | `/api/stats` | Aggregate totals + risk-by-category |
| `GET` | `/api/queue` | Unverified flags (`?sort_by_score=true` for highest first) |
| `PUT` | `/api/review/{flag_id}` | Set flag status: `Confirmed` or `False Alarm` |
| `GET` | `/api/export` | Download all documents as CSV |
| `POST` | `/api/seed` | Load sample risk indicators |

## Notes

- Scanned/image-only PDFs contain no extractable text and are rejected with a clear 422 message.
- The app ships a **development-only** permissive CORS policy (`allow_origins=["*"]`) — restrict it to your frontend origin before deploying.
- `sync_schema()` in `database.py` adds missing columns to existing tables so old databases keep working; it never drops or alters data.
