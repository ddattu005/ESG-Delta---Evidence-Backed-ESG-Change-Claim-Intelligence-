import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { csvToObjects } from './dist/lib/csv.js';
import { compareObservations, detectScopeCompositionDivergence, indexObservations } from './dist/lib/compareEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const observations = csvToObjects(fs.readFileSync(path.join(__dirname, 'data/change_integrity_ledger.csv'), 'utf8'));
const idx = indexObservations(observations);
const publicDir = path.join(__dirname, 'public');

const flagshipCases = [
  {
    id: 'infosys-water-restatement',
    title: 'Infosys water restatement',
    subtitle: 'Original FY25 vs restated FY25',
    left: 'INF_WSW_001',
    right: 'INF_WSW_002'
  },
  {
    id: 'wipro-renewable-definition',
    title: 'Wipro renewable boundary trap',
    subtitle: '84% total-energy share vs 90% owned-facility footprint',
    left: 'WIP_RESHARE_TOTAL_2025',
    right: 'WIP_REFOOTPRINT_OWNED_2026'
  },
  {
    id: 'wipro-boundary-exclusion',
    title: 'Wipro acquisition boundary exclusion',
    subtitle: 'FY25 vs FY26 Scope 1',
    left: 'WIP_S1_2025',
    right: 'WIP_S1_2026'
  }
];

function json(res, status, body) {
  res.writeHead(status, {'content-type':'application/json; charset=utf-8'});
  res.end(JSON.stringify(body, null, 2));
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Method not allowed');
    return;
  }

  const url = new URL(req.url || '/', 'http://localhost');
  if (url.pathname === '/health') return json(res, 200, { status: 'ok', observations: observations.length });
  if (url.pathname === '/api/observations') return json(res, 200, observations);
  if (url.pathname === '/api/cases') return json(res, 200, flagshipCases);
  if (url.pathname === '/api/compare') {
    const left = idx.get(url.searchParams.get('left'));
    const right = idx.get(url.searchParams.get('right'));
    if (!left || !right) return json(res, 400, {error:'Unknown observation id'});
    const result = compareObservations(left, right);
    const composition = left.company_id === right.company_id && left.period !== right.period &&
      ['SCOPE1_GHG','SCOPE2_GHG'].includes(left.metric_id) && left.metric_id === right.metric_id
      ? detectScopeCompositionDivergence(left.company_id, left.period, right.period, observations)
      : null;
    return json(res, 200, { left, right, result, composition });
  }

  let relPath;
  try {
    relPath = decodeURIComponent(url.pathname === '/' ? 'index.html' : url.pathname.replace(/^\/+/, ''));
  } catch {
    res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Bad request');
    return;
  }

  const file = path.resolve(publicDir, relPath);
  if (!file.startsWith(publicDir + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }

  const ext = path.extname(file).toLowerCase();
  const types = {
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.html': 'text/html; charset=utf-8',
    '.svg': 'image/svg+xml; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png'
  };
  res.writeHead(200, { 'content-type': types[ext] || 'application/octet-stream' });
  if (req.method === 'HEAD') { res.end(); return; }
  fs.createReadStream(file).pipe(res);
});

const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '0.0.0.0';
server.listen(port, host, () => console.log(`ESG Delta Change Investigator: http://localhost:${port}`));
