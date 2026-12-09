#!/usr/bin/env python3
"""
Academic modules -> PDFs (WeasyPrint + Cairo), marfa branding, RTL for Arabic.

Reads   content/master-modules/<subject-folder>/<id>-<slug>{,.en,.tn,.tn.en}.md
Writes  student PDFs  -> public/case-studies/academic/<out>-{ar,en}.pdf   (public, ONLY published modules)
        unpublished student PDFs -> academic-hold-local/ (never public; see academic_modules_config.py)
        teaching notes -> academic-instructor-local/<out>-tn-{ar,en}.pdf  (NEVER public)
Upload  teaching notes -> Supabase private bucket 'instructor-guides' (flat names) with --upload

<out> = "academic-" + slug with dots replaced by hyphens (e.g. academic-5-3-boeing-737-max-production-2024).
Bucket filenames must match /^[A-Za-z0-9_\\-]+\\.pdf$/ (the instructor API's guard), so no dots.

Usage:
  python scripts/generate_academic_module_pdfs.py                 # all modules, no upload
  python scripts/generate_academic_module_pdfs.py --only 5.3      # one module
  python scripts/generate_academic_module_pdfs.py --upload        # also upload teaching notes
Env (only for --upload, from .env.local): NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
Deps: pip install weasyprint markdown pyyaml python-dotenv supabase
"""
import argparse, json, re, sys
from pathlib import Path

import markdown
import yaml
sys.path.insert(0, str(Path(__file__).resolve().parent))
from academic_modules_config import is_published
from weasyprint import HTML

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content" / "master-modules"
PUBLIC_OUT = ROOT / "public" / "case-studies" / "academic"
TN_OUT = ROOT / "academic-instructor-local"
HOLD_OUT = ROOT / "academic-hold-local"   # student PDFs of UNPUBLISHED modules (legal read pending) - git-ignored
TOKENS = json.loads((ROOT / "design" / "marfa-tokens.json").read_text(encoding="utf-8"))  # design standard v1
FONT = ROOT / TOKENS["font"]["file"]
# Optional review log (Phase 3). {"9.1": {"numbers": "2026-12-15"}} -> footer stamp. Missing = draft stamp.
REVIEW_FILE = CONTENT / "review-status.json"
REVIEWS = json.loads(REVIEW_FILE.read_text(encoding="utf-8")) if REVIEW_FILE.exists() else {}

KINDS = [  # (suffix, kind, lang) -- LONGEST suffix first so ".tn.en.md" is never read as ".en.md" or ".md"
    (".tn.en.md", "tn", "en"),
    (".tn.md", "tn", "ar"),
    (".en.md", "student", "en"),
    (".md", "student", "ar"),
]
FM_RE = re.compile(r"\A---\n(.*?)\n---\n", re.S)

