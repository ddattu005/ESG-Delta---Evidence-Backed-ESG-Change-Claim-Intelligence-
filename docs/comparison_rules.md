# ESG Delta — Comparison Rules v1

## Design principle

ESG Delta stores each disclosure as an **immutable observation**. Comparability is evaluated between observations; it is not an intrinsic property of a single row.

The deterministic decision core reads structured evidence already captured during source review. Free-text extraction/heuristics may be added later, but they do not decide v1 comparability labels.

## Pairwise rules

### R1 — Restatement detected
If a later filing explicitly restates/corrects a value for the same company, metric and fiscal period:
- preserve both observations;
- link the later observation with `supersedes_observation_id`;
- emit `RESTATEMENT`;
- mark original vs restated `NOT_COMPARABLE`;
- evaluate restated-prior vs current period separately.

### R2 — Explicit methodology change
If materially different calculation/classification methodologies are evidenced:
- emit `METHODOLOGY_CHANGE`;
- seek a recast/restated prior-period observation;
- raw comparison is `NOT_COMPARABLE` unless a common basis exists.

### R3 — Methodology not confirmed
If the current filing states a methodology and the prior filing is silent/ambiguous:
- do not infer a change;
- emit `METHODOLOGY_NOT_CONFIRMED`;
- mark `NEEDS_REVIEW` unless later evidence clarifies the repeated prior-period basis.

### R4 — Structured reporting-boundary exclusion
If the later observation records a structured boundary event such as `ACQUISITION_EXCLUSION`:
- emit `BOUNDARY_EXCLUSION`;
- attach the actual `boundary_event_detail` text;
- mark `COMPARABLE_WITH_CAVEATS` when the canonical metric is otherwise aligned.

A material boundary-definition mismatch between two different metrics may instead make the pair `NOT_COMPARABLE`.

### R5 — Denominator / metric-definition mismatch
If similarly worded metrics use materially different denominators or facility/geographic scopes:
- keep separate canonical metric IDs;
- emit `DENOMINATOR_CHANGE` / `METRIC_DEFINITION_MISMATCH` as supported;
- mark `NOT_COMPARABLE` when equivalence is disproven;
- mark `NEEDS_REVIEW` when equivalence is merely unproven.

### R6 — Unit normalization
Preserve the raw disclosed value/unit and normalize deterministic convertible units to a canonical basis.

Current energy rule:
- `1 GJ = 1,000 MJ`
- `MJ` observations use `unit_normalized = GJ`.

If the two normalized units match and no other rule blocks comparison, the pair remains comparable. Cross-unit pairs emit `UNIT_NORMALIZED`.

### R7 — Human-verification gate
If either observation is not `CONFIRMED`:
- do not over-claim;
- mark `INSUFFICIENT_EVIDENCE` unless a higher-precedence hard incompatibility is already known.

### R8 — Assurance / assessment change
A change in assurance provider/level does not automatically make a metric numerically incomparable. Surface the evidence-quality change separately.

### R9 — Source conflict
If authoritative sources disagree and no explicit restatement reconciles them:
- preserve both observations;
- emit `SOURCE_CONFLICT`;
- mark `NEEDS_REVIEW` and escalate to human review.

## Cross-metric analytical flag (separate from pairwise comparability)

### A1 — Scope composition divergence
`detectScopeCompositionDivergence()` inspects Scope 1 and Scope 2 together for the same company/period pair. If the scopes move in opposite directions, it emits `SCOPE_COMPOSITION_DIVERGENCE`.

This is an **analytical flag**, not a comparability verdict. It asks the analyst to investigate drivers rather than declaring the aggregate good/bad or incomparable.

Verified Infosys FY2025 → FY2026 example:
- Scope 1: +31.3%
- Scope 2: -11.0%
- combined Scope 1 + 2: -3.2%

## Flagship verified restatement case

Infosys FY2025 water withdrawal in water-stressed locations:
- originally reported: **1,961,268 kL** in FY2024–25 BRSR;
- later restated: **464,973 kL** in FY2025–26 BRSR;
- reason: water-stress classification methodology changed;
- original-to-restated disclosure difference: approximately **-76.3%**;
- interpretation: **not an operational water reduction**.
