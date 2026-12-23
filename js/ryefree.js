/* ---------- RYE free tournament ranges (Bencb, Pairrd free tier) ----------
   224 charts at 50/30/15bb, served by /api/ryefree only to the owner and users with the RYE switch.
   Shown as a third chart set in Charts and drilled through the 'ryefree' template, which deals the
   spot with this app's table engine and grades the hand against the RYE chart. */
const RF = {data:null, nodes:null, loading:false, err:'', only:null, sel:{hero:'BB', kind:'Facing Open', vill:'BU', bb:'30'}};

async function ensureRyeFree(force){
  if (typeof can === 'function' && !can('rye')) return false;
  if (RF.nodes && !force) return true;
  if (RF.loading) return false;
  RF.loading = true; RF.err = '';
  try {
    let token = null;
    if (typeof AUTH !== 'undefined' && AUTH.sb){ const { data } = await AUTH.sb.auth.getSession(); token = data && data.session && data.session.access_token; }
    const r = await fetch('/api/ryefree', {headers:token ? {Authorization:`Bearer ${token}`} : {}});
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `Ranges unavailable (${r.status}).`);
    rfLoad(j);
  } catch (e){ RF.err = e.message || 'Could not load the ranges.'; }
  RF.loading = false;
  if (RF.nodes && typeof buildCache !== 'undefined'){ buildCache.clear(); if (typeof PFR_CACHE !== 'undefined') PFR_CACHE.clear(); }
  if (document.body.dataset.mode === 'charts' && typeof renderCharts === 'function') renderCharts();
  return !!RF.nodes;
}
function rfLoad(j){
  RF.data = j; RF.nodes = {};
  for (const [path, [acts, cells]] of Object.entries(j.r)){
    const toks = cells.split(' '), m = {};
    j.order.forEach((h, i) => {
      const t = toks[i]; if (!t) return;
      const e = {}; for (const part of t.split(',')){ const [a, p] = part.split(':'); e[+a] = p == null ? 1 : +p / 100; }
      m[h] = e;
    });
    RF.nodes[path] = {path, acts, m, parts:rfParts(path)};
  }
}
// "BU/Facing Open/vs CO/30bb" -> {hero, kind, vill, bb}
function rfParts(path){
  const p = path.split('/'); const bb = p[p.length - 1].replace('bb', '');
  return {hero:p[0], kind:p[1], vill:p.length > 3 ? p[2].replace(/^vs /, '') : '', bb};
}
const RF_KINDS = ['RFI', 'Facing Open', 'Facing 3B', 'Facing 3B Jam', 'Facing Openjam', 'Facing Limp', 'Limp Facing Action'];
const RF_KIND_LABEL = {'RFI':'Open (first in)', 'Facing Open':'Facing an open', 'Facing 3B':'Opened, facing a 3-bet', 'Facing 3B Jam':'Opened, facing a 3-bet jam', 'Facing Openjam':'Facing an open-jam', 'Facing Limp':'Facing a limp', 'Limp Facing Action':'Limped, BB raises'};
const rfList = () => Object.values(RF.nodes || {});
function rfFix(){
  const L = rfList(); const S = RF.sel;
  const heroes = POS.filter(p => L.some(n => n.parts.hero === p)); if (!heroes.includes(S.hero)) S.hero = heroes.includes('BB') ? 'BB' : heroes[0];
  const kinds = RF_KINDS.filter(k => L.some(n => n.parts.hero === S.hero && n.parts.kind === k)); if (!kinds.includes(S.kind)) S.kind = kinds[0];
  const vills = [...new Set(L.filter(n => n.parts.hero === S.hero && n.parts.kind === S.kind).map(n => n.parts.vill))];
  if (!vills.includes(S.vill)) S.vill = vills[vills.length - 1];
  const bbs = [...new Set(L.filter(n => n.parts.hero === S.hero && n.parts.kind === S.kind && n.parts.vill === S.vill).map(n => n.parts.bb))].sort((a, b) => b - a);
  if (!bbs.includes(S.bb)) S.bb = bbs[0];
  return {heroes, kinds, vills, bbs};
}
const rfPathOf = s => `${s.hero}/${s.kind}${s.vill ? '/vs ' + s.vill : ''}/${s.bb}bb`;
function rfNode(s){ return RF.nodes && RF.nodes[rfPathOf(s)]; }

