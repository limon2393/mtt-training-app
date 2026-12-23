/* ================= PRIVATE COURSE NOTES =================
   The owner's condensed study notes from their course subscription, shown at the top of
   Learn. They are fetched from /api/notes with the signed-in session, and the server only
   answers for the owner's account, so the notes never ship in the public app files.
   Each section links to the drills that train it. */
const NOTES_OWNERS = ['limon2393@gmail.com'];
const NT = {data:null, err:'', loading:false, sec:null, q:'', shown:true};
const notesOwner = () => typeof can === 'function' ? can('rye') : (typeof AUTH !== 'undefined' && AUTH.user && NOTES_OWNERS.includes(String(AUTH.user.email || '').toLowerCase()));

async function ensureNotes(force){
  if (!notesOwner() || NT.loading || (NT.data && !force)) return;
  NT.loading = true; NT.err = '';
  try {
    const { data } = await AUTH.sb.auth.getSession();
    const token = data && data.session && data.session.access_token;
    if (!token) throw new Error('Sign in again to load your notes.');
    const r = await fetch('/api/notes', {headers:{Authorization:`Bearer ${token}`}});
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `Notes unavailable (${r.status}).`);
    NT.data = j; if (!NT.sec && j.sections && j.sections[0]) NT.sec = j.sections[0].id;
  } catch (e){ NT.err = e.message || 'Could not load your notes.'; }
  NT.loading = false;
  if (store.mode === 'learn') renderLearn();
  else if (store.mode === 'rye') renderRye();
}

const ntMatch = (txt, q) => !q || txt.toLowerCase().includes(q);
function learnRyeBanner(){
  if (!notesOwner()) return '';
  return `<button class="nt-banner" data-goto-rye><span>📚</span><div><b>RYE Course panel</b><small>Your private course notes, concept quiz, course drills and charts</small></div><span>→</span></button>`;
}
function notesBlock(inPanel){
  if (!notesOwner()) return '';
  if (!NT.data && !NT.loading && !NT.err) setTimeout(() => ensureNotes(), 0);
  if (inPanel) NT.shown = true;
  let h = inPanel ? `<section class="nt nt-in">` : `<section class="nt"><div class="nt-head"><div><p class="kicker">Private · only on your account</p><h2>My course notes</h2>
    <p class="hint">${NT.data ? esc(NT.data.source || '') : 'Your Raise Your Edge study notes, at a glance.'}</p></div>
    <button class="btn ghost" data-nt="toggle">${NT.shown ? 'Hide' : 'Show'}</button></div>`;
  if (inPanel) h = `<section class="nt nt-in">`;
  if (!NT.shown) return h + `</section>`;
  if (NT.loading) return h + `<p class="hint">Loading your notes…</p></section>`;
  if (NT.err) return h + `<p class="ag-err">${esc(NT.err)}</p><button class="btn ghost" data-nt="retry">Try again</button></section>`;
  if (!NT.data) return h + `</section>`;
  const q = NT.q.trim().toLowerCase();
  const secs = NT.data.sections || [];
  h += `<div class="nt-tools"><input id="ntSearch" type="search" placeholder="Search notes (e.g. bubble, A5s, check-raise)" value="${esc(NT.q)}" autocomplete="off"></div>`;
  h += `<div class="nt-chips" role="tablist">${secs.map(s => `<button role="tab" data-nsec="${s.id}" aria-pressed="${!q && NT.sec === s.id}">${s.icon || ''} ${esc(s.title)}</button>`).join('')}</div>`;
  const show = q ? secs : secs.filter(s => s.id === NT.sec);
  let any = false;
  for (const s of show){
    const cards = s.cards.filter(c => ntMatch(c.t + ' ' + c.b.join(' '), q));
    if (!cards.length) continue; any = true;
    const drills = (s.drills || []).filter(t => typeof TEMPLATES !== 'undefined' && TEMPLATES[t] && TEMPLATES[t].gen);
    h += `<div class="nt-sec"><div class="nt-sh"><h3>${s.icon || ''} ${esc(s.title)}</h3>${drills.length ? `<button class="btn primary" data-ndrill="${esc(s.title)}|${drills.join(',')}">Drill this ▶</button>` : ''}</div>
      <div class="nt-grid">${cards.map(c => `<article class="nt-card"><h4>${esc(c.t)}</h4><ul>${c.b.map(x => `<li>${esc(x)}</li>`).join('')}</ul></article>`).join('')}</div></div>`;
  }
  if (!any) h += `<p class="hint">No notes match “${esc(NT.q)}”.</p>`;
  h += `<p class="hint nt-foot">Updated ${esc(NT.data.updated || '')}. Condensed in my own words from your subscription — not transcripts. The trainer's ICM and bounty maths was retuned to match these lessons.</p></section>`;
  return h;
}
function initNotes(){
  const root = $('learn'); if (!root) return;
  root.addEventListener('click', e => {
    if (e.target.closest('[data-goto-rye]')){ setMode('rye'); return; }
    const s = e.target.closest('[data-nsec]'); if (s){ NT.sec = s.dataset.nsec; NT.q = ''; renderLearn(); return; }
    const d = e.target.closest('[data-ndrill]'); if (d){ setMode('trainer'); startPack('notes:' + d.dataset.ndrill); return; }
    const b = e.target.closest('[data-nt]'); if (!b) return;
    if (b.dataset.nt === 'toggle'){ NT.shown = !NT.shown; renderLearn(); }
    if (b.dataset.nt === 'retry'){ NT.err = ''; ensureNotes(true); renderLearn(); }
  });
  let tm = null;
  root.addEventListener('input', e => {
    if (e.target.id !== 'ntSearch') return;
    NT.q = e.target.value; clearTimeout(tm);
    tm = setTimeout(() => { const pos = e.target.selectionStart; renderLearn(); const el = $('ntSearch'); if (el){ el.focus(); try { el.setSelectionRange(pos, pos); } catch (x){} } }, 180);
  });
}

