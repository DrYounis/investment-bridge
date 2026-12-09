"""Shared config for the academic-modules scripts."""
# Module ids whose LEGAL READ is done (real, named companies). Only these 'public-record' modules go public.
# Fictional/disguised modules are always publishable. Example after review: {"5.3", "6.4"}
LEGAL_CLEARED: set[str] = set()

def is_published(source_type: str, module: str) -> bool:
    return source_type != "public-record" or module in LEGAL_CLEARED
