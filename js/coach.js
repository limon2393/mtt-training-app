/* ================= SESSION COACH =================
   After a session: grade the hands, rank the costliest decisions in big blinds,
   push the misses into the leak queue, keep a history of sessions, and build a
   warm-up for next time. Also links a PokerCraft download folder (Chrome/Edge)
   so new hand histories are picked up when you open the app. */

/* ---- what a decision cost, in big blinds ----
   All-in calls and short-stack jams: exact chipEV against the pool ranges the charts use.
   Everything else: an estimate from how far off the chart the play was and the pot size. */
function evCallAllin(sp, hand){
  const H = sp.hero, V = sp.vill, S = sp.stack, reJam = sp.scen === 'ojam';
  const J = sp.jam || sp.vstack || S, E = Math.min(S, J);
  const heroIn = reJam ? (sp.open || 2.2) : posted(H) + (H === 'BB' ? 1 : 0);
  const dead = reJam
    ? 1 + (H !== 'SB' && V !== 'SB' ? 0.5 : 0) + (H !== 'BB' && V !== 'BB' ? 1 : 0)
    : (H !== 'SB' && V !== 'SB' ? 0.5 : 0) + (H !== 'BB' && V !== 'BB' ? 2 : 0);
  const vr = reJam ? rejamRangeOf(V, H, J) : jamRangeOf(V, J);
  const e = eqVsRange(hand, vr);
  return {fold:-heroIn, call:e * (E + dead) - (1 - e) * E, eq:e};
}
function evPushFirstIn(sp, hand, eff){
  const H = sp.hero, E = Math.min(sp.stack, eff || sp.stack), hp = posted(H);
  let pNo = 1, ev = 0;
  for (const cp of POS.slice(pIdx(H) + 1)){
    const cIn = posted(cp) + (cp === 'BB' ? 1 : 0), D = 2.5 - hp - cIn;
    const rng = callRangeVsJam(H, cp, E, 0), fq = rangeSharePct(rng) / 100, e = eqVsRange(hand, rng);
    ev += pNo * fq * (e * (E + D) - (1 - e) * E); pNo *= 1 - fq;
  }
  return {fold:-hp, jam:ev + pNo * (2.5 - hp)};
}
function costOf(r){
  if (r.verdict === 'best' || r.verdict === 'good') return {bb:0, exact:false};
  const sp = r.sp, w = r.verdict === 'mistake' ? 1 : 0.5;
  try {
    if ((sp.scen === 'jam' && !sp.callers) || sp.scen === 'ojam'){
      const ev = evCallAllin(sp, r.hand), mine = r.playedKey === 'fold' ? ev.fold : ev.call;
      const d = Math.max(ev.fold, ev.call) - mine;
      if (d > 0.05) return {bb:r1(d), exact:true};
    }
    if (sp.scen === 'rfi' && sp.stack <= 15 && (r.playedKey === 'jam' || r.playedKey === 'fold')){
      const ev = evPushFirstIn(sp, r.hand, r.eff), mine = r.playedKey === 'fold' ? ev.fold : ev.jam;
      const d = Math.max(ev.fold, ev.jam) - mine;
      if (d > 0.05) return {bb:r1(d), exact:true};
    }
  } catch (e) {}
  const k = {rfi:0.45, limp:0.5, open:0.3 + 0.25 * (sp.open || 2.2), '3b':0.4 + 0.25 * (sp.threeb || 7), jam:0.25 * Math.min(sp.stack, sp.jam || sp.stack), ojam:0.25 * Math.min(sp.stack, sp.jam || sp.stack)}[sp.scen] || 0.5;
  return {bb:r1(Math.max(0.1, w * k)), exact:false};
}
const fmtBB = (c, sign = true) => `${c.exact ? '' : '≈'}${sign ? '−' : ''}${c.bb.toFixed(1)}bb`;