/* ---- course tips beside spots (owner only) ---- */
const KIND_KEYS = {'RFI':['rfi'], 'vs jam':['jamcall'], 'vs open':['vsopen'], 'vs 3-bet':['3b'], 'vs re-jam':['jamcall','ojam'], 'vs limp':['limp']};
function spotKeys(sp){
  const k = new Set(); if (!sp) return k;
  if (!sp.scen && sp.tid && typeof TEMPLATES !== 'undefined' && TEMPLATES[sp.tid]){
    // older drill types carry their own params: read the spot kind from the built spot
    if (/^p_/.test(sp.tid)) return spotKeys({...sp, scen:'post', dec:sp.dec || sp.tid.slice(2)});
    let b = null; try { b = typeof built === 'function' ? built(sp) : TEMPLATES[sp.tid].build(sp); } catch (e){}
    const ks = (b && KIND_KEYS[b.kind]) || [];
    ks.forEach(x => k.add(x));
    if (b && b.kind === 'vs open' && /BB/.test(b.title || '')) { k.delete('vsopen'); k.add('bb'); }
    if (b && b.kind === 'RFI' && +(sp.stack || 99) <= 12.5) k.add('push');
    if (sp.stage === 'bubble' || sp.stage === 'late') k.add('bub');
    if (sp.stage === 'ft') k.add('ft');
    if (sp.ctx && sp.ctx.pko) k.add('pko');
    return k;
  }
  const st = sp.stage;
  if (st === 'bubble' || st === 'late') k.add('bub');
  if (st === 'ft') k.add('ft');
  if (sp.ctx && sp.ctx.pko) k.add('pko');
  if (sp.prof) k.add('prof');
  const S = +sp.stack || 0;
  switch (sp.scen){
    case 'rfi': k.add('rfi'); if (S <= 12.5) k.add('push'); if (sp.hero === 'SB'){ k.add('bvb'); if (sp.ctx && sp.ctx.pko) k.add('sbpush'); } break;
    case 'jam': k.add('jamcall'); break;
    case 'ojam': k.add('jamcall'); k.add('ojam'); break;
    case 'open': { const eff = Math.min(S, +sp.vstack || S); if (sp.hero === 'BB') k.add('bb'); else k.add('vsopen'); if (sp.callers) k.add('squeeze'); if (eff <= 22.5 && sp.stage && sp.stage !== 'early' && sp.stage !== 'mid') k.add('resteal'); if (sp.hero === 'BB' && sp.vill === 'SB') k.add('bvb'); break; }
    case '3b': k.add('3b'); break;
    case 'limp': k.add('limp'); break;
    case 'post': {
      const d = sp.dec || (sp.tid || '').replace('p_', '');
      if (/xr/.test(sp.tid || '')) k.add('xr');
      if (d === 'cbet') k.add('cbet'); else if (d === 'vcbet'){ k.add('vcbet'); if (sp.cal === 'BB' || sp.pt === 'srp') k.add('xr'); } else if (d === 'barrel') k.add('barrel'); else if (d === 'rcall') k.add('river');
      k.add(S <= 30 ? 'short' : 'deep'); if (sp.pt === '3bp') k.add('3bp'); break;
    }
  }
  return k;
}
function courseTipsFor(keys, max){
  if (!notesOwner()) return [];
  if (!NT.data){ if (!NT.loading && !NT.err) setTimeout(() => ensureNotes(), 0); return []; }
  const out = [];
  for (const s of NT.data.sections || []) for (const c of s.cards){
    const ks = c.k || []; let sc = 0; for (const x of ks) if (keys.has(x)) sc++;
    if (sc) out.push({sc: sc / Math.sqrt(ks.length), c, s});
  }
  return out.sort((a, b) => b.sc - a.sc).slice(0, max || 2);
}
function courseTipsHtml(keys, max){
  const t = courseTipsFor(keys, max); if (!t.length) return '';
  return `<div class="rye-tip"><p class="kicker">RYE course</p>${t.map(x => `<details><summary>${x.s.icon || ''} ${esc(x.c.t)}</summary><ul>${x.c.b.map(y => `<li>${esc(y)}</li>`).join('')}</ul></details>`).join('')}</div>`;
}
const spotTipsHtml = sp => courseTipsHtml(spotKeys(sp), 2);

