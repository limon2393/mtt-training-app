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
  return {id, hero, bb, chips, posOf, acts, cards:[dm[2], dm[3]]};
}
function hhToR(h){
  const S0 = h.chips[h.hero] / h.bb;
  const hi = h.acts.findIndex(a => a.hero);
  const prior = h.acts.slice(0, Math.max(0, hi));
  const ag = prior.find(a => a.act === 'raise' || a.act === 'allin');
  let eff;
  if (ag) eff = Math.min(S0, h.chips[ag.name] / h.bb);
  else eff = Math.min(S0, Math.max(...Object.keys(h.chips).filter(n => n !== h.hero).map(n => h.chips[n] / h.bb)));
  return {heroPos:h.posOf[h.hero], heroCards:h.cards, heroStackBB:r1(S0), effStackBB:r1(eff), streets:[{street:'preflop', actions:h.acts}]};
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
  const best = Object.keys(f).filter(k => f[k] > 0).sort((x, y) => f[y] - f[x]);
  return {sp, hand:hp.hand, suits:hp.suits, label:jam ? `${H} open vs ${V.pos} re-jam` : `${H} open vs ${V.pos} 3-bet`, played:lbl(key), playedKey:key,
    best:best.map(k => `${lbl(k)} ${Math.round(f[k] * 100)}%`).join(' / '), topLabel:lbl(best[0]), verdict:g.verdict, score:g.score, lesson:b.lesson, cat:catOf(sp, b)};
}

async function analyzeHH(files){
  HH.busy = true; HH.err = null; HH.res = null; HH.prog = 'Reading files…'; renderHH();
  try {
    const docs = await readHHFiles(files);
    const texts = docs.map(d => d.text);
    let parsed = 0, skipped = 0; const rows = [];
    const hands = texts.flatMap(splitHH);
    for (let i = 0; i < hands.length; i++){
      if (i % 200 === 0){ HH.prog = `Checking hand ${i + 1} of ${hands.length}…`; renderHHProg(); await new Promise(r => setTimeout(r, 0)); }
      const h = parseHH(hands[i]);
      if (h.skip){ skipped++; continue; }
      parsed++;
      let cc = null; try { cc = chartCheck(hhToR(h), HH.stage); } catch (e){ cc = null; }
      if (cc) rows.push({...cc, id:h.id, cards:h.cards});
      let c2 = null; try { c2 = secondDecision(h, cc, HH.stage); } catch (e){ c2 = null; }
      if (c2) rows.push({...c2, id:h.id, cards:h.cards});
    }
    if (!hands.length) throw new Error('No hands found. Use the .txt hand histories (or the .zip) from PokerCraft → Tournaments → Download hand history.');
    HH.res = {files:docs.length, hands:hands.length, parsed, skipped, rows};
    const ok = rows.filter(r => r.verdict === 'best' || r.verdict === 'good').length;
    store.hhLast = {date:todayKey(), hands:parsed, graded:rows.length, acc:rows.length ? Math.round(ok / rows.length * 100) : 0};
    save();
  } catch (e){ HH.err = e.message || String(e); }
  HH.busy = false; renderHH();
}