/* ---- sessions ---- */
const SESSION_MAX = 30;
function buildSession(R){
  const rows = R.rows;
  const ok = rows.filter(r => r.verdict === 'best' || r.verdict === 'good').length;
  const bad = rows.filter(r => r.cost.bb > 0);
  const tmap = {};
  for (const h of R.meta){
    const t = tmap[h.tid || '?'] || (tmap[h.tid || '?'] = {tid:h.tid, name:h.tname || (h.tid ? `Tournament #${h.tid}` : 'Tournament'), hands:0, graded:0, ok:0, bb:0, from:h.ts, to:h.ts});
    t.hands++; if (h.ts){ t.from = Math.min(t.from || h.ts, h.ts); t.to = Math.max(t.to || 0, h.ts); }
  }
  for (const r of rows){ const t = tmap[r.tid || '?']; if (!t) continue; t.graded++; if (r.verdict === 'best' || r.verdict === 'good') t.ok++; t.bb += r.cost.bb; }
  const cats = {};
  for (const r of rows){ const c = cats[r.cat || 'other'] || (cats[r.cat || 'other'] = {n:0, bad:0, bb:0, sum:0}); c.n++; c.sum += r.score; c.bb += r.cost.bb; if (r.cost.bb > 0) c.bad++; }
  for (const k in cats){ cats[k].bb = r1(cats[k].bb); cats[k].avg = Math.round(cats[k].sum / cats[k].n); delete cats[k].sum; }
  const ts = R.meta.map(h => h.ts).filter(Boolean);
  const ids = R.meta.map(h => h.id).sort();
  const real = r => ({played:r.played, best:r.topLabel, tname:(tmap[r.tid || '?'] || {}).name || '', id:r.id});
  const top = bad.slice().sort((a, b) => b.cost.bb - a.cost.bb).slice(0, 10).map(r => ({p:r.post ? {...r.sp, hand:r.hand, suits:r.suits, real:real(r)} : {tid:'hh', ...r.sp, hand:r.hand, suits:r.suits, real:real(r)}, id:r.id, post:!!r.post, board:r.board || null, cards:r.cards, hand:r.hand, label:r.label, played:r.played, best:r.best, top:r.topLabel, cost:r.cost, cat:r.cat, tname:(tmap[r.tid || '?'] || {}).name || ''}));
  return {
    id:`${ids[0] || ''}~${ids[ids.length - 1] || ''}~${ids.length}`, at:Date.now(),
    from:ts.length ? Math.min(...ts) : Date.now(), to:ts.length ? Math.max(...ts) : Date.now(),
    hands:R.parsed, graded:rows.length, acc:rows.length ? Math.round(ok / rows.length * 100) : 0,
    avg:rows.length ? Math.round(rows.reduce((a, r) => a + r.score, 0) / rows.length) : 0,
    bb:r1(bad.reduce((a, r) => a + r.cost.bb, 0)), misses:bad.length,
    tourneys:Object.values(tmap).sort((a, b) => (a.from || 0) - (b.from || 0)).slice(0, 20).map(t => ({...t, bb:r1(t.bb), acc:t.graded ? Math.round(t.ok / t.graded * 100) : null})),
    cats, top, pre:rows.filter(r => !r.post).length, postN:rows.filter(r => r.post).length, freq:postFreq(rows)
  };
}
function saveSession(ses){
  store.sessions = (store.sessions || []).filter(s => s.id !== ses.id);
  store.sessions.unshift(ses);
  store.sessions.sort((a, b) => b.to - a.to);
  if (store.sessions.length > SESSION_MAX) store.sessions.length = SESSION_MAX;
  store.hhLast = {date:todayKey(), hands:ses.hands, graded:ses.graded, acc:ses.acc};
  save();
}
const sesDate = s => new Date(s.to || s.at).toLocaleDateString('en-GB', {day:'numeric', month:'short'});
const sesLong = s => new Date(s.to || s.at).toLocaleDateString('en-GB', {weekday:'short', day:'numeric', month:'short', year:'numeric'});