/* ---- the RYE Course panel ---- */
const RY = {tab:'notes', qz:null};
function updateRyeNav(){ if (typeof applyAccess === 'function') applyAccess(); const b = $('tabRye'); const own = notesOwner(); if (b) b.hidden = !own; if (own && !NT.data && !NT.loading && !NT.err) ensureNotes(); if (!own && store.mode === 'rye') setMode('learn'); }
function ryeQuizNew(){
  const qs = (NT.data && NT.data.quiz) || [];
  const order = shuffle(qs.map((_, i) => i)).slice(0, 10);
  RY.qz = {order, i:0, picks:[], done:false};
}
function ryeQuizHtml(){
  const qs = (NT.data && NT.data.quiz) || [];
  if (!qs.length) return '<p class="hint">No quiz questions yet.</p>';
  if (!RY.qz) ryeQuizNew();
  const Q = RY.qz;
  if (Q.done){
    const right = Q.picks.filter(p => p.ok).length;
    const best = Math.max(store.ryeQuizBest || 0, right); if (best !== store.ryeQuizBest){ store.ryeQuizBest = best; save(); }
    return `<div class="rq"><h3>Score: ${right} / ${Q.order.length}</h3><p class="hint">Best so far: ${best} / 10.</p>
      <ol class="rq-rev">${Q.order.map((qi, n) => { const q = qs[qi], p = Q.picks[n]; return `<li class="${p.ok ? 'ok' : 'bad'}"><b>${esc(q.q)}</b><br>${p.ok ? '✓' : `✗ You: ${esc(q.o[p.pick])} ·`} Answer: ${esc(q.o[q.a])}<br><span class="hint">${esc(q.e)}</span></li>`; }).join('')}</ol>
      <button class="btn primary" data-rq="new">New quiz</button></div>`;
  }
  const qi = Q.order[Q.i], q = qs[qi], p = Q.picks[Q.i];
  return `<div class="rq"><p class="kicker">Question ${Q.i + 1} of ${Q.order.length}</p><h3>${esc(q.q)}</h3>
    <div class="rq-o">${q.o.map((o, j) => `<button data-rq="pick" data-v="${j}" ${p ? 'disabled' : ''} class="${p ? (j === q.a ? 'ok' : j === p.pick ? 'bad' : '') : ''}">${esc(o)}</button>`).join('')}</div>
    ${p ? `<p class="rq-e"><b>${p.ok ? 'Right.' : 'Not quite.'}</b> ${esc(q.e)}</p><button class="btn primary" data-rq="next">${Q.i + 1 < Q.order.length ? 'Next →' : 'See score'}</button>` : ''}</div>`;
}
function ryeDrillsHtml(){
  const secs = (NT.data && NT.data.sections) || [];
  const all = [...new Set(secs.flatMap(s => s.drills || []))].filter(t => TEMPLATES[t] && TEMPLATES[t].gen);
  return `<div class="ry-drills"><button class="ry-dr big" data-ndrill="All course topics|${all.join(',')}"><b>📚 Course mix</b><span>Ten spots across every topic</span></button>
    ${typeof can !== 'function' || can('sim') ? `<button class="ry-dr big" data-ry="sim">` : `<button class="ry-dr big" hidden>`}<b>🏟 Bubble simulator</b><span>50 hands on a 1,000-player money bubble</span></button>
    ${secs.filter(s => (s.drills || []).some(t => TEMPLATES[t] && TEMPLATES[t].gen)).map(s => `<button class="ry-dr" data-ndrill="${esc(s.title)}|${s.drills.filter(t => TEMPLATES[t] && TEMPLATES[t].gen).join(',')}"><b>${s.icon || ''} ${esc(s.title)}</b><span>${s.cards.length} lessons · ${s.drills.filter(t => TEMPLATES[t] && TEMPLATES[t].gen).length} drill types</span></button>`).join('')}</div>`;
}
function ryeChartsHtml(){
  if (typeof COURSE === 'undefined') return '';
  const lab = {'100':'100bb', '50':'50bb', '20':'20bb'};
  let h = `<div class="nt-banner" style="cursor:default"><span>📗</span><div><b>RYE free tournament ranges</b><small>224 charts by Bencb at 50, 30 and 15bb: opens, facing opens, 3-bets, jams and limps.</small></div>
    <span style="display:flex;gap:8px"><button class="btn ghost" data-rfopen>Open charts</button><button class="btn primary" data-rfdrill>Drill</button></span></div>
    <p class="hint">Your course flat / 3-bet charts. Opening one switches the Charts page to the course set; the trainer then grades facing-open spots with them.</p>`;
  for (const d of Object.keys(COURSE)){
    const keys = Object.keys(COURSE[d]);
    h += `<h3>${lab[d] || d}</h3><div class="ry-charts">${keys.map(k => { const [hero, vill] = k.split('>'); return `<button data-rch="${d}|${hero}|${vill}">${esc(COURSE[d][k].name || k)}</button>`; }).join('')}</div>`;
  }
  return h;
}
function renderRye(){
  const root = $('rye'); if (!root) return;
  if (!notesOwner()){ root.innerHTML = '<section class="panel"><p>This panel is private to the app owner.</p></section>'; return; }
  if (!NT.data && !NT.loading && !NT.err) ensureNotes();
  const tabs = [['notes','Notes'],['quiz','Quiz'],['drills','Drills'],['charts','Course charts']];
  let body = '';
  if (NT.loading && !NT.data) body = '<p class="hint">Loading your course…</p>';
  else if (NT.err && !NT.data) body = `<p class="ag-err">${esc(NT.err)}</p><button class="btn ghost" data-nt="retry">Try again</button>`;
  else if (RY.tab === 'notes') body = notesBlock(true);
  else if (RY.tab === 'quiz') body = ryeQuizHtml();
  else if (RY.tab === 'drills') body = ryeDrillsHtml();
  else body = ryeChartsHtml();
  root.innerHTML = `<section class="panel ry"><div class="ry-head"><div><p class="kicker">Private · only on your account</p><h2>Raise Your Edge — Tournament Masterclass</h2>
    <p class="hint">Your course, condensed: notes by topic, a concept quiz, drills that use the course's ICM and exploit lessons, and your course charts.</p></div></div>
    <div class="subtabs ry-tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" data-ry="${k}" aria-selected="${RY.tab === k}">${l}</button>`).join('')}</div>
    <div class="ry-body">${body}</div></section>`;
}
function initRye(){
  const root = $('rye'); if (!root) return;
  $('tabRye').onclick = () => setMode('rye');
  root.addEventListener('click', e => {
    const t = e.target.closest('[data-ry]');
    if (t){ const v = t.dataset.ry;
      if (v === 'sim'){ store.simCfg = Object.assign({}, store.simCfg || {}, {stage:'bubble', entrants:1000, left:null, type:'nlh', stacks:['mix'], field:'micro', hands:50}); save(); setMode('trainer'); startPack('sim'); return; }
      RY.tab = v; renderRye(); return; }
    const s = e.target.closest('[data-nsec]'); if (s){ NT.sec = s.dataset.nsec; NT.q = ''; renderRye(); return; }
    const d = e.target.closest('[data-ndrill]'); if (d){ setMode('trainer'); startPack('notes:' + d.dataset.ndrill); return; }
    if (e.target.closest('[data-rfopen]')){ CH.set = 'free'; setMode('charts'); return; }
    if (e.target.closest('[data-rfdrill]')){ startRyeFree(null); return; }
    const c = e.target.closest('[data-rch]'); if (c){ const [dd, hero, vill] = c.dataset.rch.split('|'); openChart({kind:'course', d:dd, hero, vill}); return; }
    const q = e.target.closest('[data-rq]');
    if (q){ const Q = RY.qz, qs = NT.data.quiz;
      if (q.dataset.rq === 'pick'){ const j = +q.dataset.v; Q.picks[Q.i] = {pick:j, ok:j === qs[Q.order[Q.i]].a}; }
      else if (q.dataset.rq === 'next'){ if (Q.i + 1 < Q.order.length) Q.i++; else Q.done = true; }
      else if (q.dataset.rq === 'new') ryeQuizNew();
      renderRye(); return; }
    const b = e.target.closest('[data-nt]');
    if (b){ if (b.dataset.nt === 'retry'){ NT.err = ''; ensureNotes(true); renderRye(); } }
  });
  let tm = null;
  root.addEventListener('input', e => {
    if (e.target.id !== 'ntSearch') return;
    NT.q = e.target.value; clearTimeout(tm);
    tm = setTimeout(() => { const pos = e.target.selectionStart; renderRye(); const el = $('ntSearch'); if (el){ el.focus(); try { el.setSelectionRange(pos, pos); } catch (x){} } }, 180);
  });
  updateRyeNav();
}
