export type ComparabilityStatus =
  | "COMPARABLE"
  | "COMPARABLE_WITH_CAVEATS"
  | "NEEDS_REVIEW"
  | "NOT_COMPARABLE"
  | "INSUFFICIENT_EVIDENCE";

export interface Observation {
  observation_id: string;
  company_id: string;
  company_name: string;
  metric_id: string;
  metric_name: string;
  period: string;
  filing_period: string;
  filing_document_type: string;
  value: string;
  value_raw_text: string;
  unit: string;
  unit_normalized: string;
  reporting_boundary: string;
  reporting_boundary_detail: string;
  methodology: string;
  methodology_version: string;
  methodology_evidence: string;
  denominator: string;
  denominator_detail: string;
  assessment_or_assurance_status: string;
  assurance_provider: string;
  assurance_type: string;
  source_document: string;
  source_page: string;
  source_url: string;
  observation_type: string;
  supersedes_observation_id: string;
  restatement_reason: string;
  human_review_status: string;
  reviewed_by: string;
  review_notes: string;
  created_at: string;
  updated_at: string;
  boundary_event_type: string;
  boundary_event_detail: string;
}

export interface NormalizedValue {
  rawValue: number;
  rawUnit: string;
  value: number;
  unit: string;
  conversionApplied: boolean;
  conversionNote?: string;
}

export interface CompareResult {
  leftObservationId: string;
  rightObservationId: string;
  status: ComparabilityStatus;
  events: string[];
  left: NormalizedValue;
  right: NormalizedValue;
  delta: number | null;
  deltaPct: number | null;
  guidance: string;
  reasons: string[];
}

export interface ScopeCompositionResult {
  event: "SCOPE_COMPOSITION_DIVERGENCE";
  companyId: string;
  companyName: string;
  periodA: string;
  periodB: string;
  scope1DeltaPct: number;
  scope2DeltaPct: number;
  combinedDeltaPct: number;
  observationIds: string[];
  guidance: string;
}

const emptyish = (s: string | undefined) => !s || ["N/A", "NA", "UNKNOWN", "NOT_AT_METRIC_LEVEL"].includes(s.trim().toUpperCase());
const lc = (s: string | undefined) => (s ?? "").toLowerCase();

export function normalizeObservationValue(obs: Observation): NormalizedValue {
  const rawText = String(obs.value ?? "").replace(/,/g, "").trim();
  const rawValue = rawText === "" ? NaN : Number(rawText);
  const rawUnit = (obs.unit || "").trim();
  const unit = rawUnit.toUpperCase();
  if (!Number.isFinite(rawValue)) {
    return { rawValue: NaN, rawUnit, value: NaN, unit: rawUnit, conversionApplied: false };
  }

  if (unit === "MJ") {
    return {
      rawValue,
      rawUnit,
      value: rawValue / 1000,
      unit: "GJ",
      conversionApplied: true,
      conversionNote: "1 GJ = 1,000 MJ"
    };
  }
  if (unit === "GJ") return { rawValue, rawUnit, value: rawValue, unit: "GJ", conversionApplied: false };
  if (["TCO2E", "TCO₂E"].includes(unit)) return { rawValue, rawUnit, value: rawValue, unit: "tCO2e", conversionApplied: false };
  if (unit === "KL") return { rawValue, rawUnit, value: rawValue, unit: "kL", conversionApplied: false };
  if (unit === "%") return { rawValue, rawUnit, value: rawValue, unit: "%", conversionApplied: false };
  return { rawValue, rawUnit, value: rawValue, unit: rawUnit, conversionApplied: false };
}

function sameCanonicalUnit(a: NormalizedValue, b: NormalizedValue): boolean {
  return a.unit === b.unit;
}

function boundaryExclusion(obs: Observation): { type: string; detail: string } | null {
  const type = (obs.boundary_event_type || "").trim().toUpperCase();
  if (!type || type === "NONE" || type === "N/A") return null;
  if (!type.includes("EXCLUSION")) return null;
  return {
    type,
    detail: (obs.boundary_event_detail || obs.reporting_boundary_detail || "A reporting-boundary exclusion is recorded for this observation.").trim()
  };
}

