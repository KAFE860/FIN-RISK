"""Generates a sample loan-agreement PDF laced with risk indicators.

Serves as a ready-made test document: every clause is written to semantically
match one of the seeded risk categories (Liquidity, Credit, Concentration,
Regulatory, Fraud, Cybersecurity, Market, Interest Rate, Reputational) and it
includes PII (names, orgs, dates, money) so the spaCy anonymizer has something
to redact.
"""

SAMPLE_SENTENCES = [
    "LOAN AND SECURITY AGREEMENT",
    "This Loan and Security Agreement is made on January 15, 2026 between Meridian Capital Group (the Lender) and Northgate Holdings LLC (the Borrower), represented by John Adeyemi, Chief Financial Officer.",
    "The loan principal is $2,400,000 and the interest rate is tied to the 90-day Treasury yield, making the Borrower highly sensitive to changes in benchmark interest rates.",
    "The company currently lacks sufficient cash on hand to cover its upcoming debt obligations and operational expenses for the next two quarters.",
    "Several clients are failing to meet their monthly payment obligations, which may lead to potential default on receivables and higher credit losses.",
    "More than 70 percent of revenue is derived from a single client based in one geographic region, creating a critical concentration risk.",
    "Internal security protocols failed last quarter, resulting in compromised customer data and exposure to regulatory penalties.",
    "Unexplained discrepancies were identified in the financial records, suggesting possible misappropriation of funds or fraudulent activity.",
    "The entity may be in violation of SEC and FINRA regulations, exposing it to fines and legal action.",
    "Negative public perception of these disclosed violations could damage brand trust and customer retention.",
    "If market conditions deteriorate, the portfolio is highly exposed to adverse movements in equity prices and commodity prices.",
]


def _wrap(text: str, width: int = 80) -> list:
    """Splits a sentence into lines no wider than `width` characters."""
    words = text.split()
    lines = []
    current = ""
    for word in words:
        candidate = f"{current} {word}".strip()
        if len(candidate) > width and current:
            lines.append(current)
            current = word
        else:
            current = candidate
    if current:
        lines.append(current)
    return lines


def build_sample_pdf() -> bytes:
    """Builds a minimal, text-extractable PDF containing the risk clauses."""
    lines = []
    for sentence in SAMPLE_SENTENCES:
        lines.extend(_wrap(sentence))
        lines.append("")

    stream_lines = []
    for index, line in enumerate(lines):
        y_position = 720 - index * 20
        stream_lines.append(f"BT /F1 11 Tf 72 {y_position} Td ({line}) Tj ET")
    content = "\n".join(stream_lines).encode("latin-1")

    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
        b"/Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
        f"<< /Length {len(content)} >>\nstream\n".encode() + content + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]

    out = bytearray(b"%PDF-1.4\n")
    offsets = []
    for number, obj in enumerate(objects, start=1):
        offsets.append(len(out))
        out += f"{number} 0 obj\n".encode() + obj + b"\nendobj\n"

    xref_position = len(out)
    out += f"xref\n0 {len(objects) + 1}\n".encode()
    out += b"0000000000 65535 f \n"
    for offset in offsets:
        out += f"{offset:010d} 00000 n \n".encode()
    out += (
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\n"
        f"startxref\n{xref_position}\n%%EOF\n"
    ).encode()
    return bytes(out)
