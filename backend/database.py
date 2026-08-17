from sqlalchemy import create_engine, Column, Integer, String, Text, LargeBinary, Numeric, ForeignKey, TIMESTAMP, inspect, text
from sqlalchemy.orm import declarative_base, sessionmaker, relationship
from datetime import datetime

from config import DATABASE_URL

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def sync_schema():
    """Lightweight dev migration: create_all() never alters existing tables,
    so add any columns that exist in the models but are missing from the DB."""
    inspector = inspect(engine)
    existing_tables = set(inspector.get_table_names())

    for table in Base.metadata.sorted_tables:
        if table.name not in existing_tables:
            continue
        existing_columns = {col["name"] for col in inspector.get_columns(table.name)}
        for column in table.columns:
            if column.name in existing_columns:
                continue
            col_type = column.type.compile(dialect=engine.dialect)
            nullable = "NULL" if column.nullable else "NOT NULL"
            ddl = f'ALTER TABLE "{table.name}" ADD COLUMN "{column.name}" {col_type} {nullable}'
            with engine.begin() as conn:
                conn.execute(text(ddl))

class RiskRegistry(Base):
    __tablename__ = "risk_registry"
    risk_id = Column(Integer, primary_key=True, index=True)
    risk_category = Column(String(100), nullable=False)
    risk_description = Column(Text, nullable=False)
    embedding_vector = Column(LargeBinary, nullable=False)  # Serialized numpy array

    flags = relationship("ExtractedFlag", back_populates="risk")

class DocumentLog(Base):
    __tablename__ = "document_logs"
    document_id = Column(Integer, primary_key=True, index=True)
    filename = Column(String(255), nullable=False)
    upload_timestamp = Column(TIMESTAMP, default=datetime.utcnow)
    status = Column(String(50), default='Processing')

    flags = relationship("ExtractedFlag", back_populates="document", cascade="all, delete-orphan")

class ExtractedFlag(Base):
    __tablename__ = "extracted_flags"
    flag_id = Column(Integer, primary_key=True, index=True)
    document_id = Column(Integer, ForeignKey("document_logs.document_id", ondelete="CASCADE"))
    anonymized_text = Column(Text, nullable=False)
    matched_risk_id = Column(Integer, ForeignKey("risk_registry.risk_id"))
    similarity_score = Column(Numeric(4, 3), nullable=False)
    review_status = Column(String(50), default='Unverified')
    reviewed_at = Column(TIMESTAMP, nullable=True)
    reviewer_notes = Column(Text, nullable=True)

    document = relationship("DocumentLog", back_populates="flags")
    risk = relationship("RiskRegistry", back_populates="flags")
