import spacy

# Note: Before running, you must download the spacy model in your terminal:
# python -m spacy download en_core_web_sm
try:
    nlp = spacy.load("en_core_web_sm")
except OSError:
    import spacy.cli
    spacy.cli.download("en_core_web_sm")
    nlp = spacy.load("en_core_web_sm")

def anonymize_text(raw_text: str) -> str:
    """Scans text and replaces sensitive entities with tags to ensure privacy compliance."""
    doc = nlp(raw_text)
    anonymized_segments = []
    
    # Target specific financial/personal identifiers
    sensitive_entities = ["PERSON", "ORG", "GPE", "DATE", "MONEY"]
    
    for token in doc:
        if token.ent_type_ in sensitive_entities:
            # Add <TAG> with trailing whitespace if it exists
            anonymized_segments.append(f"<{token.ent_type_}>{token.whitespace_}")
        else:
            anonymized_segments.append(token.text_with_ws)
            
    return "".join(anonymized_segments)