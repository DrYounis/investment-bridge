# Phase 3 Review — 7 publishable academic modules
**Pass 1 by Claude, 2026-12-09. Awaiting owner sign-off. No content file has been changed yet.**

Rounds (see `docs/curriculum/PROGRAM_STRUCTURE.md` §9): **A** numbers & facts · **B** teaching quality · **C** visual · **D** legal (real names only).
Full claim lists (every figure-bearing sentence, numbered) are in `docs/reviews/extracts/<module>.md`, made by `scripts/review_claims.py`.

## Summary

| Module | A: numbers & facts | B: teaching | C: visual | Verdict |
|---|---|---|---|---|
| **9.1** Clinic break-even | ✓ all arithmetic; 2 rounding nits | ✓ | ✓ | **Pass after 2 small fixes** |
| **3.4** Contractor debt | ✓ all arithmetic | ✓ | ✓ | **Pass** |
| **11.3** Saudi VAT 2020 | ✓ arithmetic; ✓ market data matches GASTAT as relayed by Argaam | ✓ | ✓ | **Pass** |
| **1.1** Idea to validation | ✓ arithmetic; 1 inconsistency (month 1) | ⚠ no teaching note, no English | ✓ | **Pass after 1 fix** (owner edit: repo file) |
| **1.2** Business model | ✗ 1 false statement | ⚠ no teaching note, no English | ✓ | **Fix before publishing** (owner edit: repo file) |
| **11.2** Expat levy | ✓ arithmetic; **? key rule unverified** | ✓ | ✓ | **Hold:** every number depends on the unverified rule |
| **9.3** Hospital receivables | ✗ Exhibit A doesn't reconcile; ? receivables note unverified | ⚠ working note left in TN | ✓ | **Hold:** real company + fixes + legal read |

**Can go public now (after the listed fixes):** 9.1, 3.4, 11.3. **Then:** 1.1, 1.2. **Held:** 11.2, 9.3.

---

## Round A — findings by module

### 9.1 The second branch (fictional) — 100 claims
All 18 computed results were recomputed and match. Two rounding nits, where rounding down falls just short of the goal:
| Ref | Text says | Should say | Why |
|---|---|---|---|
| TN Q2 | cash break-even **538** visits | **539** | 140,000 ÷ 260 = 538.5; 538 visits still lose SAR 40 |
| TN Q4 | target needs **692** visits | **693** | 180,000 ÷ 260 = 692.3; 692 visits give SAR 29,920, not 30,000 |
Both are in AR and EN teaching notes. Conclusions don't change (693 is still above 660 capacity).

### 3.4 Contractor waiting to be paid (fictional) — 86 claims
All results recomputed and match: 164 days, 3,288 / 5,712 / 48%, coverage 1.67× → 3.3×, debt/EBITDA 8.6× → 4.3×, the 5×/6×/7× recovery table (56.7 / 66.0 / 75.3%), B 45%, C 67%, break-even probability 38.2%.
AR/EN cross-check: one difference ("2" in "coverage under 2×", written as a word in Arabic). Harmless.

### 11.3 Who pays the tax (fictional firm, real market data) — 151 claims
- Arithmetic: all match (9.52%, 91.30, both profit tables, −4.6 elasticity threshold, SAR 1,524 and 4,184 burdens).
- Facts checked against GASTAT data as reported by Argaam: July 2020 inflation 6.1%, June 0.5%, 490 items, base 2018, and all ten category changes (food & beverages 14.3%, meat & poultry 18.2%, vegetables 19.4%, tobacco 12.5% … housing 0.2%). **All match.**
- Note: the case says "as relayed in a press report", which is accurate. The GASTAT PDF itself wasn't opened (site not reachable from here).
- AR/EN cross-check: "1" in "1 July" only in English (Arabic writes the date differently). Harmless.