// RYE action name -> this app's action key
function rfKey(name, kind){
  if (/^fold/i.test(name)) return 'fold';
  if (/^check/i.test(name)) return 'check';
  if (/^call/i.test(name)) return kind === 'RFI' ? 'limp' : 'call';
  if (/^jam|all/i.test(name)) return 'jam';
  if (/^4b/i.test(name)) return '4b';
  if (/^3b/i.test(name)) return '3b';
  if (/^raise|^open/i.test(name)) return 'raise';
  return 'fold';
}
const RF_FALLBACK = {limp:['limp','call'], call:['call','limp'], raise:['raise','3b','jam'], '3b':['3b','raise','jam'], '4b':['4b','jam','raise'], jam:['jam','4b','3b','raise'], check:['check','fold'], fold:['fold']};
const rfSize = name => { const m = String(name).match(/([\d.]+)\s*bb/i); return m ? +m[1] : null; };
// open size the villain uses in this tree (from their RFI chart), else a sensible default
function rfOpen(vill, bb){
  const n = RF.nodes && RF.nodes[`${vill}/RFI/${bb}bb`]; const s = n && n.acts.map(rfSize).find(Boolean);
  return s || (vill === 'SB' ? 3 : bb <= 15 ? 2 : 2.1);
}
// engine params for a chart path (null for chart-only nodes the table engine can't deal)
function rfParams(path){
  const n = RF.nodes[path]; if (!n) return null;
  const {hero, kind, vill, bb} = n.parts, stack = +bb;
  if (kind === 'RFI') return {scen:'rfi', hero, stack};
  if (kind === 'Facing Open') return {scen:'open', hero, vill, open:rfOpen(vill, bb), stack};
  if (kind === 'Facing 3B') return {scen:'3b', hero, vill, open:rfOpen(hero, bb), stack};
  if (kind === 'Facing 3B Jam') return {scen:'ojam', hero, vill, open:rfOpen(hero, bb), stack, jam:stack};
  if (kind === 'Facing Openjam') return {scen:'jam', hero, vill, stack, jam:stack};
  if (kind === 'Facing Limp' && hero === 'BB' && vill === 'SB') return {scen:'limp', hero, vill, limpers:1, stack};
  return null;
}
const rfDrillable = () => rfList().filter(n => rfParams(n.path));

