"""Splits documents into short, sentence-grouped chunks.

Long fixed-length windows dilute semantic signals: when several different
risk clauses share one 100-word chunk, the embedding averages them out and
none matches strongly. Chunking by sentence keeps each clause concentrated
so SBERT similarity scores stay high and precise.
"""
import re

# Splits on sentence-ending punctuation followed by whitespace and an
# uppercase letter / digit / opening bracket. This avoids splitting inside
# abbreviations like "Mr. Smith" or decimal numbers.
_SENTENCE_SPLIT = re.compile(r"(?<=[.!?])\s+(?=[A-Z0-9(])")


def create_overlap_chunks(text: str, chunk_size: int = 3, overlap: int = 1) -> list:
    """Groups sentences into overlapping chunks.

    Args:
        text: Cleaned, anonymized document text.
        chunk_size: Number of sentences per chunk (default 3).
        overlap: How many sentences from the previous chunk carry over
            into the next (default 1, preserving context across chunks).

    Returns:
        A list of chunk strings in document order.
    """
    sentences = [sentence.strip() for sentence in _SENTENCE_SPLIT.split(text) if sentence.strip()]
    chunks = []
    step = max(1, chunk_size - overlap)

    for index in range(0, len(sentences), step):
        chunk = " ".join(sentences[index:index + chunk_size])
        chunks.append(chunk)
        if index + chunk_size >= len(sentences):
            break

    return chunks
