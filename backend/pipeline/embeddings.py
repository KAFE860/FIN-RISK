"""Dense vector embedding helpers built on Sentence-BERT (SBERT)."""
from functools import lru_cache

import numpy as np
from sentence_transformers import SentenceTransformer

from config import MODEL_NAME


@lru_cache(maxsize=1)
def get_model() -> SentenceTransformer:
    """Loads the SBERT model once per process (first call downloads it)."""
    return SentenceTransformer(MODEL_NAME)


def get_embedding(text: str) -> np.ndarray:
    """Converts a single text string into a dense vector."""
    return get_model().encode(text, normalize_embeddings=False)


def get_embeddings(texts) -> np.ndarray:
    """Batch-encodes many texts into a matrix of dense vectors.

    SBERT encodes lists far faster than repeated single-string calls, which
    keeps whole-document analysis (thousands of chunks) responsive.
    """
    return get_model().encode(list(texts), normalize_embeddings=False, batch_size=32)


def calculate_similarity(vec1: np.ndarray, vec2: np.ndarray) -> float:
    """Calculates cosine similarity between two vectors (returns 0.0 to 1.0)."""
    dot_product = np.dot(vec1, vec2)
    norm_a = np.linalg.norm(vec1)
    norm_b = np.linalg.norm(vec2)

    if norm_a == 0 or norm_b == 0:
        return 0.0

    return float(dot_product / (norm_a * norm_b))
