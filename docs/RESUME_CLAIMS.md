# ESG Delta v1 — Resume Claim Evidence Map

This file maps the resume claims to concrete repository evidence. It is intentionally limited to what v1 actually implements.

## Claim 1 — Immutable Change Integrity Ledger across 32 real BRSR observations

**Resume claim**

> Built an immutable Change Integrity Ledger across 32 real BRSR observations (Infosys & Wipro, FY24–FY26), preserving as-reported history, restatement lineage, structured boundary events, assurance metadata and official source-page citations.

**Repository evidence**

- `data/change_integrity_ledger.csv` contains **32 observations**: 15 Infosys + 17 Wipro.
- Each row retains raw disclosed value/unit, filing period, methodology/boundary evidence, source document, source page and source URL.
- `observation_type` + `supersedes_observation_id` preserve original/restated lineage.
- `boundary_event_type` + `boundary_event_detail` encode structured boundary events without hardcoded company logic.
- `research/ESG_Delta_v1_Research_Ledger.xlsx` contains the research ledger, pairwise comparisons, controlled values and decision journal.

## Claim 2 — Real comparability traps identified from company filings

**Resume claim**

> Identified real comparability traps including an Infosys FY25 water-stress restatement (1,961,268 kL -> 464,973 kL, -76.3% methodology-driven revision), Wipro's FY26 acquisition boundary exclusion and non-comparable renewable-energy definitions/denominators.

**Repository evidence**

- Infosys original/restated observations: `INF_WSW_001` and `INF_WSW_002` in `data/change_integrity_ledger.csv`.
- Pairwise classification: `CMP_INF_WSW_RESTATEMENT` in `evals/golden_comparisons.csv` -> `NOT_COMPARABLE`, events `RESTATEMENT | METHODOLOGY_CHANGE`.
- Wipro FY26 boundary exclusion is recorded as structured `ACQUISITION_EXCLUSION` evidence on the FY26 Scope 1, Scope 2, energy and water observations.
- Wipro renewable-definition mismatch: `CMP_WIP_RENEWABLE_25_26_DEFINITION` -> `NOT_COMPARABLE`.
- Source URLs/pages are retained in the ledger and summarized in `docs/source_notes.md`.

## Claim 3 — Deterministic TypeScript comparability engine with evaluation

**Resume claim**

> Engineered a deterministic TypeScript comparability engine with MJ -> GJ normalization, five comparability states and a Scope 1+2 composition-divergence detector, achieving 21/21 status/event regression alignment against a frozen human-reviewed gold set plus 3/3 isolated synthetic edge-case tests.

**Repository evidence**

- Engine: `lib/compareEngine.ts`.
- Five states: `COMPARABLE`, `COMPARABLE_WITH_CAVEATS`, `NEEDS_REVIEW`, `NOT_COMPARABLE`, `INSUFFICIENT_EVIDENCE`.
- Unit normalization: `MJ -> GJ` while preserving raw values.
- Structured boundary-event handling; no company-name-specific rule.
- Cross-metric analysis: `detectScopeCompositionDivergence()`.
- Frozen real benchmark: `evals/golden_comparisons.csv` (21 cases).
- Real benchmark runner: `evals/run_evals.mjs`.
- Synthetic edge suite: `evals/run_edge_cases.mjs` (3 cases).
- Latest verified outputs: `evals/latest_results.txt` and `evals/latest_edge_results.txt`.

## Important wording boundary

v1 is a **verified research/evaluation prototype**, not yet the multi-PDF extraction product planned for v2. Do not claim that v1 automatically ingests arbitrary BRSR PDFs or auto-extracts observations. The v1 claim is the verified ledger + deterministic comparability engine + evidence-linked Change Investigator.
