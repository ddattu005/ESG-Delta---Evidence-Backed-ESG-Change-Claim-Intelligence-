# Source notes

The core ledger contains **32 real public disclosure observations**: 15 Infosys and 17 Wipro. Synthetic values are used only in a clearly separated edge-case test file and are never mixed into the research ledger or 21-case real-filing benchmark.

Primary source families:
- Infosys official Annual Reports and BRSR filings.
- Wipro official Annual Reports, BRSR filings, Sustainability Report, ESG Dashboard and Form 20-F.
- SEBI BRSR framework/circulars for regulatory context.
- CFA Institute *The Current State of BRSR in Corporate India 2.0* for ecosystem-level comparability context.

Every observation in `data/change_integrity_ledger.csv` records its source document, page and URL. The FY2026 Wipro rows also use structured `boundary_event_type` / `boundary_event_detail` fields for the acquisition exclusion instead of a company-name keyword rule.
