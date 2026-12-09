#!/usr/bin/env python3
"""
Review round A helper: pull every figure-bearing sentence out of a module, and cross-check AR vs EN figures.

  python3 scripts/review_claims.py 9.1                 # print the claims sheet for module 9.1
  python3 scripts/review_claims.py 9.1 --out FILE.md   # write it to a file

Output (markdown):
  1. AR/EN figure cross-check: numbers that appear in one language file but not the other (student and TN pairs).
  2. Claims list: every sentence/table row containing a digit, numbered A-01, A-02 ... per file, with a blank status.
The reviewer marks each claim: ✓ checked / ✗ wrong (with fix) / ? unverifiable.
"""
import argparse, re, sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content" / "master-modules"
FM_RE = re.compile(r"\A---\n.*?\n---\n", re.S)
AR_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩٫٬", "0123456789.,")
NUM_RE = re.compile(r"\d[\d,]*(?:\.\d+)?")

def files_for(module: str) -> dict[str, Path]:
    out = {}
    for p in sorted(CONTENT.glob(f"*/{module}-*.md")):
        n = p.name
        kind = ("tn-en" if n.endswith(".tn.en.md") else "tn-ar" if n.endswith(".tn.md")
                else "en" if n.endswith(".en.md") else "ar")
        out[kind] = p
    return out

def body(p: Path) -> str:
    return FM_RE.sub("", p.read_text(encoding="utf-8"), count=1).translate(AR_DIGITS)

def numbers(text: str) -> Counter:
    c = Counter()
    for raw in NUM_RE.findall(text):
        v = raw.replace(",", "")
        if v.endswith("."):
            v = v[:-1]
        c[v] += 1
    return c

def units(text: str) -> list[str]:
    """Split into review units: each table row is one unit; prose is split into sentences."""
    out = []
    for line in text.splitlines():
        s = line.strip()
        if not s or re.fullmatch(r"\|?[\s:\-|]+\|?", s):
            continue
        if s.startswith("|"):
            out.append(s)
        else:
            out += [x.strip() for x in re.split(r"(?<=[.!?؟])\s+", s) if x.strip()]
    # drop list markers ("1.", "2.") and headings whose only digit is a module/section number
    out = [u for u in out if not re.fullmatch(r"\d+\.", u) and not re.match(r"#+\s", u)]
    return [u for u in out if re.search(r"\d", u)]

def cross_check(a: Path, b: Path, label: str) -> list[str]:
    na, nb = numbers(body(a)), numbers(body(b))
    only_a = sorted((na - nb).elements(), key=lambda x: float(x))
    only_b = sorted((nb - na).elements(), key=lambda x: float(x))
    lines = [f"**{label}:** {'match' if not (only_a or only_b) else 'DIFFERENCES'}"]
    if only_a:
        lines.append(f"- only in {a.name}: {', '.join(only_a)}")
    if only_b:
        lines.append(f"- only in {b.name}: {', '.join(only_b)}")
    return lines

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("module")
    ap.add_argument("--out")
    a = ap.parse_args()
    fs = files_for(a.module)
    if not fs:
        sys.exit(f"no files for module {a.module}")
    md = [f"## Claims extract — module {a.module}", "", "### AR/EN figure cross-check", ""]
    pairs = [("ar", "en", "Student AR vs EN"), ("tn-ar", "tn-en", "Teaching note AR vs EN")]
    any_pair = False
    for x, y, label in pairs:
        if x in fs and y in fs:
            md += cross_check(fs[x], fs[y], label) + [""]
            any_pair = True
    if not any_pair:
        md += ["No English counterpart; cross-check not applicable.", ""]
    md += ["*Counts compare how often each number appears. A difference can be harmless (a number written as a word in one language) — each one is looked at.*", ""]
    for kind in ("ar", "en", "tn-ar", "tn-en"):
        if kind not in fs:
            continue
        us = units(body(fs[kind]))
        md += [f"### {fs[kind].name} — {len(us)} figure-bearing units", "", "| # | Claim | Status |", "|---|---|---|"]
        for i, u in enumerate(us, 1):
            md.append(f"| {kind.upper()}-{i:02d} | {u.replace('|', '¦')} | |")
        md.append("")
    text = "\n".join(md)
    if a.out:
        Path(a.out).write_text(text, encoding="utf-8")
        print(f"wrote {a.out}")
    else:
        print(text)

if __name__ == "__main__":
    main()