def build_css(rtl: bool, stamp: str) -> str:
    """All fonts/colours/sizes come from design/marfa-tokens.json. No literals here."""
    c, f, p = TOKENS["color"], TOKENS["font"], TOKENS["pdf"]
    s, m, w = p["size_pt"], p["margin_mm"], f["weight"]
    fam = f"'{f['family']}', {f['fallback']}"
    side = "right" if rtl else "left"
    stamp_box = "bottom-left" if rtl else "bottom-right"
    return f"""
@font-face {{ font-family: '{f['family']}'; src: url('file://{FONT.as_posix()}'); font-weight: {w['body']} {w['bold']}; }}
@page {{
  size: {p['page']}; margin: {m['top']}mm {m['right']}mm {m['bottom']}mm {m['left']}mm;
  @top-center {{ content: element(hdr); }}
  @bottom-center {{ content: counter(page); font-family: {fam}; font-size: {s['footer']}pt; color: {c['muted']}; }}
  @{stamp_box} {{ content: "{stamp}"; font-family: {fam}; font-size: {s['footer']}pt; color: {c['muted']}; }}
}}
#hdr {{ position: running(hdr); background: {c['ink']}; border-bottom: 3px solid {c['gold']};
       padding: 3mm 6mm; font-family: {fam}; width: 178mm; box-sizing: border-box; }}
#hdr .brand {{ color: {c['gold']}; font-weight: {w['bold']}; font-size: {s['header']}pt; }}
#hdr .sub {{ color: {c['paper']}; font-size: {s['header_sub']}pt; }}
html {{ font-family: {fam}; font-size: {s['body']}pt; font-weight: {w['body']}; line-height: {p['line_height']}; color: {c['ink']}; }}
body[dir=rtl] {{ direction: rtl; text-align: right; }} body[dir=ltr] {{ direction: ltr; text-align: left; }}
h1, h2, h3, th, strong, b {{ font-weight: {w['bold']}; }}
h1 {{ color: {c['ink']}; font-size: {s['h1']}pt; border-bottom: 2px solid {c['gold']}; padding-bottom: 3mm; margin: 0 0 4mm; }}
h2 {{ color: {c['gold-deep']}; font-size: {s['h2']}pt; margin: 7mm 0 2mm; break-after: avoid; }}
h3 {{ color: {c['ink']}; font-size: {s['h3']}pt; margin: 5mm 0 1.5mm; break-after: avoid; }}
table {{ border-collapse: collapse; width: 100%; margin: 3mm 0 4mm; font-size: {s['table']}pt; }}
tr {{ break-inside: avoid; }}
table.keep {{ break-inside: avoid; }}
p:has(+ table) {{ break-after: avoid; }}
th {{ background: {c['ink']}; color: {c['gold']}; padding: 2mm 3mm; }}
td {{ border: 1px solid {c['line']}; padding: 2mm 3mm; vertical-align: top; }}
tr:nth-child(even) td {{ background: {c['paper']}; }}
hr {{ border: 0; border-top: 1px solid {c['line']}; margin: 5mm 0; }}
em {{ color: {c['muted']}; font-style: normal; }}
.banner {{ background: {c['paper']}; border: 1.5px solid {c['alert']}; color: {c['alert']}; padding: 2mm 4mm;
          font-weight: {w['bold']}; margin-bottom: 4mm; border-radius: 2mm; }}
ol, ul {{ padding-{side}: 6mm; }} li {{ margin-bottom: 1.2mm; }}
svg.arrow {{ vertical-align: middle; margin: 0 0.15em; }}
.disclaimer {{ margin-top: 8mm; padding: 3mm 4mm; border-top: 1px solid {c['line']}; font-size: {s['footer']}pt; color: {c['muted']}; line-height: 1.6; break-inside: avoid; }}
span.ltr {{ direction: ltr; unicode-bidi: isolate; white-space: nowrap; }}
ul ul, ol ul {{ list-style-type: disc; }}  /* Cairo has no hollow bullet; default ◦ falls back to a system font */
"""

# Cairo has no arrow glyphs; without this WeasyPrint silently falls back to a system font.
# Draw arrows as inline SVG in the text colour so every PDF embeds Cairo only.
_ARROW_PATH = {"→": "M1 5h11M8 1l4 4-4 4", "←": "M13 5H2M6 1L2 5l4 4"}
def _arrow_svg(ch: str) -> str:
    return ('<svg class="arrow" viewBox="0 0 14 10" width="0.9em" height="0.65em">'
            f'<path d="{_ARROW_PATH[ch]}" fill="none" stroke="currentColor" stroke-width="1.6" '
            'stroke-linecap="round" stroke-linejoin="round"/></svg>')
def replace_missing_glyphs(html: str) -> str:
    for ch in _ARROW_PATH:
        html = html.replace(ch, _arrow_svg(ch))
    return html

_RANGE_RE = re.compile(r"(?<![\w.])(\d[\d,.%]*\s?[–-]\s?\d[\d,.%]*)(?![\w])")
def isolate_ranges(html: str) -> str:
    """In RTL text "0–10" is displayed as "10–0" by the bidi algorithm. Keep number ranges left-to-right.
    Run on markdown output BEFORE any SVG is inserted (SVG path data contains digit-hyphen-digit)."""
    parts = re.split(r"(<[^>]+>)", html)  # never touch tags/attributes
    return "".join(p if p.startswith("<") else _RANGE_RE.sub(r'<span class="ltr">\1</span>', p) for p in parts)

def keep_short_tables(html: str, max_rows: int = 8) -> str:
    """Short tables stay on one page (no 1-row orphans); long tables may break between rows."""
    def mark(m):
        return m.group(0).replace("<table>", '<table class="keep">', 1) if m.group(0).count("<tr") <= max_rows + 1 else m.group(0)
    return re.sub(r"<table>.*?</table>", mark, html, flags=re.S)

