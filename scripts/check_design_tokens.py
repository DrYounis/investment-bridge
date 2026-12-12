#!/usr/bin/env python3
"""
Design-standard guard. Fails if a covered file hard-codes a colour or font that is not in design/marfa-tokens.json.

  python3 scripts/check_design_tokens.py            # check covered files
  python3 scripts/check_design_tokens.py FILE ...   # check specific files

COVERED lists the files already migrated to the standard. Add each older generator/page here as it is migrated.
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOKENS = json.loads((ROOT / "design" / "marfa-tokens.json").read_text(encoding="utf-8"))
COVERED = [
    "scripts/generate_academic_module_pdfs.py",
    "app/components/marfa/AcademicModulesSection.tsx",
    "app/components/marfa/ProgramStrip.tsx",
    "app/components/marfa/EducationalDisclaimer.tsx",
    "app/components/marfa/programData.ts",
    "scripts/generate_session_docs.py",
    "scripts/build_program_ts.py",
    "app/components/marfa/MarfaPassport.tsx",
    "app/meetings/passport/page.tsx",
    "app/components/marfa/cohortConfig.ts",
    "app/actions/passport.ts",
    "app/meetings/join/page.tsx",
    "app/admin/(protected)/passport/page.tsx",
    "app/meetings/passport/notice/page.tsx",
    "app/components/marfa/PrintButton.tsx",
    "app/components/marfa/UnitRegisterCard.tsx",
    "app/components/marfa/MeetingScheduleGate.tsx",
    "app/components/marfa/ProgressLetter.tsx",
    "app/meetings/passport/letter/page.tsx",
    "lib/progress/notify.ts",
    "lib/email/layout.ts",
    "app/api/progress/unsubscribe/route.ts",
]
ALLOWED_HEX = {v.lower() for v in TOKENS["color"].values()}
ALLOWED_FONTS = {TOKENS["font"]["family"].lower()}
KNOWN_FONTS = ["helvetica", "arial", "inter", "tajawal", "almarai", "amiri", "geist", "playfair",
               "roboto", "noto", "dejavu", "times", "georgia", "ibm plex", "readex", "cairo"]
HEX_RE = re.compile(r"#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9a-fA-F])")

def check(path: Path) -> list[str]:
    errs = []
    for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        for h in HEX_RE.findall(line):
            base = h.lower()[:7]
            if base not in ALLOWED_HEX:
                errs.append(f"{path.relative_to(ROOT)}:{n}: colour {h} not in tokens")
        low = line.lower()
        for f in KNOWN_FONTS:
            if re.search(rf"\b{re.escape(f)}\b", low) and f not in ALLOWED_FONTS:
                errs.append(f"{path.relative_to(ROOT)}:{n}: font '{f}' not in tokens")
    return errs

def main():
    files = [Path(a).resolve() for a in sys.argv[1:]] or [ROOT / f for f in COVERED]
    errs = [e for f in files for e in check(f)]
    for e in errs:
        print(e)
    print(f"{len(files)} file(s) checked, {len(errs)} violation(s)")
    sys.exit(1 if errs else 0)

if __name__ == "__main__":
    main()
