#!/usr/bin/env python3
"""Overlay the marfa running header on an English case PDF while keeping its text layer.

Usage: python3 scripts/add_case_header.py <body.pdf> <out.pdf>
The body PDF must leave a 38 mm top margin (see generate_wework_case.py).
Replaces the older rasterising step in convert-english-to-weasyprint.py, which produced image-only PDFs.
Requires: weasyprint, pypdf.
"""
import importlib.util
import io
import os
import sys

import weasyprint
from pypdf import PdfReader, PdfWriter

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("conv", os.path.join(HERE, "convert-english-to-weasyprint.py"))
conv = importlib.util.module_from_spec(spec)
spec.loader.exec_module(conv)
CAIRO = os.path.abspath(os.path.join(HERE, "..", "fonts", "Cairo.ttf"))
FONT_FACE = f"@font-face {{ font-family: 'Cairo'; src: url('file://{CAIRO}'); font-weight: 200 1000; }}"


def main(src: str, out: str) -> None:
    body = PdfReader(src)
    n = len(body.pages)
    pages = "<div style='page-break-after:always'>&nbsp;</div>" * (n - 1) + "<div>&nbsp;</div>"
    html = f"<html><head><meta charset='UTF-8'><style>{FONT_FACE}{conv.CSS}</style></head><body>{conv.HEADER_HTML}{pages}</body></html>"
    writer = PdfWriter(clone_from=PdfReader(io.BytesIO(weasyprint.HTML(string=html).write_pdf())))
    for i, page in enumerate(body.pages):
        writer.pages[i].merge_page(page)
    writer.write(out)
    print(f"{out}: {n} pages")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
