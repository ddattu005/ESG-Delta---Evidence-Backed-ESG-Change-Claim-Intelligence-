const $ = s => document.querySelector(s);
let observations = [];
let cases = [];

function option(value,label){const o=document.createElement('option');o.value=value;o.textContent=label;return o}
function companyObservations(){return observations.filter(o=>o.company_name===$('#company').value)}
function metricObservations(){return companyObservations().filter(o=>o.metric_id===$('#metric').value)}
function fmtNum(n,max=2){return Number(n).toLocaleString(undefined,{maximumFractionDigits:max})}
function fmtPct(n){return `${n >= 0 ? '+' : ''}${(n*100).toFixed(1)}%`}
function obsLabel(o){return `${o.period} · ${o.value_raw_text} ${o.unit} · filed ${o.filing_period}${o.observation_type==='RESTATED'?' · restated':''}`}
function kindLabel(o){return o.observation_type==='RESTATED'?'Restated disclosure':'As-reported disclosure'}
function escapeHtml(s=''){return String(s).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))}

function refreshCompanies(){
  const companies=[...new Set(observations.map(o=>o.company_name))];
  $('#company').replaceChildren(...companies.map(c=>option(c,c)));
  refreshMetrics();
}
function refreshMetrics(){
  const obs=companyObservations();
  const metrics=[...new Map(obs.map(o=>[o.metric_id,o.metric_name])).entries()];
  $('#metric').replaceChildren(...metrics.map(([id,name])=>option(id,name)));
  refreshPairs();
}
function refreshPairs(){
  const obs=metricObservations();
  $('#left').replaceChildren(...obs.map(o=>option(o.observation_id,obsLabel(o))));
  $('#right').replaceChildren(...obs.map(o=>option(o.observation_id,obsLabel(o))));
  if(obs.length>1) $('#right').selectedIndex=1;
}

function card(o,norm){
  const normalized = norm.conversionApplied ? `${fmtNum(norm.value,5)} ${norm.unit}` : `${fmtNum(norm.value)} ${norm.unit}`;
  const boundaryEvent = o.boundary_event_type && o.boundary_event_type !== 'NONE'
    ? `<div class="boundary-note"><b>${escapeHtml(o.boundary_event_type.replaceAll('_',' '))}</b><span>${escapeHtml(o.boundary_event_detail)}</span></div>` : '';
  return `
    <div class="value-hero">
      <span>${escapeHtml(o.period)}</span>
      <strong>${escapeHtml(o.value_raw_text)} <small>${escapeHtml(o.unit)}</small></strong>
      ${norm.conversionApplied ? `<em>normalized: ${escapeHtml(normalized)}</em>` : ''}
    </div>
    <dl class="kv">
      <dt>Filed in</dt><dd>${escapeHtml(o.filing_period)}</dd>
      <dt>Boundary</dt><dd>${escapeHtml(o.reporting_boundary_detail)}</dd>
      <dt>Methodology</dt><dd>${escapeHtml(o.methodology)}</dd>
      <dt>Assurance / assessment</dt><dd>${escapeHtml(o.assurance_provider)} · ${escapeHtml(o.assurance_type)}</dd>
    </dl>
    ${boundaryEvent}
    <a class="source-link" target="_blank" rel="noreferrer" href="${escapeHtml(o.source_url)}">Open official source · ${escapeHtml(o.source_document)}, p. ${escapeHtml(o.source_page)}</a>`;
}

function renderCaseButtons(){
  $('#caseButtons').replaceChildren(...cases.map(c=>{
    const b=document.createElement('button');
    b.className='case-button';
    b.innerHTML=`<strong>${escapeHtml(c.title)}</strong><span>${escapeHtml(c.subtitle)}</span>`;
    b.addEventListener('click',()=>runPair(c.left,c.right,b));
    return b;
  }));
}

function syncControls(left,right){
  if(left.company_name !== right.company_name || left.metric_id !== right.metric_id) return;
  $('#company').value=left.company_name; refreshMetrics();
  $('#metric').value=left.metric_id; refreshPairs();
  $('#left').value=left.observation_id; $('#right').value=right.observation_id;
}

async function runPair(leftId,rightId,caseButton=null){
  if(!leftId||!rightId||leftId===rightId)return;
  document.querySelectorAll('.case-button').forEach(b=>b.classList.toggle('active',b===caseButton));
  const r=await fetch(`/api/compare?left=${encodeURIComponent(leftId)}&right=${encodeURIComponent(rightId)}`).then(r=>r.json());
  if(r.error) return;
  const x=r.result;
  syncControls(r.left,r.right);
  $('#result').classList.remove('hidden');
  $('#status').textContent=x.status.replaceAll('_',' '); $('#status').className=`status ${x.status}`;
  $('#deltaLabel').textContent=x.status==='NOT_COMPARABLE'?'Disclosure difference':'Normalized difference';
  $('#delta').textContent=x.deltaPct==null?'Not calculable':`${x.delta>=0?'+':''}${fmtNum(x.delta,5)} ${x.right.unit} · ${fmtPct(x.deltaPct)}`;
  $('#leftKind').textContent=kindLabel(r.left); $('#rightKind').textContent=kindLabel(r.right);
  $('#leftCard').innerHTML=card(r.left,x.left); $('#rightCard').innerHTML=card(r.right,x.right);
  const ev=x.events.length?x.events:['NONE'];
  $('#events').replaceChildren(...ev.map(e=>{const s=document.createElement('span');s.className='chip';s.textContent=e.replaceAll('_',' ');return s}));
  $('#reasons').replaceChildren(...x.reasons.map(t=>{const li=document.createElement('li');li.textContent=t;return li}));
  $('#guidance').textContent=x.guidance;
  const comp=$('#composition');
  if(r.composition){
    comp.classList.remove('hidden');
    comp.innerHTML=`<strong>Scope composition flag</strong><span>Scope 1 ${fmtPct(r.composition.scope1DeltaPct)} · Scope 2 ${fmtPct(r.composition.scope2DeltaPct)} · combined ${fmtPct(r.composition.combinedDeltaPct)}</span><p>${escapeHtml(r.composition.guidance)}</p>`;
  } else { comp.classList.add('hidden'); comp.innerHTML=''; }
  $('#result').scrollIntoView({behavior:'smooth',block:'start'});
}

async function runSelected(){return runPair($('#left').value,$('#right').value)}

[observations,cases]=await Promise.all([
  fetch('/api/observations').then(r=>r.json()),
  fetch('/api/cases').then(r=>r.json())
]);
refreshCompanies(); renderCaseButtons();
$('#company').addEventListener('change',refreshMetrics);
$('#metric').addEventListener('change',refreshPairs);
$('#run').addEventListener('click',runSelected);

// Open with the flagship restatement already visible for a 5-second demo path.
if(cases[0]) runPair(cases[0].left,cases[0].right,document.querySelector('.case-button'));