function methodologyUnknown(obs: Observation): boolean {
  const version = (obs.methodology_version || "").toUpperCase();
  const method = lc(obs.methodology);
  return version === "UNKNOWN" || method.includes("not_explicitly") || method.includes("not explicitly") || method === "unknown";
}

function laterClarificationEvidence(obs: Observation): boolean {
  const text = `${obs.methodology_evidence} ${obs.review_notes}`.toLowerCase();
  return text.includes("later") || text.includes("fy2025-26") || text.includes("repeats the same") || text.includes("repeats the fy2025");
}

function methodExplicit(obs: Observation): boolean {
  return !methodologyUnknown(obs) && !emptyish(obs.methodology);
}

function renewableDefinitionMismatch(left: Observation, right: Observation): "HARD" | "SOFT" | null {
  const ids = `${left.metric_id} ${right.metric_id}`.toUpperCase();
  if (!ids.includes("RENEWABLE")) return null;

  const leftDen = `${left.denominator} ${left.denominator_detail}`.toLowerCase();
  const rightDen = `${right.denominator} ${right.denominator_detail}`.toLowerCase();
  const leftBoundary = `${left.reporting_boundary} ${left.reporting_boundary_detail}`.toLowerCase();
  const rightBoundary = `${right.reporting_boundary} ${right.reporting_boundary_detail}`.toLowerCase();

  const ownedFootprint = ids.includes("FOOTPRINT_OWNED") || rightDen.includes("owned-facilities") || leftDen.includes("owned-facilities");
  const totalEnergyVsOwned = (leftDen.includes("total energy") && ownedFootprint) || (rightDen.includes("total energy") && ownedFootprint);
  if (totalEnergyVsOwned) return "HARD";

  const electricityOnBoth = leftDen.includes("electricity") && rightDen.includes("electricity");
  if (electricityOnBoth && (leftDen !== rightDen || leftBoundary !== rightBoundary)) return "SOFT";

  if (left.metric_id !== right.metric_id) return "HARD";
  return null;
}

function pushUnique(arr: string[], value: string) {
  if (!arr.includes(value)) arr.push(value);
}

function setStatus(current: ComparabilityStatus, proposed: ComparabilityStatus): ComparabilityStatus {
  const rank: Record<ComparabilityStatus, number> = {
    COMPARABLE: 0,
    COMPARABLE_WITH_CAVEATS: 1,
    NEEDS_REVIEW: 2,
    INSUFFICIENT_EVIDENCE: 3,
    NOT_COMPARABLE: 4
  };
  return rank[proposed] > rank[current] ? proposed : current;
}

