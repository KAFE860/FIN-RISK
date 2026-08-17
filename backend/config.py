"""Central configuration for the Financial Risk Assessor backend.

All values can be overridden via environment variables so credentials and
tuning knobs never live in source code.
"""
import os

# PostgreSQL connection string.
# Example: postgresql://postgres:password@localhost:5432/auto_fin
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://postgres:kafe20@localhost:5432/auto_fin",
)

# Minimum cosine similarity (0.0 - 1.0) for a chunk to be flagged as a risk.
SIMILARITY_THRESHOLD = float(os.getenv("SIMILARITY_THRESHOLD", "0.70"))

# SBERT model used to embed risk descriptions and document chunks.
MODEL_NAME = os.getenv("MODEL_NAME", "all-MiniLM-L6-v2")

# Maximum allowed upload size in bytes (15 MB).
MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_BYTES", str(15 * 1024 * 1024)))
