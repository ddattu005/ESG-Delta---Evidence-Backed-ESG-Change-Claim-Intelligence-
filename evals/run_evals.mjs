import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { csvToObjects } from '../dist/lib/csv.js';
import { compareObservations, detectScopeCompositionDivergence, indexObservations, normalizeObservationValue } from '../dist/lib/compareEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const observations = csvToObjects(fs.readFileSync(path.join(root, 'data/change_integrity_ledger.csv'), 'utf8'));
const gold = csvToObjects(fs.readFileSync(path.join(root, 'evals/golden_comparisons.csv'), 'utf8'));
const idx = indexObservations(observations);

let statusCorrect = 0;
let eventExact = 0;
const failures = [];
const canonicalEvents = s => (s || 'NONE').split('|').map(x => x.trim()).filter(Boolean).filter(x => x !== 'NONE').sort();

for (const g of gold) {
  const left = idx.get(g.left_observation_id);
  const right = idx.get(g.right_observation_id);
  if (!left || !right) {
    failures.push({ id: g.comparison_id, issue: 'missing observation' });
    continue;
  }
  const result = compareObservations(left, right);
  const statusOk = result.status === g.expected_status;
  const expectedEvents = canonicalEvents(g.expected_events);
  const actualEvents = [...result.events].sort();
  const eventsOk = JSON.stringify(actualEvents) === JSON.stringify(expectedEvents);
  if (statusOk) statusCorrect++;
  if (eventsOk) eventExact++;
  if (!statusOk || !eventsOk) {
    failures.push({
      id: g.comparison_id,
      expectedStatus: g.expected_status,
      actualStatus: result.status,
      expectedEvents,
      actualEvents,
      reasons: result.reasons
    });
  }
}

const wiproEnergy = idx.get('WIP_EN_2026');
const norm = normalizeObservationValue(wiproEnergy);
const normalizationPass = Math.abs(norm.value - 702499.58861) < 1e-6 && norm.unit === 'GJ' && wiproEnergy.unit_normalized === 'GJ';

const composition = detectScopeCompositionDivergence('INFY', 'FY2025', 'FY2026', observations);
const compositionPass = Boolean(
  composition &&
  Math.abs(composition.scope1DeltaPct - 0.31309319611206404) < 1e-9 &&
  Math.abs(composition.scope2DeltaPct - (-0.10975483335924947)) < 1e-9 &&
  Math.abs(composition.combinedDeltaPct - (-0.03162831970590099)) < 1e-9
);

const lines = [];
lines.push('ESG Delta deterministic regression evaluation');
lines.push('='.repeat(48));
lines.push(`Real observations:        ${observations.length}`);
lines.push(`Gold comparisons:         ${gold.length}`);
lines.push(`Status alignment:         ${statusCorrect}/${gold.length} (${(100*statusCorrect/gold.length).toFixed(1)}%)`);
lines.push(`Exact event alignment:    ${eventExact}/${gold.length} (${(100*eventExact/gold.length).toFixed(1)}%)`);
lines.push(`MJ -> GJ normalization:   ${normalizationPass ? 'PASS' : 'FAIL'} (${wiproEnergy.value} MJ -> ${norm.value.toFixed(5)} GJ)`);
lines.push(`Scope composition check:  ${compositionPass ? 'PASS' : 'FAIL'}${composition ? ` (S1 ${(100*composition.scope1DeltaPct).toFixed(1)}%, S2 ${(100*composition.scope2DeltaPct).toFixed(1)}%, combined ${(100*composition.combinedDeltaPct).toFixed(1)}%)` : ''}`);

if (failures.length) {
  lines.push('', 'Mismatches:');
  for (const f of failures) lines.push(JSON.stringify(f, null, 2));
  process.exitCode = 1;
} else {
  lines.push('', 'All frozen human-reviewed regression cases matched.');
}
if (!normalizationPass || !compositionPass) process.exitCode = 1;

const output = `${lines.join('\n')}\n`;
console.log(`\n${output}`);
fs.writeFileSync(path.join(root, 'evals/latest_results.txt'), output);
