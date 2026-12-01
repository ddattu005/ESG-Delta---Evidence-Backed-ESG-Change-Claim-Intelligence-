import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compareObservations } from '../dist/lib/compareEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const base = {
  observation_id: 'SYN_BASE', company_id: 'SYN', company_name: 'Synthetic Test Co',
  metric_id: 'TOTAL_ENERGY', metric_name: 'Total energy consumed', period: 'FY1', filing_period: 'FY1',
  filing_document_type: 'TEST', value: '700', value_raw_text: '700', unit: 'GJ', unit_normalized: 'GJ',
  reporting_boundary: 'Same boundary', reporting_boundary_detail: 'Same boundary', methodology: 'Same method', methodology_version: 'V1',
  methodology_evidence: 'Synthetic unit-test fixture only', denominator: 'N/A', denominator_detail: 'N/A',
  assessment_or_assurance_status: 'N/A', assurance_provider: 'N/A', assurance_type: 'N/A', source_document: 'Synthetic fixture',
  source_page: 'N/A', source_url: 'N/A', observation_type: 'ORIGINAL', supersedes_observation_id: '', restatement_reason: '',
  human_review_status: 'CONFIRMED', reviewed_by: 'unit-test', review_notes: '', created_at: '2026-12-01', updated_at: '2026-12-01',
  boundary_event_type: 'NONE', boundary_event_detail: ''
};

const cases = [
  {
    name: 'unconfirmed observation -> insufficient evidence',
    left: {...base, observation_id:'SYN_REVIEW_A'},
    right: {...base, observation_id:'SYN_REVIEW_B', period:'FY2', human_review_status:'PENDING'},
    assert: r => r.status === 'INSUFFICIENT_EVIDENCE'
  },
  {
    name: 'non-numeric value -> insufficient evidence',
    left: {...base, observation_id:'SYN_MISSING_A'},
    right: {...base, observation_id:'SYN_MISSING_B', period:'FY2', value:'', value_raw_text:'not disclosed'},
    assert: r => r.status === 'INSUFFICIENT_EVIDENCE' && r.delta === null
  },
  {
    name: 'GJ vs MJ -> deterministic normalization',
    left: {...base, observation_id:'SYN_UNIT_A', value:'700', value_raw_text:'700', unit:'GJ', unit_normalized:'GJ'},
    right: {...base, observation_id:'SYN_UNIT_B', period:'FY2', value:'700000', value_raw_text:'700,000', unit:'MJ', unit_normalized:'GJ'},
    assert: r => r.status === 'COMPARABLE' && r.events.includes('UNIT_NORMALIZED') && r.delta === 0 && r.left.unit === 'GJ' && r.right.unit === 'GJ'
  }
];

const lines = ['ESG Delta synthetic edge-case tests', '='.repeat(48)];
let passed = 0;
for (const c of cases) {
  const result = compareObservations(c.left, c.right);
  const ok = c.assert(result);
  if (ok) passed++;
  lines.push(`${ok ? 'PASS' : 'FAIL'}  ${c.name}`);
  lines.push(`      status=${result.status}; events=${result.events.join(' | ') || 'NONE'}; delta=${result.delta}`);
}
lines.push('', `Synthetic edge cases:     ${passed}/${cases.length} passed`);
lines.push('Coverage note:            These fixtures are isolated tests, not part of the 21-case real-filing gold benchmark.');
const output = `${lines.join('\n')}\n`;
console.log(`\n${output}`);
fs.writeFileSync(path.join(root, 'evals/latest_edge_results.txt'), output);
if (passed !== cases.length) process.exitCode = 1;
