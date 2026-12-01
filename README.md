# ESG Delta — Evidence-Backed ESG Change Intelligence

**Problem:** A reported ESG change may actually be caused by a restatement, methodology change, boundary change, denominator mismatch, or unit change.

**Product:** A deterministic comparability layer that checks whether two ESG observations are genuinely comparable before interpreting the delta.

**v1 Scope:** Verified research/evaluation prototype + immutable evidence ledger + deterministic comparability engine + Change Investigator UI.

**Proof:**
- **32 verified real BRSR observations** (15 Infosys + 17 Wipro, FY2024–FY2026)
- **21 frozen human-reviewed comparisons**
- **21/21 status alignment** (regression alignment on the frozen gold set)
- **21/21 exact-event alignment**
- **3/3 isolated synthetic edge tests** (MJ → GJ deterministic normalization and insufficient-evidence gates)

**Flagship case — Infosys FY2025 water-stress disclosure:**
- Originally reported (FY2024–25 filing): **1,961,268 kL**
- Restated (FY2025–26 filing): **464,973 kL**
- **-76.3% disclosure/restatement difference** driven by a water-stress classification methodology change — **NOT an operational 76.3% water reduction**.

ESG Delta preserves both observations instead of overwriting history and marks the original-vs-restated pair `NOT_COMPARABLE`.

> **Core question:** *Are these two disclosed ESG values analytically comparable on the evidence recorded?*

Regulatory/research context:
- SEBI, March 28 2025: assessment-or-assurance framework and revised value-chain disclosure rules — https://www.sebi.gov.in/legal/circulars/mar-2025/measures-to-facilitate-ease-of-doing-business-with-respect-to-framework-for-assurance-or-assessment-esg-disclosures-for-value-chain-and-introduction-of-voluntary-disclosure-on-green-credits_93102.html
- CFA Institute, June 2026: *The Current State of BRSR in Corporate India 2.0* — https://rpc.cfainstitute.org/research/reports/2026/current-state-brsr-corporate-india

## Change Investigator

![ESG Delta Change Investigator](docs/change-investigator.png)

Three one-click cases make the main failure modes visible without hunting through dropdowns:

| Real filing case | What ESG Delta surfaces | Analyst action |
| --- | --- | --- |
| Infosys FY25 water-stress restatement | 1,961,268 kL → 464,973 kL; `RESTATEMENT` + `METHODOLOGY_CHANGE`; `NOT_COMPARABLE` | Do not call -76.3% an operational water reduction. Use the restated basis for subsequent YoY analysis. |
| Wipro renewable-definition trap | FY25 84% total-energy share vs FY26 90% owned-facility footprint; denominator/boundary mismatch | Keep the metrics separate until denominator and facility scope are reconciled. |
| Wipro FY26 acquisition boundary exclusion | Structured `ACQUISITION_EXCLUSION` evidence for Harman DTS in FY26 | Keep the exclusion attached as a comparison caveat; do not hide the perimeter change. |

## Architecture & evaluation

- **32 immutable real observations** — 15 Infosys + 17 Wipro, FY2024–FY2026.
- **21 frozen human-reviewed pairwise comparisons** — labels were decided before implementation evaluation.
- `lib/compareEngine.ts` — pairwise deterministic rules; no LLM calls.
- `detectScopeCompositionDivergence()` — separate cross-metric analytical flag for opposite Scope 1/Scope 2 movements.
- `evals/run_evals.mjs` — real-filing regression alignment.
- `evals/run_edge_cases.mjs` — isolated synthetic tests for missing/unconfirmed evidence and GJ↔MJ normalization.
- `public/` + `server.mjs` — thin Change Investigator UI.

The real benchmark reports **regression alignment**, not general-world accuracy. Synthetic edge fixtures are deliberately excluded from the 21-case benchmark.

For interview/resume traceability, see [`docs/RESUME_CLAIMS.md`](docs/RESUME_CLAIMS.md), which maps each public project claim to exact repository evidence.

GitHub publication instructions matching the resume link are in [`docs/GITHUB_SHIP.md`](docs/GITHUB_SHIP.md).

## Data model

Each row is an immutable disclosure observation. Important provenance fields include:

- company / metric / fiscal period / filing period;
- raw value and disclosed unit;
- canonical `unit_normalized`;
- reporting boundary and methodology evidence;
- assurance/assessment metadata;
- source document, page and URL;
- observation type and restatement lineage;
- structured `boundary_event_type` / `boundary_event_detail`.

Comparability belongs to a **pair of observations**, not to a single ledger row.

## Comparability states

- `COMPARABLE`
- `COMPARABLE_WITH_CAVEATS`
- `NEEDS_REVIEW`
- `NOT_COMPARABLE`
- `INSUFFICIENT_EVIDENCE`

## Deterministic normalization

Raw units remain untouched. Energy comparisons use a canonical GJ basis:

- `1 GJ = 1,000 MJ`

For example, Wipro FY2026 total energy remains stored as **702,499,588.61 MJ** while its canonical unit label is **GJ** and the engine normalizes the value to **702,499.58861 GJ** for comparison.

## Run

Requires Node.js >= 18.

```bash
npm install
npm run eval
npm start
```

Open `http://localhost:3000`.

`npm run eval` runs both:
1. the 21-case real-filing regression benchmark; and
2. a separate 3-case synthetic edge-test suite.

## Public deployment

ESG Delta has zero runtime dependencies and serves both the Change Investigator UI and JSON API from `server.mjs`:

- **Build command:** `npm install && npm run build`
- **Start command:** `npm run start:prod` (or `node server.mjs`)
- **Port & host:** respects `PORT` (default `3000`) and binds to `HOST` (default `0.0.0.0`)
- **Health check:** `GET /health` returns `{ "status": "ok", "observations": 32 }`

## Decision journal & limitations

The research workbook in `research/ESG_Delta_v1_Research_Ledger.xlsx` records the evidence, assumptions, rejected alternatives, trade-offs and validation plan behind major product decisions.

Important limitations:
- v1 extraction is intentionally **manual + human-verified**; extraction automation is not yet part of the product claim;
- the 21-case benchmark tests implementation alignment with the frozen human decisions, not population-level accuracy;
- source semantics can still be incomplete or ambiguous, which is why `NEEDS_REVIEW` and `INSUFFICIENT_EVIDENCE` exist;
- time savings remains a hypothesis until the manual benchmark in `docs/manual_benchmark.md` is actually run and repeated with users;
- ESG Delta is a research prototype, not an assurance opinion, rating or regulatory certification.
