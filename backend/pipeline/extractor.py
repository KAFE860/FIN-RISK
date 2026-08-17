from pdfminer.high_level import extract_text as extract_pdf_text
import io

def extract_text(file_bytes: bytes) -> str:
    """Extracts raw string text directly from PDF bytes."""
    return extract_pdf_text(io.BytesIO(file_bytes))