### 1.1 From idea to validation (fictional, repo original, Arabic only) — 18 claims
- Contribution margins and monthly contribution (2,520 / 3,400 / 1,580) ✓.
- **Inconsistency:** marketing ÷ CAC gives new customers 420 / 700 / 640. Months 3 and 6 equal the active-customer count exactly, but **month 1 gives 420 against 380 active**. Fix: set month-1 CAC to SAR 44 (16,800 ÷ 380 = 44.2), or active customers to 420.
- "Doubling marketing spend" (16,800 → 31,500, ×1.9): acceptable as "nearly doubled". Optional wording fix.

### 1.2 Business model design (fictional, repo original, Arabic only) — 15 claims
- Commission revenue 24,300 / 53,100 / 60,300 ✓.
- **✗ False statement:** «الإيراد ينمو (24,300 ← 60,300)، لكن نسبة التسرب تنمو أسرع (18% ← 44%)». Revenue grew **148%**, leakage share grew **144%**, so leakage did *not* grow faster. Suggested fix: «…لكن نسبة التسرب تضاعفت أكثر من مرتين (18% ← 44%): كل ريال نمو يرافقه تسرب أكبر من العملاء المتكررين». Or change the month-9 leakage to 46%+.

### 11.2 Expatriate levy (fictional firm, real levy) — 136 claims
- Arithmetic: **every figure recomputed and matches** (levy 33,600 / 50,400 / 67,200; profit table; B thresholds 15.5 / 16.2 / 17.1%; C productivity 1.71 / 1.60 / 1.50×; D cash payback 3.3 years; three-year totals).
- Levy schedule 400/600/800 and 300/500/700: **✓ matches** contemporary reports (Al Arabiya, EY, Argaam).
- **? Unverified, and load-bearing:** "the Ministry clarified that the levy applies only to expatriate employees above five… a firm with nine expatriates pays for four". The sources found say **establishments with five or fewer employees were exempt**. That's a different rule. If the real rule is the exemption only, Al Ufuq pays on **all 12**, not 7, and every figure in Q1–Q3 changes.
- **Fix options (owner picks):** (a) find the ministry source for "above five" and cite it; or (b) reword it as a case assumption («لأغراض هذه الحالة، افترض أن الرسم يُحتسب على ما يزيد على خمسة»), keeping the numbers; or (c) recompute on 12.

### 9.3 Insurer receivables (disguised, actually a real company) — 174 claims
- ✓ Revenue 1,202.3 / 979.0, net profit 94.4, −3.8% and margin 10.0% → 7.9% match the company's published results.
- ✓ Ageing tables add up to 489.5 / 449.3, and the allowances to 5.141 / 6.708. The allowance movement reconciles. Days 149 / 168, growth +22.8% / +8.9%, all shares and the sensitivity table ✓.
- **✗ Exhibit A, 2023 net receivables = 446.5**, but 449.3 − 6.7 = **442.6**. One of the three 2023 numbers is wrong, or the statements include another component not shown. Needs the filing.
- **? Receivables note not verified against the filing.** The teaching note itself says only "the first 100,000 or so of 148,838 characters" of the statements were read. Checking needs the FY2024 statements PDF from saudiexchange.sa or the company's investor site. **I need your permission to download it** (both sites block my fetch tool).
- **Margin cause:** the TN says the sources don't explain the profit fall. The company's own release attributes it mainly to **higher finance costs**. Update the TN.
- **Classification (legal):** the TN names the company (Almoosa Health Group), and the figures are exact enough that anyone can identify it from Exhibit A. It's labelled `disguised` (auto-published), but in substance it's a **real-company case** and should go through **Round D (legal read)** like the 17 public-record modules. Recommendation: reclassify to `public-record` until the legal read is recorded.
- Remove the working note ("we read the first 100,000 characters…") from both teaching notes: it's an author's note, not facilitator content.

---

## Round B — teaching-quality checklist (for owner)

For each module, tick: ☐ one clear decision point ☐ questions map to the learning outcome ☐ Arabic reads naturally ☐ fits its semester (see the program map) ☐ the "what we don't know" exhibit is present.

