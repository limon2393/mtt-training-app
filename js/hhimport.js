/* ================= HAND HISTORY IMPORT =================
   Reads GGPoker (PokerCraft) and PokerStars tournament hand histories, .txt or .zip,
   entirely in the browser. Grades every preflop decision the charts cover:
   your first action, and your answer to a 3-bet or re-jam after you open. */
const HH = {busy:false, res:null, err:null, prog:'', names:[], stage:(store.hhStage || 'mid')};
const hnum = s => +String(s).replace(/[,\s$€£]/g, '');

/* ---- zip (stored or deflate) via the browser's own DecompressionStream ---- */
async function readZip(buf){
  const dv = new DataView(buf), u8 = new Uint8Array(buf);
  let eocd = -1; for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50){ eocd = i; break; }
  if (eocd < 0) throw new Error('This zip file could not be read.');
  const count = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
  const out = []; const dec = new TextDecoder('utf-8');
  for (let k = 0; k < count; k++){
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), loc = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
    p += 46 + nlen + xlen + clen;
    if (!/\.txt$/i.test(name)) continue;
    const ds = loc + 30 + dv.getUint16(loc + 26, true) + dv.getUint16(loc + 28, true);
    const data = u8.subarray(ds, ds + csize);
    let bytes;
    if (method === 0) bytes = data;
    else if (method === 8){
      if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot unzip files. Unzip it first and choose the .txt files.');
      bytes = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    } else continue;
    out.push({name, text:dec.decode(bytes)});
  }
  return out;
}
async function readHHFiles(files){
  const out = [];
  for (const f of files){
    if (/\.zip$/i.test(f.name)) out.push(...await readZip(await f.arrayBuffer()));
    else out.push({name:f.name, text:await f.text()});
  }
  return out;
}