export function compareObservations(left: Observation, right: Observation): CompareResult {
  const events: string[] = [];
  const reasons: string[] = [];
  let status: ComparabilityStatus = "COMPARABLE";

  const ln = normalizeObservationValue(left);
  const rn = normalizeObservationValue(right);

  if (!Number.isFinite(ln.value) || !Number.isFinite(rn.value)) {
    status = "INSUFFICIENT_EVIDENCE";
    reasons.push("One or both disclosed values are not numeric.");
  }

  const directRestatement = right.observation_type === "RESTATED" &&
    (right.supersedes_observation_id === left.observation_id ||
      (left.company_id === right.company_id && left.metric_id === right.metric_id && left.period === right.period));
  if (directRestatement) {
    pushUnique(events, "RESTATEMENT");
    if (lc(right.restatement_reason).includes("methodolog") || left.methodology_version !== right.methodology_version) {
      pushUnique(events, "METHODOLOGY_CHANGE");
    }
    status = "NOT_COMPARABLE";
    reasons.push("A later filing restates the same fiscal-period metric; the numerical difference is a disclosure-basis change, not an operational trend.");
  }

  if (!directRestatement && left.metric_id !== right.metric_id) {
    const renewableMismatch = renewableDefinitionMismatch(left, right);
    if (renewableMismatch === "HARD") {
      pushUnique(events, "BOUNDARY_CHANGE");
      pushUnique(events, "DENOMINATOR_CHANGE");
      pushUnique(events, "METRIC_DEFINITION_MISMATCH");
      status = "NOT_COMPARABLE";
      reasons.push("The observations use different renewable-energy definitions, denominators, or facility boundaries.");
    } else if (renewableMismatch === "SOFT") {
      pushUnique(events, "DENOMINATOR_CLARIFICATION_REQUIRED");
      status = setStatus(status, "NEEDS_REVIEW");
      reasons.push("The observations both concern renewable electricity, but denominator/boundary equivalence is not proven.");
    } else {
      pushUnique(events, "METRIC_DEFINITION_MISMATCH");
      status = "NOT_COMPARABLE";
      reasons.push("Metric IDs differ; ESG Delta will not infer semantic equivalence.");
    }
  }

  if (!sameCanonicalUnit(ln, rn)) {
    status = "NOT_COMPARABLE";
    pushUnique(events, "UNIT_MISMATCH");
    reasons.push(`Units cannot be normalized to a common basis (${ln.unit} vs ${rn.unit}).`);
  } else if (left.unit.trim().toUpperCase() !== right.unit.trim().toUpperCase() && (ln.conversionApplied || rn.conversionApplied)) {
    pushUnique(events, "UNIT_NORMALIZED");
    reasons.push("Different disclosed energy units were normalized deterministically to GJ before comparison.");
  }

  const leftBoundaryExclusion = boundaryExclusion(left);
  const rightBoundaryExclusion = boundaryExclusion(right);
  if (!directRestatement && left.metric_id === right.metric_id && rightBoundaryExclusion && rightBoundaryExclusion.type !== leftBoundaryExclusion?.type) {
    pushUnique(events, "BOUNDARY_EXCLUSION");
    status = setStatus(status, "COMPARABLE_WITH_CAVEATS");
    reasons.push(`Later-period boundary evidence: ${rightBoundaryExclusion.detail}`);
  }

  if (!directRestatement && left.metric_id === right.metric_id) {
    const leftUnknown = methodologyUnknown(left);
    const rightUnknown = methodologyUnknown(right);

    if (leftUnknown && rightUnknown) {
      pushUnique(events, "METHODOLOGY_NOT_CONFIRMED");
      status = setStatus(status, "NEEDS_REVIEW");
      reasons.push("Equivalent filings do not explicitly confirm the calculation basis needed for like-for-like methodology verification.");
    } else if (leftUnknown && methodExplicit(right)) {
      if (laterClarificationEvidence(left)) {
        pushUnique(events, "METHODOLOGY_CLARIFIED_LATER");
        status = setStatus(status, "COMPARABLE_WITH_CAVEATS");
        reasons.push("The later filing clarifies the methodology for a repeated prior-period value, but the original filing did not document it explicitly.");
      } else {
        pushUnique(events, "METHODOLOGY_NOT_CONFIRMED");
        status = setStatus(status, "NEEDS_REVIEW");
        reasons.push("The current filing states a methodology while the prior filing does not explicitly confirm an equivalent basis.");
      }
    }
  }

  if (!directRestatement && left.observation_type === "RESTATED" && left.filing_period === right.filing_period && left.metric_id === right.metric_id) {
    status = setStatus(status, "COMPARABLE_WITH_CAVEATS");
    reasons.push("The YoY pair uses the later filing's restated prior-period basis; retain a caveat until remaining scope checks are closed.");
  }

  if (!directRestatement && left.metric_id === right.metric_id && left.metric_id.startsWith("RENEWABLE_") && left.filing_period !== right.filing_period) {
    status = setStatus(status, "COMPARABLE_WITH_CAVEATS");
    reasons.push("Renewable-energy series spans separate filings; denominator/sourcing provenance should remain visible.");
  }

  if (left.human_review_status !== "CONFIRMED" || right.human_review_status !== "CONFIRMED") {
    status = setStatus(status, "INSUFFICIENT_EVIDENCE");
    reasons.push("At least one observation has not been human-confirmed.");
  }

  const delta = Number.isFinite(ln.value) && Number.isFinite(rn.value) ? rn.value - ln.value : null;
  const deltaPct = delta !== null && ln.value !== 0 ? delta / ln.value : null;

  let guidance: string;
  switch (status) {
    case "NOT_COMPARABLE":
      guidance = "Do not interpret the raw numerical difference as an operational ESG change. Reconcile definition, methodology, denominator, boundary, or restatement lineage first.";
      break;
    case "NEEDS_REVIEW":
      guidance = "Hold the trend conclusion. Resolve the flagged methodology/denominator evidence gap before promoting the pair to comparable.";
      break;
    case "INSUFFICIENT_EVIDENCE":
      guidance = "Evidence is insufficient for a defensible comparison. Obtain or verify the missing disclosure evidence.";
      break;
    case "COMPARABLE_WITH_CAVEATS":
      guidance = "The pair can be used directionally on the disclosed basis, but the listed caveats must remain attached to the interpretation.";
      break;
    default:
      guidance = "The disclosed values are suitable for like-for-like comparison on the evidence currently recorded.";
  }

  return {
    leftObservationId: left.observation_id,
    rightObservationId: right.observation_id,
    status,
    events,
    left: ln,
    right: rn,
    delta,
    deltaPct,
    guidance,
    reasons
  };
}