/* single-series bar chart (same look as the Home practice chart) */
function barChart(series, {max, suffix = '', label}){
  const W = 640, H = 190, L = 34, R = 8, T = 18, B = 26, n = series.length;
  const top = max || Math.max(1, ...series.map(p => p.v));
  const step = top / 4, cw = (W - L - R) / n, bw = Math.max(2, Math.min(48, cw - 2)), y = v => T + (H - T - B) * (1 - v / top);
  let g = '<g class="grid">', ax = '<g class="ax">';
  for (let i = 0; i <= 4; i++){ const v = step * i; g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/>`; ax += `<text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${Math.round(v)}${suffix}</text>`; }
  const every = Math.ceil(n / 8);
  series.forEach((p, i) => { if ((n - 1 - i) % every === 0) ax += `<text x="${L + i * cw + cw / 2}" y="${H - 6}" text-anchor="middle">${esc(p.x)}</text>`; });
  g += '</g>'; ax += '</g>';
  let cols = '';
  series.forEach((p, i) => {
    const x = L + i * cw + (cw - bw) / 2, yy = y(p.v), bottom = y(0), h = bottom - yy, r = Math.min(4, bw / 2, h);
    const path = h > 0 ? `M${x},${bottom}V${yy + r}Q${x},${yy} ${x + r},${yy}H${x + bw - r}Q${x + bw},${yy} ${x + bw},${yy + r}V${bottom}Z` : '';
    cols += `<g class="col" data-tip="${esc(p.tip)}"><rect class="hit" x="${L + i * cw}" y="${T}" width="${cw}" height="${H - T - B}"/>${path ? `<path class="bar" d="${path}"/>` : ''}</g>`;
  });
  const last = series[n - 1];
  const lbl = last ? `<text class="lbl" x="${L + (n - 1) * cw + cw / 2}" y="${y(last.v) - 6}" text-anchor="middle">${last.v}${suffix}</text>` : '';
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}: ${series.map(p => `${p.x} ${p.v}${suffix}`).join(', ')}">${g}${ax}${cols}${lbl}</svg>`;
}

/* ---- postflop frequencies: you vs the charts, for the hands you actually held ---- */
const FREQ_DRILL = {cbet:'cat:post_cbet', xr:'xr', fvc:'cat:post_vcbet', rip:'cat:post_vcbet', barrel:'cat:post_barrel', rfold:'cat:post_rcall'};
function freqVerdict(x){ const d = x.you - x.chart; return Math.abs(d) < 8 ? {t:'About right', c:'var(--best)'} : d < 0 ? {t:'Too rarely', c:'var(--mistake)'} : {t:'Too often', c:'var(--mistake)'}; }
function freqPanel(fr){
  const worst = fr.slice().sort((a, b) => Math.abs(b.you - b.chart) - Math.abs(a.you - a.chart))[0];
  return `<section class="panel"><p class="kicker">Postflop frequencies</p><p class="hint">How often you took each line, against how often the charts would with the same hands.${worst && Math.abs(worst.you - worst.chart) >= 8 ? ` Biggest gap: <b>${esc(worst.label.toLowerCase())}</b> (${worst.you}% vs ${worst.chart}%).` : ''}</p>
    <div class="pfq">${fr.map(x => { const v = freqVerdict(x); return `<div class="pfq-row"><div class="pfq-l"><b>${esc(x.label)}</b><small>${esc(x.sub ? x.sub + ' · ' : '')}${x.n} spots</small></div>
      <div class="pfq-bar" role="img" aria-label="You ${x.you}%, charts ${x.chart}%"><i style="width:${x.you}%"></i><u style="left:${x.chart}%"></u></div>
      <div class="pfq-v"><span>You <b>${x.you}%</b></span><span>Charts <b>${x.chart}%</b></span><em style="color:${v.c}">${v.t}</em>${Math.abs(x.you - x.chart) >= 8 && FREQ_DRILL[x.k] ? `<button class="btn ghost" data-fqdrill="${FREQ_DRILL[x.k]}" style="padding:5px 10px">Drill</button>` : ''}</div></div>`; }).join('')}</div>
    <p class="hint pfq-key"><i></i> you <u></u> charts</p></section>`;
}

/* ---- the report ---- */
function costRow(r, i){
  return `<div class="hh-row co-row"><span class="co-cost${r.cost.exact ? '' : ' est'}">${fmtBB(r.cost)}</span>
    <span>${r.cards.map(miniCard).join('')}</span>
    <span class="hh-t">${r.board ? `<span class="co-board">${r.board.map(miniCard).join('')}</span>` : ''}${esc(r.label)}: you <b>${esc(r.played)}</b>, chart <b>${esc(r.best)}</b>${r.tname ? `<small class="co-tn">${esc(r.tname)}</small>` : ''}</span>
    <span class="co-btns">${r.id ? `<button class="btn ghost" data-hv="${esc(r.id)}" style="padding:6px 10px">See hand</button>` : ''}<button class="btn ghost" data-coopen="${i}" style="padding:6px 10px">${r.post ? 'Replay' : 'Open'}</button></span></div>`;
}
function renderSessionReport(ses, rows){
  const verdictCol = ringColor(ses.avg, ses.graded);
  const catList = Object.entries(ses.cats).map(([k, c]) => ({k, label:(CATS[k] || {label:'Other'}).label, ...c})).sort((a, b) => b.bb - a.bb);
  const worst = catList.find(c => c.bb > 0);
  const kpi = (l, v, n, col) => `<div class="kpi"><small>${l}</small><b${col ? ` style="color:${col}"` : ''}>${v}</b><span>${n}</span></div>`;
  let h = `<section class="panel"><p class="kicker">Session review · ${esc(sesLong(ses))}</p>
    <h2 style="margin:2px 0 6px">${ses.misses ? `${ses.misses} decision${ses.misses === 1 ? '' : 's'} to fix` : 'Clean session'}</h2>
    <p class="hint">${ses.hands} hands across ${ses.tourneys.length} tournament${ses.tourneys.length === 1 ? '' : 's'}. ${ses.graded} decisions graded${ses.postN != null ? ` (${ses.pre} preflop, ${ses.postN} postflop)` : ''}.${worst ? ` Biggest leak: <b>${esc(worst.label.toLowerCase())}</b> (${fmtBB({bb:worst.bb, exact:false})}).` : ''}</p>
    <div class="kpis co-kpis">
      ${kpi('Matched the charts', ses.graded ? ses.acc + '%' : '–', `${ses.graded - ses.misses} of ${ses.graded}`, ses.graded ? verdictCol : '')}
      ${kpi('Average score', ses.graded ? ses.avg : '–', ses.avg >= 85 ? 'excellent' : ses.avg >= 75 ? 'solid' : ses.avg >= 60 ? 'improving' : 'keep drilling')}
      ${kpi('Lost to mistakes', `${ses.bb.toFixed(1)}<small class="kpi-of">bb</small>`, ses.graded ? `≈${Math.round(ses.bb / ses.graded * 100)}bb per 100` : '', ses.bb > 0 ? 'var(--mistake)' : '')}
      ${kpi('Added to leak queue', ses.misses, ses.misses ? 'spaced review' : 'nothing to add')}
    </div>
    ${ses.top.length ? `<div class="co-cta">${ses.misses > 10 ? (() => { const pos = ((store.drillPos || {})[ses.id] || 0) % ses.misses;
        return `<button class="btn primary" data-codrillall="1">${pos ? `Continue: mistakes ${pos + 1}–${Math.min(pos + 10, ses.misses)} of ${ses.misses}` : `Drill all ${ses.misses} mistakes →`}</button>
        <button class="btn ghost" data-codrill="1">Top 10 only</button><span class="hint">Ten at a time, costliest first. Your place is saved, so you can stop and carry on later.</span>`; })()
      : `<button class="btn primary" data-codrill="1">Drill these ${Math.min(10, ses.top.length)} hands now →</button><span class="hint">Replays your costliest spots until you get them right.</span>`}</div>` : ''}</section>`;
  if (ses.top.length) h += `<section class="panel"><p class="kicker">Fix these first</p><p class="hint">Your costliest decisions, biggest first. Exact chipEV for all-ins and short-stack jams; ≈ marks an estimate.</p><div class="hh-list">${ses.top.map(costRow).join('')}</div></section>`;
  if (ses.freq && ses.freq.length) h += freqPanel(ses.freq);
  if (catList.length) h += `<section class="panel"><p class="kicker">Leaks by spot</p><div class="res-wrap"><table class="res-table"><thead><tr><th>Spot</th><th>Hands</th><th>Missed</th><th>Avg</th><th>Lost</th><th></th></tr></thead><tbody>${catList.map(c => {
      const lv = LEVEL_OF(c.avg, Math.max(c.n, 8));
      return `<tr><td>${esc(c.label)}</td><td>${c.n}</td><td>${c.bad}</td><td><b style="color:${lv.col}">${c.avg}</b></td><td>${c.bb > 0 ? fmtBB({bb:c.bb, exact:false}) : '–'}</td><td>${CATS[c.k] ? `<button class="btn ghost" data-hhcat="${c.k}" style="padding:6px 10px">Drill</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div></section>`;
  if (ses.tourneys.length > 1 || (ses.tourneys[0] && ses.tourneys[0].tid)) h += `<section class="panel"><p class="kicker">Tournaments</p><div class="res-wrap"><table class="res-table"><thead><tr><th>Tournament</th><th>Hands</th><th>Graded</th><th>Matched</th><th>Lost</th></tr></thead><tbody>${ses.tourneys.map(t =>
      `<tr><td>${esc(t.name)}</td><td>${t.hands}</td><td>${t.graded}</td><td>${t.acc == null ? '–' : t.acc + '%'}</td><td>${t.bb > 0 ? fmtBB({bb:t.bb, exact:false}) : '–'}</td></tr>`).join('')}</tbody></table></div></section>`;
  if (rows){
    const pat = {};
    for (const r of rows){ if (!(r.cost.bb > 0)) continue;
      const k = `${r.label}|${r.played}|${r.topLabel}`; const p = pat[k] || (pat[k] = {label:r.label, played:r.played, top:r.topLabel, n:0, bb:0, hands:new Set()}); p.n++; p.bb += r.cost.bb; p.hands.add(r.hand); }
    const pats = Object.values(pat).filter(p => p.n > 1).sort((a, b) => b.n - a.n || b.bb - a.bb).slice(0, 6);
    if (pats.length) h += `<section class="panel"><p class="kicker">Repeated patterns</p><div class="r-line" style="margin-top:8px">${pats.map(p =>
      `<div><b style="min-width:0">${p.n}×</b> ${esc(p.label)}: you <b>${esc(p.played)}</b>, chart <b>${esc(p.top)}</b> <span class="hint">(${[...p.hands].slice(0, 6).join(', ')}${p.hands.size > 6 ? '…' : ''})</span></div>`).join('')}</div></section>`;
  }
  return h;
}
function renderSessionHistory(){
  const ss = store.sessions || [];
  if (!ss.length) return '';
  const last = ss.slice(0, 20).reverse();
  let h = `<section class="panel chart"><p class="kicker">Your sessions</p><p class="hint">Share of graded decisions that matched the charts, per session. Hover a bar for details.</p>
    ${last.length > 1 ? barChart(last.map(s => ({x:sesDate(s), v:s.acc, tip:`${sesLong(s)}: ${s.acc}% matched · ${s.graded} graded · ${fmtBB({bb:s.bb, exact:false})}`})), {max:100, suffix:'%', label:'Chart accuracy per session'}) : ''}
    <div class="res-wrap"><table class="res-table"><thead><tr><th>Date</th><th>Tournaments</th><th>Hands</th><th>Matched</th><th>Lost</th><th></th></tr></thead><tbody>${ss.map((s, i) =>
      `<tr><td>${esc(sesLong(s))}</td><td>${s.tourneys.length}</td><td>${s.hands}</td><td>${s.graded ? s.acc + '%' : '–'}</td><td>${s.bb > 0 ? fmtBB({bb:s.bb, exact:false}) : '–'}</td><td><button class="btn ghost" data-coses="${i}" style="padding:6px 10px">View</button></td></tr>`).join('')}</tbody></table></div></section>`;
  return h;
}

/* ---- linked folder (File System Access API, Chrome/Edge desktop) ---- */
const COACH = {dir:null, perm:null, scanning:false, msg:''};
const fsOK = () => typeof window.showDirectoryPicker === 'function';
function idb(){
  return new Promise((ok, no) => { const q = indexedDB.open('mtt-coach', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
}
async function kvGet(k){ const db = await idb(); return new Promise(ok => { const r = db.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => ok(r.result); r.onerror = () => ok(undefined); }); }
async function kvSet(k, v){ const db = await idb(); return new Promise(ok => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => ok(); t.onerror = () => ok(); }); }
async function kvDel(k){ const db = await idb(); return new Promise(ok => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = () => ok(); t.onerror = () => ok(); }); }
async function loadFolder(){
  if (!fsOK()) return;
  try { COACH.dir = await kvGet('dir') || null; COACH.perm = COACH.dir ? await COACH.dir.queryPermission({mode:'read'}) : null; } catch (e){ COACH.dir = null; }
}
async function linkFolder(){
  try {
    const dir = await window.showDirectoryPicker({id:'pokercraft', mode:'read'});
    COACH.dir = dir; COACH.perm = 'granted';
    await kvSet('dir', dir); await kvSet('seen', {}); await kvSet('since', Date.now() - 7 * 864e5);
    renderHH(); scanFolder(true);
  } catch (e){ if (e && e.name !== 'AbortError') toast("Couldn't link that folder"); }
}
async function unlinkFolder(){ COACH.dir = null; COACH.perm = null; await kvDel('dir'); await kvDel('seen'); renderHH(); }
async function scanFolder(user){
  if (!COACH.dir || COACH.scanning || HH.busy) return;
  try {
    let p = await COACH.dir.queryPermission({mode:'read'});
    if (p !== 'granted' && user) p = await COACH.dir.requestPermission({mode:'read'});
    COACH.perm = p; if (p !== 'granted'){ renderHH(); return; }
    COACH.scanning = true;
    const seen = await kvGet('seen') || {}, since = await kvGet('since') || 0;
    const fresh = [];
    for await (const [name, hd] of COACH.dir.entries()){
      if (hd.kind !== 'file' || !/\.(txt|zip)$/i.test(name)) continue;
      const f = await hd.getFile();
      if (f.lastModified < since || seen[name] === f.lastModified || f.size > 60e6) continue;
      fresh.push(f);
    }
    const hands = [];
    for (const f of fresh){
      seen[f.name] = f.lastModified;
      const head = /\.zip$/i.test(f.name) ? null : await f.slice(0, 400).text();
      if (head && !/(Poker Hand #|PokerStars (Hand|Game) #)/.test(head)) continue;
      hands.push(f);
    }
    await kvSet('seen', seen);
    COACH.scanning = false;
    COACH.msg = `Checked ${new Date().toLocaleTimeString('en-GB', {hour:'2-digit', minute:'2-digit'})}: ${hands.length ? `${hands.length} new file${hands.length === 1 ? '' : 's'}` : 'no new hand histories'}.`;
    if (hands.length){ HH.files = hands; toast(`Found ${hands.length} new hand history file${hands.length === 1 ? '' : 's'}`); await analyzeHH(hands); }
    else renderHH();
  } catch (e){ COACH.scanning = false; COACH.msg = "Couldn't read the linked folder. Link it again."; renderHH(); }
}
function folderBox(){
  if (!fsOK()) return `<p class="hint co-fold">Tip: on a computer, Chrome or Edge can link your PokerCraft download folder so new hands are picked up automatically.</p>`;
  if (!COACH.dir) return `<div class="co-fold"><button class="btn ghost" id="coLink">📁 Link PokerCraft folder</button><span class="hint">Pick the folder you save PokerCraft downloads to. New hand histories are checked each time you open this page.</span></div>`;
  const need = COACH.perm !== 'granted';
  return `<div class="co-fold"><span class="co-dir">📁 <b>${esc(COACH.dir.name)}</b> linked</span>
    <button class="btn ${need ? 'primary' : 'ghost'}" id="coScan">${need ? 'Allow access and check' : 'Check for new hands'}</button>
    <button class="linkbtn" id="coUnlink">Unlink</button>${COACH.msg ? `<span class="hint">${esc(COACH.msg)}</span>` : ''}</div>`;
}

/* ---- packs built from your sessions ---- */
function sessionQuiz(n){
  const s = (store.sessions || [])[0]; if (!s) return [];
  return s.top.slice(0, n).map(t => ({params:{...t.p}, answer:null, score:null, verdict:null}));
}
function warmupQuiz(){
  progressStore();
  const out = [], keys = new Set();
  const add = p => { const k = handKey(p); if (keys.has(k)) return; keys.add(k); out.push({params:{...p}, answer:null, score:null, verdict:null}); };
  const leaks = (store.leaks || []).slice().sort((a, b) => a.due - b.due);
  leaks.filter(l => l.due <= Date.now()).slice(0, 5).forEach(l => add(l.p));
  sessionQuiz(5).forEach(q => add(q.params));
  if (out.length < 5) leaks.slice(0, 5).forEach(l => add(l.p));
  const weak = weakest(3), tids = weak.length ? weak.flatMap(w => w.tids) : ['pf_rfi', 'call_jam', 'bb_def', 'vs_3bet', 'rfi_mid'];
  // the biggest postflop frequency gap from last session gets a few spots of its own
  const s0 = (store.sessions || [])[0], gap = s0 && (s0.freq || []).filter(x => Math.abs(x.you - x.chart) >= 8).sort((a, b) => Math.abs(b.you - b.chart) - Math.abs(a.you - a.chart))[0];
  if (gap){ const t = {cbet:'p_cbet', xr:'p_xr', fvc:'p_vcbet', rip:'p_vcbet', barrel:'p_barrel', rfold:'p_rcall'}[gap.k]; for (let i = 0; i < 3 && out.length < 12; i++){ try { const sp = makeSpot(t); const k = handKey(sp.params); if (!keys.has(k)){ keys.add(k); out.push(sp); } } catch (e) {} } }
  let g = 0; while (out.length < 12 && g++ < 200){ const s = makeSpot(tids[Math.floor(Math.random() * tids.length)]); const k = handKey(s.params); if (!keys.has(k)){ keys.add(k); out.push(s); } }
  return shuffle(out);
}