/* ---- parsing ---- */
function seatLabels(n){
  if (n <= 2) return ['SB','BB'];
  const nb = n - 2, tail = ['UTG','UTG1','UTG2','HJ','CO','BU'];
  const lab = tail.slice(Math.max(0, 6 - nb));
  while (lab.length < nb) lab.unshift('UTG');
  return ['SB','BB', ...lab];
}
function splitHH(text){ return text.replace(/^﻿/, '').split(/(?=^(?:Poker Hand #|PokerStars Hand #|PokerStars Game #))/m).filter(t => t.trim()); }
function parseHH(txt){
  const lines = txt.split(/\r?\n/);
  const head = lines[0] || '';
  if (!/tournament/i.test(head)) return {skip:'cash'};
  const holeIdx = lines.findIndex(l => /^\*\*\* HOLE CARDS/.test(l)); if (holeIdx < 0) return {skip:'format'};
  const id = (head.match(/#\s*([A-Z]*\d+)/) || [])[1] || '';
  const tid = (head.match(/Tournament #(\d+)/i) || [])[1] || '';
  const tname = ((head.match(/Tournament #\d+,\s*(.+?)\s+(?:Hold'?em|Omaha)/i) || [])[1] || '').trim();
  const dt = head.match(/(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  const ts = dt ? new Date(+dt[1], +dt[2] - 1, +dt[3], +dt[4], +dt[5], +(dt[6] || 0)).getTime() : 0;
  let sbAmt = 0, bb = 0;
  const lv = head.match(/\(([\d,.]+)\/([\d,.]+)(?:\(([\d,.]+)\))?\)/); if (lv){ sbAmt = hnum(lv[1]); bb = hnum(lv[2]); }
  const btn = +((txt.match(/Seat #(\d+) is the button/) || [])[1] || 0);
  const seats = [], posts = {};
  for (let i = 1; i < holeIdx; i++){
    const m = lines[i].match(/^Seat (\d+): (.+?) \(([\d,.]+) in chips/); if (m) seats.push({seat:+m[1], name:m[2], chips:hnum(m[3])});
    const q = lines[i].match(/^(.+?): posts (?:the )?(small blind|big blind|ante)\s+([\d,.]+)/);
    if (q){ (posts[q[1]] = posts[q[1]] || {})[q[2]] = hnum(q[3]); if (q[2] === 'big blind' && !bb) bb = hnum(q[3]); }
  }
  const dm = txt.match(/^Dealt to (.+?) \[([2-9TJQKA][shdc]) ([2-9TJQKA][shdc])\]/m);
  if (!dm) return {skip:'nohero'};
  if (!bb || seats.length < 2) return {skip:'format'};
  const hero = dm[1];
  seats.sort((a, b) => a.seat - b.seat);
  const sbName = Object.keys(posts).find(n => posts[n]['small blind']);
  const bbName = Object.keys(posts).find(n => posts[n]['big blind']);
  let start;
  if (seats.length === 2) start = Math.max(0, seats.findIndex(s => s.seat === btn));
  else if (sbName) start = seats.findIndex(s => s.name === sbName);
  else { const bi = seats.findIndex(s => s.seat === btn); start = ((bi < 0 ? seats.length - 1 : bi) + 1) % seats.length; }
  if (start < 0) return {skip:'format'};
  const order = seats.slice(start).concat(seats.slice(0, start));
  const labels = seatLabels(order.length);
  const posOf = {}; order.forEach((s, i) => { posOf[s.name] = labels[i]; });
  if (!sbName && bbName) posOf[bbName] = 'BB';
  const chips = {}; seats.forEach(s => { chips[s.name] = s.chips; });
  const put = {}; for (const n in posts) put[n] = (posts[n]['small blind'] || 0) + (posts[n]['big blind'] || 0);
  const acts = [];
  for (let i = holeIdx + 1; i < lines.length; i++){
    const l = lines[i]; if (/^\*\*\* /.test(l)) break;
    const m = l.match(/^(.+?): (folds|checks|calls|bets|raises)(?: ([\d,.]+))?(?: to ([\d,.]+))?(.*all-in)?/);
    if (!m || !(m[1] in posOf)) continue;
    const [, name, verb, a1, a2, ai] = m;
    let to = put[name] || 0;
    if (verb === 'calls'){ to += hnum(a1); }
    else if (verb === 'raises'){ to = hnum(a2 || a1); }
    else if (verb === 'bets'){ to += hnum(a1); }
    put[name] = to;
    let act = {folds:'fold', checks:'check', calls:'call', bets:'raise', raises:'raise'}[verb];
    if (ai && act === 'raise') act = 'allin';
    acts.push({pos:posOf[name], name, act, toBB:to / bb, hero:name === hero, allin:!!ai});
  }
  return {id, tid, tname, ts, hero, bb, chips, posOf, acts, cards:[dm[2], dm[3]], lines, holeIdx, posts};
}
function hhToR(h){
  const S0 = h.chips[h.hero] / h.bb;
  const hi = h.acts.findIndex(a => a.hero);
  const prior = h.acts.slice(0, Math.max(0, hi));
  const ag = prior.find(a => a.act === 'raise' || a.act === 'allin');
  let eff;
  if (ag) eff = Math.min(S0, h.chips[ag.name] / h.bb);
  else eff = Math.min(S0, Math.max(...Object.keys(h.chips).filter(n => n !== h.hero).map(n => h.chips[n] / h.bb)));
  // everyone else's real stacks, seats behind you first (the ICM layer seats them in that order)
  const hp = h.posOf[h.hero], k = POS.indexOf(hp), order = k < 0 ? [] : POS.slice(k + 1).concat(POS.slice(0, k));
  const nameAt = {}; for (const n in h.posOf) nameAt[h.posOf[n]] = n;
  const others = order.map(p => nameAt[p]).filter(n => n && n !== h.hero && (!ag || n !== ag.name)).map(n => r1(h.chips[n] / h.bb));
  return {heroPos:hp, heroCards:h.cards, heroStackBB:r1(S0), effStackBB:r1(eff), others, streets:[{street:'preflop', actions:h.acts}]};
}
// second decision: you opened first in, one player 3-bet or jammed, everyone else folded
function secondDecision(h, cc, stage){
  if (!cc || cc.sp.scen !== 'rfi' || cc.playedKey !== 'raise') return null;
  const a = h.acts; const i1 = a.findIndex(x => x.hero); if (i1 < 0) return null;
  const i2 = a.findIndex((x, k) => k > i1 && x.hero); if (i2 < 0) return null;
  const mid = a.slice(i1 + 1, i2).filter(x => x.act !== 'fold');
  if (mid.length !== 1 || !(mid[0].act === 'raise' || mid[0].act === 'allin')) return null;
  const V = mid[0], H = h.posOf[h.hero];
  if (!POS.includes(V.pos) || V.pos === H) return null;
  const S0 = h.chips[h.hero] / h.bb, VS = h.chips[V.name] / h.bb;
  const open = a[i1].toBB, vTo = V.toBB, eff = Math.min(S0, VS);
  const jam = V.allin || vTo >= 0.85 * eff;
  const sp = jam ? {stage, scen:'ojam', hero:H, vill:V.pos, stack:r1(S0), avg:r1(S0), open:r1(open), jam:r1(Math.min(vTo, VS))}
                 : {stage, scen:'3b', hero:H, vill:V.pos, stack:r1(S0), avg:r1(S0), vstack:r1(VS), open:r1(open), threeb:r1(vTo)};
  let b; try { b = built({tid:'hh', ...sp}); } catch (e){ return null; }
  const keys = b.actions.map(x => x.k);
  const ha = a[i2];
  let key = ha.act === 'fold' ? 'fold' : ha.act === 'call' ? 'call' : ha.act === 'check' ? null : (ha.allin || ha.toBB >= 0.85 * eff) ? 'jam' : '4b';
  if (!key) return null;
  if (jam && key !== 'fold') key = 'call';
  if (key === 'jam' && !keys.includes('jam')) key = keys.includes('4b') ? '4b' : 'call';
  if (key === '4b' && !keys.includes('4b')) key = keys.includes('jam') ? 'jam' : 'call';
  const hp = parseHand(h.cards.join('')); if (!hp) return null;
  const e = b.strat[hp.hand]; const f = e && e.f ? e.f : {fold:1};
  const g = grade(f, key);
  const lbl = k => (b.actions.find(x => x.k === k) || {}).label || (ACT[k] || {label:k}).label;
  const lblS = k => { const x = b.actions.find(y => y.k === k) || {}; return lbl(k) + (x.size && k !== 'fold' && k !== 'check' ? ' ' + String(x.size).replace(/^to /, '') : ''); };
  const best = Object.keys(f).filter(k => f[k] > 0).sort((x, y) => f[y] - f[x]);
  return {sp, hand:hp.hand, suits:hp.suits, label:jam ? `${H} open vs ${V.pos} re-jam` : `${H} open vs ${V.pos} 3-bet`, played:lbl(key), playedKey:key,
    best:best.map(k => `${lblS(k)} ${Math.round(f[k] * 100)}%`).join(' / '), topLabel:lblS(best[0]), verdict:g.verdict, score:g.score, lesson:b.lesson, cat:catOf(sp, b)};
}

// every graded row for one parsed hand (report + hand view use the same rows)
function gradeOne(h){
  const rows = [], postKeys = [];
  const R = hhToR(h), base = {id:h.id, cards:h.cards, tid:h.tid, eff:R.effStackBB};
  let cc = null; try { cc = chartCheck(R, HH.stage); } catch (e){ cc = null; }
  if (cc) rows.push({...cc, ...base});
  let c2 = null; try { c2 = secondDecision(h, cc, HH.stage); } catch (e){ c2 = null; }
  if (c2) rows.push({...c2, ...base});
  let nodes = []; try { nodes = postNodes(h, HH.stage); } catch (e){ nodes = []; }
  for (const n of nodes){
    let r = null; try { r = gradePost(n); } catch (e){ r = null; }
    if (r) rows.push({...r, ...base});
    postKeys.push(JSON.stringify({...n.p, hand:undefined, suits:undefined}));
  }
  for (const r of rows) r.cost = r.post ? costPost(r) : costOf(r);
  return {rows, postKeys};
}
function parseHandTexts(texts){
  const out = [], ids = new Set();
  for (const t of texts){ const h = parseHH(t); if (h.skip || (h.id && ids.has(h.id))) continue; ids.add(h.id); out.push(h); }
  return out;
}
// past sessions: hands are kept on this device (IndexedDB), rows are re-graded when opened
async function loadSessionHands(ses){
  try {
    const txt = await kvGet('hands:' + ses.id);
    if (!txt){ HH.viewHands = []; HH.viewRows = []; return; }
    const hs = parseHandTexts(splitHH(txt)); const rows = [];
    for (const h of hs) rows.push(...gradeOne(h).rows);
    HH.viewHands = hs; HH.viewRows = rows;
  } catch (e){ HH.viewHands = []; HH.viewRows = []; }
}
async function analyzeHH(files){
  HH.busy = true; HH.err = null; HH.res = null; HH.view = null; HH.prog = 'Reading files…'; renderHH();
  try {
    const docs = await readHHFiles(files);
    const hands = docs.map(d => d.text).flatMap(splitHH);
    let parsed = 0, skipped = 0; const rows = [], meta = [], ids = new Set(), postKeys = new Set(), list = [], texts = [];
    HV.sel = null; HV.cache.clear(); HV.page = 1; HV.tour = '';
    for (let i = 0; i < hands.length; i++){
      if (i % 200 === 0){ HH.prog = `Checking hand ${i + 1} of ${hands.length}…`; renderHHProg(); await new Promise(r => setTimeout(r, 0)); }
      const h = parseHH(hands[i]);
      if (h.skip){ skipped++; continue; }
      if (h.id && ids.has(h.id)) continue;   // same hand in two files
      ids.add(h.id); parsed++;
      meta.push({id:h.id, tid:h.tid, tname:h.tname, ts:h.ts});
      list.push(h); texts.push(hands[i]);
      const g = gradeOne(h); rows.push(...g.rows); g.postKeys.forEach(k => postKeys.add(k));
    }
    for (const k of postKeys) buildCache.delete(k);   // one-off boards: don't keep them in memory
    if (!hands.length) throw new Error('No hands found. Use the .txt hand histories (or the .zip) from PokerCraft → Tournaments → Download hand history.');
    if (!parsed) throw new Error('No tournament hands with your cards were found in these files (cash games are skipped).');
    const ses = buildSession({rows, meta, parsed});
    HH.res = {files:docs.length, hands:hands.length, parsed, skipped, rows, ses, list};
    kvSet('hands:' + ses.id, texts.join('\n\n\n')).catch(() => {});
    // every miss goes into the spaced-repetition leak queue
    progressStore();
    const tn = {}; for (const m of meta) tn[m.id] = m.tname;
    for (const r of rows) if (r.cost.bb > 0){ const real = {played:r.played, best:r.topLabel, tname:tn[r.id] || '', id:r.id};
      addLeak(r.post ? {...r.sp, hand:r.hand, suits:r.suits, real} : {tid:'hh', ...r.sp, hand:r.hand, suits:r.suits, real}, r.cat); }
    saveSession(ses);
    if (typeof updateNavBadge === 'function') updateNavBadge();
  } catch (e){ HH.err = e.message || String(e); }
  HH.busy = false; renderHH();
}

/* ---- report ---- */
const R0 = () => HH.res;
// every graded mistake of a session (from the open analysis or a re-opened past session), costliest first
function sessionMistakes(sesId){
  let rows = null, hands = null;
  if (HH.res && HH.res.ses && HH.res.ses.id === sesId){ rows = HH.res.rows; hands = HH.res.list; }
  else if (HH.view != null && store.sessions[HH.view] && store.sessions[HH.view].id === sesId){ rows = HH.viewRows; hands = HH.viewHands; }
  if (!rows) return null;
  const tn = {}; for (const h of hands || []) tn[h.id] = h.tname || '';
  return rows.filter(r => r.cost && r.cost.bb > 0).sort((a, b) => b.cost.bb - a.cost.bb).map(r => {
    const real = {played:r.played, best:r.topLabel, tname:tn[r.id] || '', id:r.id};
    return r.post ? {...r.sp, hand:r.hand, suits:r.suits, real} : {tid:'hh', ...r.sp, hand:r.hand, suits:r.suits, real};
  });
}
function renderHHProg(){ const el = $('hhProg'); if (el) el.textContent = HH.prog; }
function renderHH(){
  const box = $('hhOut'); if (!box) return;
  $('hhStage').innerHTML = Object.entries(STAGES).map(([k, v]) => `<button data-hs="${k}" aria-pressed="${HH.stage === k}">${v.label}</button>`).join('');
  $('hhGo').disabled = HH.busy || !HH.files || !HH.files.length;
  $('hhNames').textContent = HH.files && HH.files.length ? HH.files.map(f => f.name).join(', ') : '';
  const fb = $('hhFolder'); if (fb) fb.innerHTML = folderBox();
  if (HH.busy){ box.innerHTML = `<section class="panel"><div class="r-load"><i class="spin"></i><span id="hhProg">${esc(HH.prog)}</span></div></section>`; return; }
  let h = '';
  const viewing = HH.view != null && store.sessions && store.sessions[HH.view];
  const hands = viewing ? HH.viewHands : R0() && R0().list, rows = viewing ? HH.viewRows : R0() && R0().rows;
  if (HV.sel && hands){
    const hh = hands.find(x => x.id === HV.sel);
    if (hh){ box.innerHTML = handViewHtml(hh, HH.stage, rows || []); return; }
    HV.sel = null;
  }
  if (HH.err) h += `<section class="panel"><h2>Couldn't read these files</h2><p class="warn" style="margin-top:8px">${esc(HH.err)}</p></section>`;
  const R = HH.res;
  if (HH.view != null && store.sessions && store.sessions[HH.view]){
    h += `<div class="co-back"><button class="linkbtn" id="coBack">← All sessions</button></div>` + renderSessionReport(store.sessions[HH.view], null);
    h += hands ? (hands.length ? handListHtml(hands, rows || []) : `<section class="panel"><p class="hint">The individual hands of this session are not stored on this device (sessions analysed before Dec 2026, or on another device). Import the files again to replay every hand.</p></section>`)
      : `<section class="panel"><div class="r-load"><i class="spin"></i><span>Loading your hands…</span></div></section>`;
  } else if (R){
    h += renderSessionReport(R.ses, R.rows);
    if (R.list) h += handListHtml(R.list, R.rows);
    if (R.skipped) h += `<p class="hint" style="padding:0 4px">${R.skipped} hand${R.skipped === 1 ? '' : 's'} skipped (cash games or unreadable).</p>`;
  } else if (!(store.sessions || []).length && !HH.err){
    h += `<section class="panel"><h2>Your post-session coach</h2><div class="why" style="margin-top:10px">
      <p>1. After you play, open <b>PokerCraft → Tournament results</b> in GGPoker, select the tournaments and download the hand histories (.zip). PokerStars .txt files work too.</p>
      <p>2. Drop them here (or link the folder they download to) and tap <b>Analyze</b>.</p>
      <p>3. Preflop and postflop decisions (c-bets, check-raises, turn barrels, river calls) are graded. You get the ones that cost you the most, in big blinds, and every miss joins your leak queue. Next time, start with the <b>warm-up</b> on Home.</p>
      <p class="muted">Everything runs in your browser. Your files are never uploaded.</p></div></section>`;
  }
  if (!R || HH.view == null) h += renderSessionHistory();
  box.innerHTML = h;
}
function initHH(){
  const file = $('hhFile'), drop = $('hhDrop');
  const setFiles = fs => { HH.files = [...fs].filter(f => /\.(txt|zip)$/i.test(f.name)); if (!HH.files.length) toast('Choose .txt or .zip hand histories'); renderHH(); };
  drop.addEventListener('click', () => file.click());
  drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); file.click(); } });
  file.addEventListener('change', () => { setFiles(file.files); file.value = ''; });
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); setFiles(e.dataTransfer.files); });
  $('hhStage').addEventListener('click', e => { const b = e.target.closest('[data-hs]'); if (!b) return; HH.stage = b.dataset.hs; store.hhStage = HH.stage; save(); renderHH(); });
  $('hhGo').onclick = () => analyzeHH(HH.files);
  $('hhOut').addEventListener('change', e => { if (e.target.id === 'hvTour'){ HV.tour = e.target.value; HV.page = 1; renderHH(); } });
  $('hhOut').addEventListener('click', e => {
    const o = e.target.closest('[data-coopen]'); if (o){ const ses = HH.view != null ? store.sessions[HH.view] : HH.res.ses; const t = ses.top[+o.dataset.coopen]; if (t.post) startQuizPack('session', 'Replay a hand', `${t.label} from ${sesLong(ses)}.`, [{params:{...t.p}, answer:null, score:null, verdict:null}]); else openInSpotReview({sp:t.p, hand:t.hand, suits:t.p.suits}); return; }
    const v = e.target.closest('[data-coses]'); if (v){ HH.view = +v.dataset.coses; HH.viewHands = null; HV.sel = null; HV.page = 1; HV.tour = ''; HV.cache.clear(); renderHH(); $('hhOut').scrollIntoView({behavior:'smooth', block:'start'}); loadSessionHands(store.sessions[HH.view]).then(renderHH); return; }
    if (e.target.closest('#coBack')){ HH.view = null; HV.sel = null; renderHH(); return; }
    const hv = e.target.closest('[data-hv]'); if (hv){ HV.sel = hv.dataset.hv; HV.scroll = window.scrollY; renderHH(); $('hhOut').scrollIntoView({block:'start'}); return; }
    if (e.target.closest('#hvBack')){ HV.sel = null; renderHH(); const l = $('hvList'); if (l) l.scrollIntoView({block:'start'}); return; }
    const hf = e.target.closest('[data-hvf]'); if (hf){ HV.filter = hf.dataset.hvf; HV.page = 1; renderHH(); const l = $('hvList'); if (l) l.scrollIntoView({block:'start'}); return; }
    if (e.target.closest('#hvMore')){ HV.page++; renderHH(); return; }
    const hd = e.target.closest('[data-hvdrill]'); if (hd){
      const viewing = HH.view != null; const hands = viewing ? HH.viewHands : HH.res.list, rows = viewing ? HH.viewRows : HH.res.rows;
      const hh = hands.find(x => x.id === HV.sel); const d = reviewHand(hh, HH.stage, rows).decs[+hd.dataset.hvdrill];
      if (d && d.drill) startQuizPack('session', 'Replay a hand', `${d.label}, from ${hh.tname || 'your hand history'}.`, [{params:{...d.drill, real:{played:d.played, best:d.opts && d.opts[0] ? d.opts[0].label : '', tname:hh.tname || '', id:hh.id}}, answer:null, score:null, verdict:null}]);
      return; }
    if (e.target.closest('[data-codrillall]')){
      const ses = HH.view != null ? store.sessions[HH.view] : HH.res.ses;
      if (HH.view != null && !Array.isArray(HH.viewRows)){ toast('Still loading this session\'s hands…'); return; }
      startPack('mist:' + ses.id); return; }
    const d = e.target.closest('[data-codrill]'); if (d){ const ses = HH.view != null ? store.sessions[HH.view] : HH.res.ses; startQuizPack('session', 'Your costliest hands', `The ${Math.min(10, ses.top.length)} decisions that cost you the most on ${sesLong(ses)}.`, ses.top.slice(0, 10).map(t => ({params:{...t.p}, answer:null, score:null, verdict:null}))); return; }
    const fq = e.target.closest('[data-fqdrill]'); if (fq){ setMode('trainer'); startPack(fq.dataset.fqdrill); return; }
    const c = e.target.closest('[data-hhcat]'); if (c){ setMode('trainer'); startPack('cat:' + c.dataset.hhcat); return; }
  });
  $('hhFolder').addEventListener('click', e => {
    if (e.target.closest('#coLink')) linkFolder();
    else if (e.target.closest('#coScan')) scanFolder(true);
    else if (e.target.closest('#coUnlink')) unlinkFolder();
  });
  renderHH();
  loadFolder().then(() => { renderHH(); if (COACH.perm === 'granted' && store.mode === 'review') scanFolder(false); });
}