function latestConfirmedObservation(observations: Observation[], companyId: string, metricId: string, period: string): Observation | undefined {
  return observations
    .filter(o => o.company_id === companyId && o.metric_id === metricId && o.period === period && o.human_review_status === "CONFIRMED")
    .sort((a, b) => b.filing_period.localeCompare(a.filing_period))[0];
}

export function detectScopeCompositionDivergence(
  companyId: string,
  periodA: string,
  periodB: string,
  observations: Observation[]
): ScopeCompositionResult | null {
  const s1a = latestConfirmedObservation(observations, companyId, "SCOPE1_GHG", periodA);
  const s1b = latestConfirmedObservation(observations, companyId, "SCOPE1_GHG", periodB);
  const s2a = latestConfirmedObservation(observations, companyId, "SCOPE2_GHG", periodA);
  const s2b = latestConfirmedObservation(observations, companyId, "SCOPE2_GHG", periodB);
  if (!s1a || !s1b || !s2a || !s2b) return null;

  const n1a = normalizeObservationValue(s1a).value;
  const n1b = normalizeObservationValue(s1b).value;
  const n2a = normalizeObservationValue(s2a).value;
  const n2b = normalizeObservationValue(s2b).value;
  if (![n1a, n1b, n2a, n2b].every(Number.isFinite) || n1a === 0 || n2a === 0 || (n1a + n2a) === 0) return null;

  const scope1DeltaPct = (n1b - n1a) / n1a;
  const scope2DeltaPct = (n2b - n2a) / n2a;
  const oppositeDirections = Math.sign(scope1DeltaPct) !== Math.sign(scope2DeltaPct) && scope1DeltaPct !== 0 && scope2DeltaPct !== 0;
  if (!oppositeDirections) return null;

  const combinedDeltaPct = ((n1b + n2b) - (n1a + n2a)) / (n1a + n2a);
  return {
    event: "SCOPE_COMPOSITION_DIVERGENCE",
    companyId,
    companyName: s1a.company_name,
    periodA,
    periodB,
    scope1DeltaPct,
    scope2DeltaPct,
    combinedDeltaPct,
    observationIds: [s1a.observation_id, s1b.observation_id, s2a.observation_id, s2b.observation_id],
    guidance: "Scope 1 and Scope 2 moved in opposite directions. Keep the aggregate comparison separate from driver analysis and inspect the underlying operational, energy-mix, boundary, and methodology factors."
  };
}

export function indexObservations(observations: Observation[]): Map<string, Observation> {
  return new Map(observations.map(o => [o.observation_id, o]));
}
