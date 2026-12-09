#!/usr/bin/env python3
"""
Session documents -> PDFs, two per episode, using the design standard (design/marfa-tokens.json).

Reads   content/sessions/<code>-<slug>.presenter.md   (presenter guide: opening script, flow, closing, "do not say")
        content/sessions/<code>-<slug>.student.md     (participant sheet: where it fits, prep, tool, after)
Writes  presenter -> session-presenter-local/session-<code>-<slug>-presenter-ar.pdf  (NEVER public; upload with --upload)
        student   -> public/case-studies/sessions/session-<code>-<slug>-student-ar.pdf

  python3 scripts/generate_session_docs.py                # all sessions
  python3 scripts/generate_session_docs.py --only 3.11    # one episode
  python3 scripts/generate_session_docs.py --upload       # also upload presenter PDFs to the private 'instructor-guides' bucket

Footer stamp comes from content/sessions/review-status.json ({"3.11": {"reviewed": "2026-12-10"}}); missing = draft.
"""
import argparse, json, re, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import markdown
from weasyprint import HTML
from generate_academic_module_pdfs import (TOKENS, FONT, build_css, replace_missing_glyphs,
                                            keep_short_tables, split_fm, isolate_ranges,
                                            disclaimer_html)

ROOT = Path(__file__).resolve().parent.parent
SESSIONS = ROOT / "content" / "sessions"
PRESENTER_OUT = ROOT / "session-presenter-local"
STUDENT_OUT = ROOT / "public" / "case-studies" / "sessions"
REVIEW_FILE = SESSIONS / "review-status.json"
REVIEWS = json.loads(REVIEW_FILE.read_text(encoding="utf-8")) if REVIEW_FILE.exists() else {}

REFS_CSS = "div.refs { direction: ltr; text-align: left; font-size: 9.5pt; line-height: 1.6; } li.ref-ltr { text-align: left; }"

def extra_css() -> str:
    """Script lines (blockquotes) are what the presenter reads aloud: larger, tinted, edged in gold."""
    c, w = TOKENS["color"], TOKENS["font"]["weight"]
    return REFS_CSS + f"""
blockquote {{ background: {c['paper']}; border-right: 4px solid {c['gold']}; margin: 2mm 0 3mm; padding: 2mm 5mm;
              font-size: 11.5pt; font-weight: {w['body']}; break-inside: avoid; }}
blockquote p {{ margin: 0 0 1.5mm; }}
"""

def ltr_latin_items(html: str) -> str:
    """List items that start in Latin script (bibliographic references) must run left-to-right,
    otherwise the bidi algorithm scrambles punctuation and order inside the RTL page."""
    return re.sub(r"<li>(?=\s*(?:<[^>]+>\s*)*[A-Za-z])", '<li dir="ltr" class="ref-ltr">', html)

def drop_empty_headers(html: str) -> str:
    """Key/value tables are written with an empty markdown header (| | |); don't render it as a dark bar."""
    return re.sub(r"<thead>\s*<tr>(?:\s*<th>\s*</th>)+\s*</tr>\s*</thead>", "", html)

def stamp(code: str) -> str:
    done = (REVIEWS.get(code) or {}).get("reviewed")
    return f"تمت المراجعة {done}" if done else "مسودة — قيد المراجعة"

def render(md: Path, kind: str) -> bytes:
    fm, body = split_fm(md.read_text(encoding="utf-8"))
    html_body = keep_short_tables(ltr_latin_items(drop_empty_headers(replace_missing_glyphs(isolate_ranges(
        markdown.markdown(body, extensions=["tables", "sane_lists"]))))), max_rows=6)
    code = str(fm.get("episode", ""))
    banner = '<div class="banner">للمقدّم فقط — لا يُوزَّع على المشاركين</div>' if kind == "presenter" else ""
    kind_label = "دليل المقدّم" if kind == "presenter" else "ورقة المشارك"
    css = build_css(True, stamp(code)) + extra_css()
    doc = f"""<!doctype html><html lang="ar"><head><meta charset="utf-8"><style>{css}</style></head>
<body dir="rtl">
<div id="hdr"><div class="brand">مرفأ · marfa.sa</div><div class="sub">بيت الحكمة — {kind_label} — {code} · {fm.get('title_ar','')}</div></div>
{banner}{html_body}{disclaimer_html('ar')}</body></html>"""
    return HTML(string=doc, base_url=str(ROOT)).write_pdf()

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only")
    ap.add_argument("--upload", action="store_true")
    a = ap.parse_args()
    if not FONT.exists():
        sys.exit(f"missing font: {FONT}")
    PRESENTER_OUT.mkdir(exist_ok=True)
    STUDENT_OUT.mkdir(parents=True, exist_ok=True)
    sb = None
    if a.upload:
        import os
        from dotenv import load_dotenv
        from supabase import create_client
        load_dotenv(ROOT / ".env.local")
        url = os.getenv("NEXT_PUBLIC_SUPABASE_URL") or os.getenv("SUPABASE_URL")
        key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
        if not (url and key):
            sys.exit("need SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY for --upload")
        sb = create_client(url, key)
    n = 0
    for md in sorted(SESSIONS.glob("*.md")):
        for kind in ("presenter", "student"):
            if not md.name.endswith(f".{kind}.md"):
                continue
            stem = md.name[: -len(f".{kind}.md")]               # "3.11-stc"
            if a.only and stem.split("-", 1)[0] != a.only:
                continue
            name = f"session-{stem.replace('.', '-')}-{kind}-ar.pdf"  # no dots: instructor API filename guard
            pdf = render(md, kind)
            dest = (PRESENTER_OUT if kind == "presenter" else STUDENT_OUT) / name
            dest.write_bytes(pdf)
            print(f"{'OK ' if pdf[:4]==b'%PDF' else 'BAD'} {dest.relative_to(ROOT)}  {len(pdf)//1024} KB")
            if kind == "presenter" and sb:
                sb.storage.from_("instructor-guides").upload(
                    dest.name, pdf, {"content-type": "application/pdf", "upsert": "true"})
                print("   uploaded ->", dest.name)
            n += 1
    print(f"{n} PDFs")

if __name__ == "__main__":
    main()