/* ---- report ---- */
function hhReport(rows){
  const by = {};
  for (const r of rows){
    const k = r.cat || 'other';
    const c = by[k] || (by[k] = {n:0, bad:0, sum:0});
    c.n++; c.sum += r.score; if (r.verdict === 'mistake' || r.verdict === 'inaccuracy') c.bad++;
  }
  const cats = Object.entries(by).map(([k, c]) => ({k, label:(CATS[k] || {label:'Other'}).label, n:c.n, bad:c.bad, avg:Math.round(c.sum / c.n)})).sort((a, b) => a.avg - b.avg);
  const pat = {};
  for (const r of rows){ if (r.verdict !== 'mistake' && r.verdict !== 'inaccuracy') continue;
    const k = `${r.label}|${r.played}|${r.topLabel}`; const p = pat[k] || (pat[k] = {label:r.label, played:r.played, top:r.topLabel, n:0, hands:new Set()}); p.n++; p.hands.add(r.hand); }
  const pats = Object.values(pat).sort((a, b) => b.n - a.n).slice(0, 8);
  return {cats, pats};
}
function renderHHProg(){ const el = $('hhProg'); if (el) el.textContent = HH.prog; }
function renderHH(){
  const box = $('hhOut'); if (!box) return;
  $('hhStage').innerHTML = Object.entries(STAGES).map(([k, v]) => `<button data-hs="${k}" aria-pressed="${HH.stage === k}">${v.label}</button>`).join('');
  $('hhGo').disabled = HH.busy || !HH.files || !HH.files.length;
  $('hhNames').textContent = HH.files && HH.files.length ? HH.files.map(f => f.name).join(', ') : '';
  if (HH.busy){ box.innerHTML = `<section class="panel"><div class="r-load"><i class="spin"></i><span id="hhProg">${esc(HH.prog)}</span></div></section>`; return; }
  if (HH.err){ box.innerHTML = `<section class="panel"><h2>Couldn't read these files</h2><p class="warn" style="margin-top:8px">${esc(HH.err)}</p></section>`; return; }
  const R = HH.res;
  if (!R){
    box.innerHTML = `<section class="panel"><h2>Find leaks in your real hands</h2><div class="why" style="margin-top:10px">
      <p>1. In GGPoker open <b>PokerCraft → Tournament results</b>, pick tournaments and download the hand histories (a .zip or .txt files). PokerStars .txt files work too.</p>
      <p>2. Drop them here and tap <b>Analyze</b>.</p>
      <p>3. Every preflop decision the charts cover is graded: first-in, facing opens, limps and all-ins, and your answer to 3-bets and re-jams.</p>
      <p class="muted">Everything runs in your browser. Your files are never uploaded. Free, no AI needed.</p></div></section>`;
    return;
  }
  const rows = R.rows; const ok = rows.filter(r => r.verdict === 'best' || r.verdict === 'good').length;
  const bad = rows.filter(r => r.verdict === 'mistake' || r.verdict === 'inaccuracy');
  const avg = rows.length ? Math.round(rows.reduce((a, r) => a + r.score, 0) / rows.length) : 0;
  const {cats, pats} = hhReport(rows);
  let h = `<section class="panel"><div class="res-top"><div class="ring" style="margin:0;width:120px;height:120px">${ringSVG(avg, ringColor(avg, rows.length))}<div class="in"><div class="big" style="font-size:38px">${avg}</div><div class="sm">avg score</div></div></div>
    <div><h3 style="margin:0 0 4px">${rows.length} decisions graded</h3><p class="hint">${R.parsed} tournament hands from ${R.files} file${R.files === 1 ? '' : 's'}${R.skipped ? ` (${R.skipped} skipped: cash games or unreadable)` : ''}. ${rows.length ? `${Math.round(ok / rows.length * 100)}% matched the charts.` : 'No hands fit the charts (most were folds the charts do not grade, or limp/3-bet pots).'}</p>
    ${bad.length ? `<button class="btn primary" id="hhToLeaks" style="margin-top:10px">Add ${bad.length} misses to my leak queue</button>` : ''}</div></div></section>`;
  if (cats.length) h += `<section class="panel"><p class="kicker">Leaks by spot</p><div class="res-wrap"><table class="res-table"><thead><tr><th>Spot</th><th>Hands</th><th>Missed</th><th>Avg</th><th></th></tr></thead><tbody>${cats.map(c => {
      const lv = LEVEL_OF(c.avg, Math.max(c.n, 8));
      return `<tr><td>${esc(c.label)}</td><td>${c.n}</td><td>${c.bad}</td><td><b style="color:${lv.col}">${c.avg}</b></td><td>${CATS[c.k] ? `<button class="btn ghost" data-hhcat="${c.k}" style="padding:6px 10px">Drill</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div></section>`;
  if (pats.length) h += `<section class="panel"><p class="kicker">Biggest patterns</p><div class="r-line" style="margin-top:8px">${pats.map(p =>
      `<div><b style="min-width:0">${p.n}×</b> ${esc(p.label)}: you <b>${esc(p.played)}</b>, chart <b>${esc(p.top)}</b> <span class="hint">(${[...p.hands].slice(0, 6).join(', ')}${p.hands.size > 6 ? '…' : ''})</span></div>`).join('')}</div></section>`;
  if (bad.length) h += `<section class="panel"><p class="kicker">Hands to review</p><div class="hh-list">${bad.slice(0, 60).map((r, i) =>
      `<div class="hh-row"><span class="pill" style="--vc:${VERDICT[r.verdict].color}">${VERDICT[r.verdict].label}</span>
        <span>${r.cards.map(miniCard).join('')}</span><span class="hh-t">${esc(r.label)}: you ${esc(r.played)}, chart ${esc(r.best)}</span>
        <button class="btn ghost" data-hhopen="${rows.indexOf(r)}" style="padding:6px 10px">Open</button></div>`).join('')}</div>
      ${bad.length > 60 ? `<p class="hint" style="margin-top:8px">Showing 60 of ${bad.length}.</p>` : ''}</section>`;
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
  $('hhOut').addEventListener('click', e => {
    const o = e.target.closest('[data-hhopen]'); if (o){ openInSpotReview(HH.res.rows[+o.dataset.hhopen]); return; }
    const c = e.target.closest('[data-hhcat]'); if (c){ setMode('trainer'); startPack('cat:' + c.dataset.hhcat); return; }
    if (e.target.closest('#hhToLeaks')){
      progressStore(); let n = 0;
      for (const r of HH.res.rows) if (r.verdict === 'mistake' || r.verdict === 'inaccuracy'){ addLeak({tid:'hh', ...r.sp, hand:r.hand, suits:r.suits}, r.cat); n++; }
      save(); toast(`${n} spots added to your leak queue`);
    }
  });
  renderHH();
}