Observations from pass 1:
- 3.4, 9.1, 11.2, 11.3, 9.3: all have a decision point, discussion questions tied to the outcome, a "what we don't know" section, and a full teaching note with a 90-minute roadmap.
- **1.1, 1.2:** student case only (Arabic). No teaching note and no English version. The site hides the duplicate English button, so they work as-is, but facilitators have no guide. Suggest writing TNs before Season 2.
- **Body order** (design standard §8: situation → data → decision → questions → sources): all 7 follow it. **Sources** section: only 9.3 and 11.3 use real data, and both cite in a note rather than a "المصادر" section. Add a short sources line when they're next edited.

## Round C — visual (Claude) ✓

- All 12 public PDFs: Cairo only, embedded; 3 pages each; no near-empty pages; Arabic numbers in the right order; tables don't strand captions; short tables (≤ 8 rows) stay on one page.
- Fixed during this round: an 11.2 table split with a 1-row orphan.
- **For later (hidden modules, not public):** 7 hold PDFs (1.4, 2.1, 6.3, 6.4, 10.2) have a short first page because their first table moves to page 2. Handle in their own Round C before their legal read.

## Round D — legal
Not applicable to the 6 fictional modules. **9.3: recommended** (see above). The 17 public-record modules stay hidden (`LEGAL_CLEARED = set()`).

---

## Pass 2 — fixes applied and re-checked (2026-12-09, owner approved "apply fixes as recommended")

| Module | Change made | Re-check |
|---|---|---|
| 9.1 | TN AR+EN: cash break-even 538 → **539**; target visits 692 → **693** | 539 × 260 ≥ 140,000 ✓; 693 visits → profit 30,180 ≥ 30,000 ✓ |
| 1.1 | Month-1 marketing spend 16,800 → **15,200** (= 380 customers × SAR 40 CAC) | Spend ÷ CAC now equals active customers in all 3 months ✓; "doubling" now exact (×2.07) ✓ |
| 1.2 | «تنمو أسرع» → «تضاعفت أكثر من مرتين (18% ← 44%)» | Statement now true (×2.44) ✓ |
| 11.2 | "Ministry clarified… above five" → stated as a **case assumption**, with the reported ≤5-employee exemption kept as fact (student AR+EN, exhibit note AR+EN). TN Q1 points to the assumption; TN Q5 adds a facilitator caution (verify on Qiwa). | All numbers unchanged and still correct ✓; no unverified rule presented as fact ✓ → **moves from Hold to Publish** |
| 9.3 | `source_type` disguised → **public-record** (now hidden until legal read); removed the "first 100,000 characters" working note (TN AR+EN); margin fall now attributed to finance costs per the company's release; removed "why the margin fell" from "what we do not know" | AR/EN teaching notes now match ✓. **Still open:** 2023 net receivables 446.5 vs 442.6, and the receivables note vs the filing (needs download permission). Hidden, so not blocking. |

**Effect on publishing:** published modules **6** (1.1, 1.2, 3.4, 9.1, 11.2, 11.3); hidden **18**. Public PDFs **10**, hold **36**, teaching notes **44** (total 90). The data block was regenerated, and the hash above the marker is still `c06694f5…` ✓.

**Re-checks run:** AR/EN cross-check (only the 3 known harmless word-vs-digit differences remain), stale-phrase search (none), all 10 public PDFs Cairo-only with no sparse pages, design-token check 0 violations.

**Deviations from the original build spec (for Phase 4):**
- 1.1 and 1.2 repo files were edited (the spec forbade it; owner approved these fixes).
- Phase 3 check #7 expected 12 public PDFs: now **10**. Check #8 expected 7 published / 17 hidden: now **6 / 18**. Check #9 runs over 18 slugs.

## Owner sign-off

| Module | Approve fixes as listed | Publish | Signed / date |
|---|---|---|---|
| 9.1 | ☐ | ☐ | |
| 3.4 | — | ☐ | |
| 11.3 | — | ☐ | |
| 1.1 | ☐ | ☐ | |
| 1.2 | ☐ | ☐ | |
| 11.2 | ☐ option a / b / c | ☐ | |
| 9.3 | ☐ reclassify + download filing | ☐ | |