// the RYE chart as a strategy in the engine's {hand:{w,f,near,mixed}} format, mapped to the spot's actions
function rfStrat(n, actions){
  const have = actions.map(a => a.k), strat = {};
  const keyOf = i => { const k = rfKey(n.acts[i], n.parts.kind); return (RF_FALLBACK[k] || [k]).find(x => have.includes(x)) || 'fold'; };
  const top = h => { const e = n.m[h]; if (!e) return null; let b = null, bv = -1; for (const i in e) if (e[i] > bv){ bv = e[i]; b = keyOf(+i); } return b; };
  for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++){
    const h = handAt(i, j), e = n.m[h];
    if (!e){ strat[h] = {w:0}; continue; }
    const f = {}; let tot = 0;
    for (const a in e){ const k = keyOf(+a); f[k] = (f[k] || 0) + e[a]; tot += e[a]; }
    if (tot < 0.999) f.fold = (f.fold || 0) + 1 - tot;
    const live = Object.values(f).filter(v => v > 0.04).length;
    const t = top(h);
    const nb = [[i-1,j],[i+1,j],[i,j-1],[i,j+1]].filter(([a, b]) => a >= 0 && a < 13 && b >= 0 && b < 13);
    strat[h] = {w:1, f, mixed:live > 1, near:live > 1 || nb.some(([a, b]) => { const u = top(handAt(a, b)); return u && u !== t; })};
  }
  return strat;
}
// trainer grading: the RYE chart for a standard chip-EV spot (50/30/15bb trees), else null
function rfPathFor(sp){
  if (!RF.nodes || (typeof can === 'function' && !can('rye'))) return null;
  const S = +sp.stack; const d = S >= 40 && S <= 75 ? 50 : S >= 24 && S < 40 ? 30 : S >= 12.5 && S <= 20 ? 15 : null;
  if (!d || sp.callers || (sp.limpers || 0) > 1) return null;
  const H = sp.hero, V = sp.vill;
  const p = sp.scen === 'rfi' ? `${H}/RFI/${d}bb`
    : sp.scen === 'open' ? `${H}/Facing Open/vs ${V}/${d}bb`
    : sp.scen === '3b' ? `${H}/Facing 3B/vs ${V}/${d}bb`
    : sp.scen === 'ojam' ? `${H}/Facing 3B Jam/vs ${V}/${d}bb`
    : sp.scen === 'jam' && d === 15 ? `${H}/Facing Openjam/vs ${V}/15bb`
    : sp.scen === 'limp' && H === 'BB' && V === 'SB' ? `BB/Facing Limp/vs SB/${d}bb` : null;
  return p && RF.nodes[p] ? p : null;
}
function rfOverlay(sp, b){
  const path = rfPathFor(sp); if (!path || !b || !b.strat || !b.actions) return b;
  const n = RF.nodes[path], rs = rfStrat(n, b.actions), strat = {};
  // hands outside the RYE node (e.g. not in its opening range) keep this app's answer, so old spots still grade
  for (const h in b.strat) strat[h] = rs[h] && rs[h].f ? rs[h] : b.strat[h];
  const share = k => Math.round(rangeShare(strat, [k]) * 100);
  const mix = b.actions.filter(a => a.k !== 'fold' && share(a.k) > 0).map(a => `${(a.label || ACT[a.k].label).toLowerCase()} ${share(a.k)}%`).join(', ');
  return Object.assign({}, b, {strat, comboF:null, gradeHand:null, ryePath:path,
    lesson:`RYE range (${n.parts.hero}${n.parts.vill ? ' vs ' + n.parts.vill : ''}, ${n.parts.bb}bb chart): ${mix || 'fold everything'}.`});
}
TEMPLATES.ryefree = {
  name:'RYE free ranges',
  gen:r => {
    if (!RF.nodes) return {scen:'rfi', hero:'CO', stack:30};
    const pool = (RF.only && RF.only.length ? RF.only : rfDrillable().map(n => n.path));
    const path = pool[Math.floor(r() * pool.length)];
    return {...rfParams(path), ryef:path};
  },
  build:p => {
    const q = {...p}; delete q.ryef; delete q.tid;
    const base = solveSpot(q), n = RF.nodes && RF.nodes[p.ryef];
    if (!n) return base;
    const strat = rfStrat(n, base.actions);
    const what = RF_KIND_LABEL[n.parts.kind] || n.parts.kind;
    const share = k => Math.round(rangeShare(strat, [k]) * 100);
    const mix = base.actions.filter(a => a.k !== 'fold' && share(a.k) > 0).map(a => `${(a.label || ACT[a.k].label).toLowerCase()} ${share(a.k)}%`).join(', ');
    return Object.assign({}, base, {strat, comboF:null, gradeHand:null,
      short:`RYE · ${n.parts.hero} ${what.toLowerCase()}${n.parts.vill ? ' vs ' + n.parts.vill : ''} · ${n.parts.bb}bb`,
      lesson:`RYE free range (${n.parts.hero}${n.parts.vill ? ' vs ' + n.parts.vill : ''}, ${n.parts.bb}bb): ${mix || 'fold everything'}. Graded against the Raise Your Edge chart, not this app's exploit charts.`});
  }
};
function startRyeFree(paths, title){
  const go = () => {
    RF.only = paths || null; S.rfKeep = true;
    const pack = PACKS.find(p => p.id === 'ryefree');
    pack.desc = title || 'Spots from the Raise Your Edge free tournament ranges (50, 30 and 15bb), graded against those charts.';
    startPack('ryefree');
    if (typeof setMode === 'function') setMode('trainer');
  };
  if (RF.nodes) return go();
  toast('Loading the RYE ranges…');
  ensureRyeFree().then(ok => ok ? go() : toast(RF.err || 'Could not load the RYE ranges.'));
}