# Standard disclaimer, appended to EVERY generated PDF (academic modules, teaching notes, session documents).
DISCLAIMER = {
    "ar": ("<strong>إخلاء مسؤولية:</strong> هذه المادة لأغراض تعليمية فقط، وليست توصية أو نصيحة استثمارية أو مالية أو قانونية، "
           "ولا دعوة لشراء أي ورقة مالية أو بيعها أو الاحتفاظ بها. مرفأ جهة مستقلة لا تربطها أي علاقة أو شراكة أو تمثيل "
           "بالشركات المذكورة، وأسماء الشركات وعلاماتها ملك لأصحابها. المعلومات مأخوذة من مصادر منشورة حتى تاريخ إعداد المادة "
           "وقد لا تكون محدّثة؛ تحقّق من المصادر الأصلية قبل أي قرار."),
    "en": ("<strong>Disclaimer:</strong> This material is for education only. It is not investment, financial or legal advice, "
           "and not a recommendation to buy, sell or hold any security. Marfa is independent and has no affiliation, partnership "
           "or representation with the companies mentioned; company names and marks belong to their owners. Information comes "
           "from published sources as of preparation and may be out of date; check the original sources before any decision."),
}
def disclaimer_html(lang: str) -> str:
    return f'<div class="disclaimer">{DISCLAIMER["ar" if lang == "ar" else "en"]}</div>'

def review_stamp(module: str, rtl: bool) -> str:
    done = (REVIEWS.get(module) or {}).get("numbers")
    if done:
        return f"تمت مراجعة الأرقام {done}" if rtl else f"Figures reviewed {done}"
    return "مسودة — الأرقام قيد المراجعة" if rtl else "Draft — figures under review"

def split_fm(text):
    m = FM_RE.match(text)
    if not m:
        return {}, text
    return (yaml.safe_load(m.group(1)) or {}), text[m.end():]

def render(md_path: Path, kind: str, lang: str) -> bytes:
    fm, body = split_fm(md_path.read_text(encoding="utf-8"))
    html_body = keep_short_tables(replace_missing_glyphs(isolate_ranges(markdown.markdown(body, extensions=["tables", "sane_lists"]))))
    rtl = lang == "ar"
    banner = ""
    if kind == "tn":
        msg = "للميسّر فقط — لا يُوزَّع على المشاركين" if rtl else "Facilitator only — do not distribute to participants"
        banner = f'<div class="banner">{msg}</div>'
    module = str(fm.get("module", ""))
    title = (fm.get("title_ar") if rtl else None) or fm.get("title_en", "")
    label = f"{module} · {title}"
    kind_label = ("دليل الميسّر" if rtl else "Teaching Note") if kind == "tn" else ("موديول أكاديمي" if rtl else "Academic Module")
    css = build_css(rtl, review_stamp(module, rtl))
    doc = f"""<!doctype html><html lang="{lang}"><head><meta charset="utf-8"><style>{css}</style></head>
<body dir="{'rtl' if rtl else 'ltr'}">
<div id="hdr"><div class="brand">مرفأ · marfa.sa</div><div class="sub">{kind_label} — {label}</div></div>
{banner}{html_body}{disclaimer_html(lang)}</body></html>"""
    return HTML(string=doc, base_url=str(ROOT)).write_pdf()

def discover(only=None):
    for md in sorted(CONTENT.glob("*/*.md")):
        for suffix, kind, lang in KINDS:
            if md.name.endswith(suffix):
                stem = md.name[: -len(suffix)]
                mod = stem.split("-", 1)[0]
                if only and mod != only:
                    continue
                yield md, stem, mod, kind, lang
                break

def out_name(stem):  # "5.3-boeing-..." -> "academic-5-3-boeing-..."
    return "academic-" + stem.replace(".", "-")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", help="module id, e.g. 5.3")
    ap.add_argument("--upload", action="store_true", help="upload teaching notes to Supabase 'instructor-guides'")
    args = ap.parse_args()
    if not FONT.exists():
        sys.exit(f"missing font: {FONT}")
    PUBLIC_OUT.mkdir(parents=True, exist_ok=True)
    TN_OUT.mkdir(exist_ok=True)
    sb = None
    if args.upload:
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
    for md, stem, mod, kind, lang in discover(args.only):
        name = out_name(stem)
        pdf = render(md, kind, lang)
        if kind == "student":
            st = split_fm(md.read_text(encoding="utf-8"))[0].get("source_type", "")
            base = PUBLIC_OUT if is_published(st, mod) else HOLD_OUT
            base.mkdir(exist_ok=True)
            dest = base / f"{name}-{lang}.pdf"
        else:
            dest = TN_OUT / f"{name}-tn-{lang}.pdf"
        dest.write_bytes(pdf)
        print(f"{'OK ' if pdf[:4]==b'%PDF' else 'BAD'} {dest.relative_to(ROOT)}  {len(pdf)//1024} KB")
        if kind == "tn" and sb:
            sb.storage.from_("instructor-guides").upload(
                dest.name, pdf, {"content-type": "application/pdf", "upsert": "true"})
            print("   uploaded ->", dest.name)
        n += 1
    print(f"{n} PDFs")

if __name__ == "__main__":
    main()