/* ---- chart view ---- */
function renderFreeCharts(){
  if (!RF.nodes){
    if (!RF.loading && !RF.err) ensureRyeFree();
    $('cIn').innerHTML = `<div><h2>Preflop charts</h2></div>${srcRow()}<p class="hint">${RF.err ? esc(RF.err) : 'Loading the RYE free ranges…'}</p>`;
    $('cChart').innerHTML = ''; $('cNotes').innerHTML = '';
    return;
  }
  const {heroes, kinds, vills, bbs} = rfFix(); const S = RF.sel; const n = rfNode(S);
  const chip = (c, v, label, on, extra = '') => `<button data-rf="${c}" data-v="${esc(v)}" aria-pressed="${on}" ${extra}>${label}</button>`;
  const total = m => { let t = 0; for (const h in m){ const e = m[h]; t += combos(h) * Object.entries(e).filter(([i]) => !/^fold/i.test(n.acts[i])).reduce((a, [, v]) => a + v, 0); } return t; };
  const inRange = m => { let t = 0; for (const h in m) t += combos(h); return t; };
  const keys = n.acts.map(a => rfKey(a, n.parts.kind));
  const col = i => (ACT[keys[i]] || ACT.fold).color;
  const drillable = !!rfParams(n.path);
  $('cIn').innerHTML = `
    <div><h2>Preflop charts</h2><p class="hint">Raise Your Edge free tournament ranges by Bencb: ${rfList().length} charts at 50, 30 and 15bb, 8-max with a big blind ante.</p></div>
    ${srcRow()}
    <div class="fld"><span class="fl">Your position</span><div class="chips pos">${heroes.map(p => chip('hero', p, p, S.hero === p)).join('')}</div></div>
    <div class="fld"><span class="fl">Situation</span><div class="chips">${kinds.map(k => chip('kind', k, RF_KIND_LABEL[k] || k, S.kind === k)).join('')}</div></div>
    ${vills[0] ? `<div class="fld"><span class="fl">Against</span><div class="chips pos">${vills.map(v => chip('vill', v, v.replace(' C,SB R', ' (limp, raise)'), S.vill === v)).join('')}</div></div>` : ''}
    <div class="fld"><span class="fl">Effective stack</span><div class="chips">${bbs.map(b => chip('bb', b, b + 'bb', S.bb === b)).join('')}</div></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn primary" id="rfDrill" ${drillable ? '' : 'disabled title="This node has no table drill yet"'}>Drill this chart</button>
      <button class="btn ghost" id="rfDrillAll">Drill all RYE ranges</button>
    </div>
    <p class="policy">Raise Your Edge material: for your own study between sessions. GGPoker bans charts of any kind during play.</p>`;
  let cells = '';
  for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++){
    const h = handAt(i, j), e = n.m[h];
    let bg = '', tip = `${h}: not in range`;
    if (e){
      let x = 0; const st = [];
      for (const k in e){ st.push(`${col(+k)} ${x.toFixed(1)}% ${(x + e[k] * 100).toFixed(1)}%`); x += e[k] * 100; }
      bg = st.length === 1 ? st[0].split(' ')[0] : `linear-gradient(90deg,${st.join(',')})`;
      tip = `${h}: ` + Object.entries(e).map(([k, v]) => `${n.acts[k]} ${Math.round(v * 100)}%`).join(', ');
    }
    cells += `<button class="cell${e ? '' : ' fold'}" data-h="${h}" title="${esc(tip)}" aria-label="${esc(tip)}" style="${bg ? 'background:' + bg : ''}">${h}</button>`;
  }
  const shareOf = i => { let t = 0; for (const h in n.m) t += (n.m[h][i] || 0) * combos(h); return t; };
  const base = n.parts.kind === 'Facing 3B' || n.parts.kind === 'Facing 3B Jam' || n.parts.kind === 'Limp Facing Action' ? inRange(n.m) : 1326;
  const sum = n.acts.map((a, i) => `<div class="sum" style="--ac:${col(i)}"><b style="font-size:15px;text-transform:none">${esc(a)}</b><span>${Math.round(shareOf(i) / base * 100)}%</span></div>`).join('');
  const title = `${S.hero} · ${RF_KIND_LABEL[S.kind] || S.kind}${S.vill ? ' vs ' + S.vill : ''} · ${S.bb}bb`;
  $('cChart').innerHTML = `
    <div class="c-head"><h2>${esc(title)}</h2></div>
    <p class="c-sit">${esc(base === 1326 ? `You play ${Math.round(total(n.m) / 1326 * 100)}% of hands.` : `Only hands that got here are coloured; shares are of those ${Math.round(base)} combos.`)}</p>
    <div class="range-grid">
      <div class="mx-wrap"><div class="mx pickable" id="rfMx">${cells}</div></div>
      <div class="side">
        <p class="kicker" style="margin-bottom:8px">Actions</p>
        <div class="summary" style="grid-template-columns:repeat(auto-fill,minmax(130px,1fr))">${sum}</div>
        <hr><h4>Hand</h4><div class="handbox" id="rfHand"></div><div class="freqs" id="rfFreqs" style="grid-template-columns:1fr"></div>
      </div>
    </div>`;
  const showHand = h => {
    const e = n.m[h];
    $('rfHand').innerHTML = `<span class="handname">${h}</span><span style="color:var(--muted)">${combos(h)} combos</span>`;
    $('rfFreqs').innerHTML = e ? Object.entries(e).map(([k, v]) => `<div class="fq" style="--ac:${col(+k)};display:flex;justify-content:space-between;align-items:center;text-align:left"><b style="text-transform:none">${esc(n.acts[k])}</b><span style="font-size:22px">${Math.round(v * 100)}%</span></div>`).join('') : '<p class="hint">Not in this range (folded earlier).</p>';
  };
  RF.hand = RF.hand || 'AKs'; showHand(RF.hand);
  const mx = $('rfMx');
  mx.addEventListener('mouseover', ev => { const c = ev.target.closest('.cell'); if (c) showHand(c.dataset.h); });
  mx.addEventListener('click', ev => { const c = ev.target.closest('.cell'); if (c){ RF.hand = c.dataset.h; showHand(RF.hand); } });
  mx.addEventListener('mouseleave', () => showHand(RF.hand));
  // compare with this app's own chart for the same spot, where there is one
  let cmp = '';
  const prm = rfParams(n.path);
  if (prm && n.parts.kind !== 'Facing 3B' && n.parts.kind !== 'Facing 3B Jam'){
    try { const b = solveSpot(prm); let t = 0; for (const h in b.strat){ const e = b.strat[h]; if (e.f) t += combos(h) * (1 - (e.f.fold || 0) - (e.f.check || 0)); }
      cmp = `<p><b>This app's exploit chart</b> plays ${Math.round(t / 1326 * 100)}% here, the RYE chart ${Math.round(total(n.m) / 1326 * 100)}%. The exploit charts sit a little tighter early on purpose: the micro pool cold-calls and overplays multiway pots.</p>`; } catch (e){}
  }
  $('cNotes').innerHTML = `<h3>About this chart</h3>${cmp}
    ${typeof courseTipsHtml === 'function' ? courseTipsHtml(new Set(n.parts.kind === 'RFI' ? ['rfi'] : n.parts.kind === 'Facing Openjam' ? ['jamcall'] : n.parts.kind.startsWith('Facing 3B') ? ['3b'] : n.parts.hero === 'BB' ? ['bb','vsopen'] : ['vsopen']), 3) : ''}
    <p class="muted">Source: ${esc(RF.data.source)}. Chip-EV ranges for the early and middle stages, 8-max, 1bb big blind ante. Near the bubble and at final tables, play tighter than these charts.</p>`;
}
function initRyeFree(){
  $('cIn').addEventListener('click', ev => {
    const c = ev.target.closest('button[data-rf]');
    if (c){ RF.sel[c.dataset.rf] = c.dataset.v; renderCharts(); return; }
    if (ev.target.closest('#rfDrill')){ const S = RF.sel; startRyeFree([rfPathOf(S)], `RYE chart: ${S.hero} ${(RF_KIND_LABEL[S.kind] || S.kind).toLowerCase()}${S.vill ? ' vs ' + S.vill : ''}, ${S.bb}bb. Ten hands graded against it.`); return; }
    if (ev.target.closest('#rfDrillAll')) startRyeFree(null);
  });
}
