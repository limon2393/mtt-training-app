/* ================= POSTFLOP ENGINE =================
   Hand evaluator + range-vs-range equity. Each decision is
   computed from both players' ranges for the exact line:
   preflop ranges -> flop bet/call filters -> turn -> river.
   Heuristic model with micro-stakes adjustments, not solver output. */
const RK = '23456789TJQKA', SU = 'shdc';
const SUIT_SYM = {s:'♠', h:'♥', d:'♦', c:'♣'};
const cardId = s => RK.indexOf(s[0].toUpperCase()) * 4 + SU.indexOf(s[1].toLowerCase());
const cardStr = id => RK[id >> 2] + SU[id & 3];
const cardTxt = id => RK[id >> 2] + SUIT_SYM[SU[id & 3]];
const COMBOS = []; const COMBO_IX = new Int16Array(52 * 52).fill(-1);
for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++){
  const ra = a >> 2, rb = b >> 2, hi = Math.max(ra, rb), lo = Math.min(ra, rb);
  const cls = hi === lo ? RK[hi] + RK[lo] : RK[hi] + RK[lo] + ((a & 3) === (b & 3) ? 's' : 'o');
  const [h, l] = ra >= rb ? [a, b] : [b, a];
  COMBO_IX[a * 52 + b] = COMBO_IX[b * 52 + a] = COMBOS.length;
  COMBOS.push({a, b, cls, key:cardStr(h) + cardStr(l), hi:h, lo:l});
}
const comboOf = (c1, c2) => COMBO_IX[c1 * 52 + c2];

const B5 = 371293;
const _rc = new Uint8Array(13), _sc = new Uint8Array(4), _sm = new Uint16Array(4);
function straightHigh(m){
  for (let h = 12; h >= 4; h--){ const w = 0x1F << (h - 4); if ((m & w) === w) return h; }
  return (m & 0x100F) === 0x100F ? 3 : -1;
}
function kick(e1, e2, k){ let v = 0; for (let r = 12; r >= 0 && k > 0; r--) if (_rc[r] && r !== e1 && r !== e2){ v = v * 13 + r; k--; } while (k-- > 0) v *= 13; return v; }
function evalCards(cs){
  _rc.fill(0); _sc.fill(0); _sm.fill(0);
  let mask = 0;
  for (let i = 0; i < cs.length; i++){ const c = cs[i], r = c >> 2, s = c & 3; _rc[r]++; _sc[s]++; _sm[s] |= 1 << r; mask |= 1 << r; }
  let flush = -1;
  for (let s = 0; s < 4; s++) if (_sc[s] >= 5){
    const sh = straightHigh(_sm[s]); if (sh >= 0) return 8 * B5 + sh;
    let v = 0, k = 0; for (let r = 12; r >= 0 && k < 5; r--) if (_sm[s] >> r & 1){ v = v * 13 + r; k++; }
    flush = 5 * B5 + v;
  }
  let q = -1, t1 = -1, t2 = -1, p1 = -1, p2 = -1;
  for (let r = 12; r >= 0; r--){ const n = _rc[r];
    if (n === 4) q = r; else if (n === 3){ if (t1 < 0) t1 = r; else if (t2 < 0) t2 = r; }
    else if (n === 2){ if (p1 < 0) p1 = r; else if (p2 < 0) p2 = r; } }
  if (q >= 0) return 7 * B5 + q * 13 + kick(q, -1, 1);
  if (t1 >= 0 && (t2 >= 0 || p1 >= 0)) return 6 * B5 + t1 * 13 + Math.max(t2, p1);
  if (flush >= 0) return flush;
  const st = straightHigh(mask); if (st >= 0) return 4 * B5 + st;
  if (t1 >= 0) return 3 * B5 + t1 * 169 + kick(t1, -1, 2);
  if (p2 >= 0) return 2 * B5 + p1 * 2197 + p2 * 169 + kick(p1, p2, 1);
  if (p1 >= 0) return B5 + p1 * 2197 + kick(p1, -1, 3);
  return kick(-1, -1, 5);
}

function mkLayer(cards){
  const vals = new Int32Array(1326); const dead = new Uint8Array(52); cards.forEach(c => dead[c] = 1);
  const hand = cards.concat([0, 0]); const n = cards.length;
  const tmp = [];
  for (let i = 0; i < 1326; i++){
    const C = COMBOS[i];
    if (dead[C.a] || dead[C.b]){ vals[i] = -1; continue; }
    hand[n] = C.a; hand[n + 1] = C.b; vals[i] = evalCards(hand); tmp.push(i);
  }
  tmp.sort((x, y) => vals[x] - vals[y]);
  return {vals, ord:Uint16Array.from(tmp)};
}
const TCACHE = new Map();
function tablesFor(cards){
  const key = cards.join(',');
  if (TCACHE.has(key)) return TCACHE.get(key);
  const T = {cards, base:mkLayer(cards), next:[]};
  if (cards.length < 5) for (let c = 0; c < 52; c++) if (!cards.includes(c)) T.next.push(mkLayer(cards.concat([c])));
  TCACHE.set(key, T);
  if (TCACHE.size > 14) TCACHE.delete(TCACHE.keys().next().value);
  return T;
}
function sweep(L, oppW, out){
  const {vals, ord} = L; const n = ord.length; let tot = 0;
  for (let k = 0; k < n; k++) tot += oppW[ord[k]];
  if (tot <= 1e-9){ for (let k = 0; k < n; k++) out[ord[k]] = 0.5; return; }
  let less = 0, k = 0;
  while (k < n){
    const v = vals[ord[k]]; let j = k, eq = 0;
    while (j < n && vals[ord[j]] === v){ eq += oppW[ord[j]]; j++; }
    const hs = (less + eq / 2) / tot;
    for (let m = k; m < j; m++) out[ord[m]] = hs;
    less += eq; k = j;
  }
}
// equity of every combo against a weighted opponent range
function equityVs(T, oppW, street){
  const e0 = new Float32Array(1326); sweep(T.base, oppW, e0);
  if (street === 'river' || !T.next.length) return {E:e0, e0, e1:e0};
  const sum = new Float32Array(1326), cnt = new Uint8Array(1326), h = new Float32Array(1326);
  for (const L of T.next){ sweep(L, oppW, h); const o = L.ord; for (let k = 0; k < o.length; k++){ sum[o[k]] += h[o[k]]; cnt[o[k]]++; } }
  const e1 = new Float32Array(1326), E = new Float32Array(1326);
  for (let i = 0; i < 1326; i++){
    if (!cnt[i]) continue;
    e1[i] = sum[i] / cnt[i];
    E[i] = street === 'flop' ? clamp(e0[i] + 1.8 * (e1[i] - e0[i]), 0, 1) : e1[i];
  }
  return {E, e0, e1};
}
function wsum(ids, w){ let s = 0; for (const i of ids) s += w[i]; return s; }
function wavg(ids, w, x){ let s = 0, t = 0; for (const i of ids){ s += w[i] * x[i]; t += w[i]; } return t > 0 ? s / t : 0; }
function percentile(ids, w, key){
  const P = new Float32Array(1326);
  const s = ids.filter(i => w[i] > 0).sort((x, y) => key[x] - key[y]);
  const tot = wsum(s, w); let c = 0;
  for (const i of s){ P[i] = tot > 0 ? (c + w[i] / 2) / tot : 0.5; c += w[i]; }
  return P;
}
// hand `share` of the range (by weight) to an action, best `key` first, soft edges
function allot(ids, w, key, share, rem, out, band = 0.05){
  if (share <= 0) return;
  const tot = wsum(ids, w); if (tot <= 0) return;
  const s = ids.filter(i => w[i] > 0 && rem[i] > 0.001 && key[i] > -0.5).sort((x, y) => key[y] - key[x]);
  let c = 0;
  for (const i of s){
    const pos = c / tot;
    const amt = rem[i] * clamp((share - pos) / band + 0.5, 0, 1);
    c += w[i] * rem[i];
    out[i] += amt; rem[i] -= amt;
  }
}
function texture(cards){
  const rs = cards.map(c => c >> 2), ss = cards.map(c => c & 3);
  const sc = [0, 0, 0, 0]; ss.forEach(s => sc[s]++);
  const maxS = Math.max(...sc);
  const uniq = [...new Set(rs)];
  const paired = uniq.length < rs.length;
  let m = 0; uniq.forEach(r => m |= 1 << r);
  let w3 = 0, w2 = 0;
  for (let lo = -1; lo <= 8; lo++){
    let cnt = 0; for (let r = lo; r < lo + 5; r++){ const rr = r < 0 ? 12 : r; if (m >> rr & 1) cnt++; }
    if (cnt >= 3) w3++; else if (cnt === 2) w2++;
  }
  const n = cards.length;
  const mono = maxS >= 3, two = maxS === 2 && n === 3;
  const wet = clamp(0.12 + (two ? 0.22 : 0) + (mono ? 0.42 : 0) + Math.min(0.3, 0.05 * w2) + (w3 ? 0.25 : 0) - (paired ? 0.15 : 0), 0, 1);
  const top = Math.max(...rs);
  const words = [];
  words.push(wet < 0.3 ? 'dry' : wet < 0.55 ? 'semi-wet' : 'wet');
  if (mono) words.push(maxS >= 4 ? 'four-flush' : maxS >= 3 && n > 3 ? 'three-flush' : 'monotone');
  else if (two) words.push('two-tone');
  if (paired) words.push('paired');
  if (w3) words.push('connected');
  const hiName = {12:'ace', 11:'king', 10:'queen', 9:'jack', 8:'ten'}[top];
  words.push(hiName ? `${hiName}-high` : 'low');
  return {wet, mono, maxS, paired, top, desc:words.join(', ')};
}
const PAIR_NAME = r => ({12:'aces',11:'kings',10:'queens',9:'jacks',8:'tens',7:'nines',6:'eights',5:'sevens',4:'sixes',3:'fives',2:'fours',1:'threes',0:'twos'})[r];
function describeHand(hole, board){
  const v = evalCards(board.concat(hole)); const cat = Math.floor(v / B5);
  const br = board.map(c => c >> 2).sort((a, b) => b - a);
  const [h1, h2] = hole.map(c => c >> 2).sort((a, b) => b - a);
  const bv = board.length === 5 ? evalCards(board) : -1;
  let made;
  if (bv === v) made = 'the board plays';
  else if (cat === 8) made = 'a straight flush';
  else if (cat === 7) made = 'quads';
  else if (cat === 6) made = 'a full house';
  else if (cat === 5){ const s = [0,0,0,0]; board.concat(hole).forEach(c => s[c & 3]++); const fs = s.findIndex(x => x >= 5);
    const myTop = Math.max(...hole.filter(c => (c & 3) === fs).map(c => c >> 2));
    let nut = 12; while (board.some(c => (c & 3) === fs && c >> 2 === nut)) nut--;
    made = myTop === nut ? 'the nut flush' : myTop >= 9 ? 'a high flush' : 'a flush'; }
  else if (cat === 4) made = 'a straight';
  else if (cat === 3) made = h1 === h2 ? 'a set' : 'trips';
  else if (cat === 2){
    const bPaired = new Set(br).size < br.length;
    if (h1 === h2 && h1 > br[0]) made = `an overpair (${PAIR_NAME(h1)}) on a paired board`;
    else if (br.includes(h1) && br.includes(h2) && h1 !== h2) made = h1 === br[0] && h2 === br[1] ? 'top two pair' : 'two pair';
    else if (bPaired && (br.includes(h1) || br.includes(h2))) made = (Math.max(br.includes(h1) ? h1 : -1, br.includes(h2) ? h2 : -1) === br[0] ? 'top pair' : 'a pair') + ' on a paired board';
    else made = 'two pair';
  } else if (cat === 1){
    if (h1 === h2){ made = h1 > br[0] ? `an overpair (${PAIR_NAME(h1)})` : h1 > br[br.length - 1] ? `a middle pocket pair (${PAIR_NAME(h1)})` : `an underpair (${PAIR_NAME(h1)})`; }
    else {
      const pr = br.includes(h1) ? h1 : br.includes(h2) ? h2 : -1;
      if (pr < 0) made = `${RK[h1]}-high (the only pair is on the board)`;
      else {
        const other = pr === h1 ? h2 : h1;
        const ub = [...new Set(br)];
        if (pr === ub[0]) made = `top pair, ${other >= 11 || (other >= 9 && ub[0] >= 11 && other >= 10) ? 'good kicker' : other >= 8 ? 'medium kicker' : 'weak kicker'}`;
        else if (pr === ub[1]) made = 'second pair';
        else made = 'a weak pair';
      }
    }
  } else made = h1 > br[0] && h2 > br[0] ? `no pair, two overcards` : h1 > br[0] ? 'no pair, one overcard' : `${RK[h1]}-high, no pair`;
  const draws = [];
  if (board.length < 5 && cat < 4){
    const s = [0,0,0,0]; board.forEach(c => s[c & 3]++);
    for (let su = 0; su < 4; su++){
      const mine = hole.filter(c => (c & 3) === su);
      if (!mine.length) continue;
      const tot = s[su] + mine.length;
      if (tot === 4){
        let nut = 12; while (board.some(c => (c & 3) === su && c >> 2 === nut) || (mine.length === 2 && mine.every(c => c >> 2 !== nut) && false)) nut--;
        draws.push(mine.some(c => c >> 2 === nut) ? 'nut flush draw' : 'flush draw');
      } else if (tot === 3 && board.length === 3 && s[su] <= 2) draws.push('backdoor flush draw');
    }
    let bm = 0; board.forEach(c => bm |= 1 << (c >> 2));
    let am = bm; hole.forEach(c => am |= 1 << (c >> 2));
    let outs = 0;
    for (let r = 0; r < 13; r++){
      if (am >> r & 1) continue;
      if (straightHigh(am | 1 << r) >= 0 && straightHigh(bm | 1 << r) < 0) outs++;
    }
    if (outs >= 2) draws.push('open-ended straight draw');
    else if (outs === 1) draws.push('gutshot');
  }
  return made + (draws.length ? ` + ${draws.filter((d, i, a) => !(d === 'backdoor flush draw' && a.some(x => x.includes('flush draw') && x !== d))).join(' + ')}` : '');
}

/* ---- strategies ----
   Micro-stakes pool adjustments (PX): flop close to balanced; turn and
   river bets carry fewer bluffs and thinner value, since the pool calls
   too much and under-bluffs later streets. The same model is used for the
   villain's betting range, so facing big turn/river bets you fold more. */
const PX = {vShare:{flop:0.68, turn:0.74, river:0.86}, riverThin:0.55, sizeUp:{flop:0, turn:0.08, river:0.08}, mdf:{flop:0.72, turn:0.6, river:0.62}};
const PX_NOTE = {
  cbet:' Vs calling stations: fewer bluffs, bigger value.',
  vcbet:' Small autopilot c-bets: defend normally, fold more later.',
  barrel:' The pool overcalls turns: fewer bluffs, more thin value.',
  rcall:' Micro river bets are under-bluffed: fold more than MDF.'
};
function betStrategy(T, ids, myW, oppW, street, o){
  const eq = equityVs(T, oppW, street), oe = equityVs(T, myW, street);
  const oids = ids.filter(i => oppW[i] > 0);
  const RA = wavg(ids, myW, eq.E);
  const nutMe = ids.reduce((s, i) => s + (eq.e0[i] > 0.85 ? myW[i] : 0), 0) / Math.max(1e-9, wsum(ids, myW));
  const nutOpp = oids.reduce((s, i) => s + (oe.e0[i] > 0.85 ? oppW[i] : 0), 0) / Math.max(1e-9, wsum(oids, oppW));
  const tx = texture(T.cards);
  // calibrated against CFR solves (Dec 2026): flop c-bets a little more, turn barrels clearly more
  let F = clamp(0.25 + 3 * (RA - 0.5) + (o.ip ? 0.12 : -0.12) + (street === 'flop' ? 0.05 : 0.22) + (o.pt === '3bp' ? 0.06 : 0), 0.08, 0.92);
  // size: dynamic boards and nut advantage push bigger; dry flops are bet small (range advantage, few draws)
  // size, fitted to CFR solves: on the flop the less often a range bets, the more polar (big) its bets;
  // paired flops and low-SPR pots (3-bet pots) bet small. Later streets: dynamic boards and nut edge go bigger.
  const prd = new Set(T.cards.slice(0, 3).map(c => c >> 2)).size < 3;
  let B = street === 'flop'
    ? clamp(0.95 - 0.75 * F + 0.6 * (nutMe - nutOpp) - (prd ? 0.35 : 0) - (o.spr < 3 ? 0.45 : 0), 0.03, 0.95)
    : clamp(0.1 + 0.75 * tx.wet + 1.2 * (nutMe - nutOpp) + 0.2 + (o.spr < 2.5 ? 0.3 : 0) + PX.sizeUp[street], 0.05, 0.95);
  const P = percentile(ids, myW, eq.E);
  const g = new Float32Array(1326);
  for (const i of ids) g[i] = street === 'river' ? 1 - P[i] : Math.max(0, eq.e1[i] - eq.e0[i]) * 4 + 0.03 * (1 - P[i]);
  const bluffKey = new Float32Array(1326), airKey = new Float32Array(1326);
  for (const i of ids){ bluffKey[i] = P[i] > 0.55 ? -1 : g[i]; airKey[i] = P[i] > 0.45 ? -1 : 1 - P[i] + (street === 'river' ? 0 : g[i]); }
  if (street === 'river'){
    // bet as much value as you have, plus bluffs in pot-odds proportion
    const tot = wsum(ids, myW); let v = 0;
    for (const i of ids) if (eq.E[i] >= PX.riverThin) v += myW[i];
    F = clamp(v / tot / PX.vShare.river, 0.05, 0.9) * (o.ip ? 1 : 0.85);
  }
  const vShare = PX.vShare[street];
  const rem = new Float32Array(1326).fill(1);
  const big = new Float32Array(1326), small = new Float32Array(1326), val = new Float32Array(1326);
  allot(ids, myW, P, F * vShare, rem, val);
  for (const i of ids){ const bf = clamp(B + (P[i] - 0.8) * 1.5, 0, 1); big[i] += val[i] * bf; small[i] += val[i] * (1 - bf); }
  allot(ids, myW, bluffKey, F * (1 - vShare) * B, rem, big, 0.07);
  allot(ids, myW, airKey, F * (1 - vShare) * (1 - B), rem, small, 0.07);
  return {check:rem, small, big, eq, RA, oppRA:wavg(oids, oppW, oe.E), F, B, tx, nutMe, nutOpp};
}
function betWeights(ids, w, st, s, sizes){
  const t = clamp((s - sizes[0]) / (sizes[1] - sizes[0]), 0, 1);
  const out = new Float32Array(1326); let got = 0, tot = 0;
  for (const i of ids){ out[i] = w[i] * ((1 - t) * st.small[i] + t * st.big[i]); got += out[i]; tot += w[i]; }
  if (got < tot * 0.02) for (const i of ids) out[i] = w[i] * (st.small[i] + st.big[i]);
  return out;
}
function facingStrategy(T, ids, myW, betW, street, o){
  const eq = equityVs(T, betW, street);
  const s = o.s, req = s / (1 + 2 * s), mdf = 1 / (1 + s);
  // equity realisation penalty, calibrated against CFR solves: out of position realises far less on the flop
  const pen = (street === 'river' ? 0.0 : street === 'flop' ? (o.ip ? 0.07 : 0.15) : (o.ip ? 0.03 : 0.07)) + o.rp * 0.12;
  const tx = texture(T.cards);
  const Eadj = new Float32Array(1326);
  for (const i of ids) Eadj[i] = eq.E[i] - pen;
  const P = percentile(ids, myW, eq.E);
  const rem = new Float32Array(1326).fill(1);
  const raise = new Float32Array(1326), call = new Float32Array(1326);
  if (o.canRaise){
    const R = clamp((street === 'river' ? 0.03 : (0.1 + 0.18 * tx.wet) * (s <= 0.45 ? 1.3 : 0.55)) * (1 - o.rp), 0.02, 0.26);
    const vKey = new Float32Array(1326), bKey = new Float32Array(1326);
    for (const i of ids){ vKey[i] = eq.E[i] > (street === 'river' ? 0.8 : 0.7) ? P[i] : -1; bKey[i] = street === 'river' || P[i] > 0.5 ? -1 : Math.max(0, eq.e1[i] - eq.e0[i]); }
    allot(ids, myW, vKey, R * 0.65, rem, raise, 0.02);
    if (street !== 'river') allot(ids, myW, bKey, R * 0.35, rem, raise, 0.07);
  }
  const tot = wsum(ids, myW);
  let above = 0; for (const i of ids) if (Eadj[i] >= req) above += myW[i] * rem[i];
  let raised = 0; for (const i of ids) raised += myW[i] * raise[i];
  const cont = clamp(Math.max(above / tot, mdf * (PX.mdf[street] - o.rp * 0.3) - raised / tot), 0, 1);
  allot(ids, myW, Eadj, cont, rem, call, 0.04);
  return {fold:rem, call, raise, eq, req, mdf, tx};
}

/* ---- preflop ranges feeding the postflop spot ---- */
const POST_ORDER = ['SB','BB','UTG','UTG1','UTG2','HJ','CO','BU'];
const isIP = (a, b) => POST_ORDER.indexOf(a) > POST_ORDER.indexOf(b);
function mapToW(m){ const w = new Float32Array(1326); for (let i = 0; i < 1326; i++) w[i] = m[COMBOS[i].cls] || 0; return w; }
const PFR_CACHE = new Map();
function pfRanges(pt, agg, cal, eff){
  const deep = Math.max(eff, 45);
  const D = DEPTHS[depthFor(deep)];
  const key = [pt, agg, cal, D.id, courseOn() ? 'c' : 'b'].join('|');
  const dead = 1 + (agg !== 'SB' && cal !== 'SB' ? 0.5 : 0) + (agg !== 'BB' && cal !== 'BB' ? 1 : 0);
  let R = PFR_CACHE.get(key);
  if (!R){
    const aggM = {}, calM = {};
    if (pt === 'srp'){
      const open = agg === 'SB' ? D.sbOpen : D.open;
      Object.assign(aggM, openRangeMap(agg, deep));
      const o = spOpen({hero:cal, vill:agg, stack:deep, open}, 0);
      for (const h in o.strat) calM[h] = o.strat[h].f ? o.strat[h].f.call || 0 : 0;
      R = {aggW:mapToW(aggM), calW:mapToW(calM), put:open};
    } else {
      const open = cal === 'SB' ? D.sbOpen : D.open;
      const o = spOpen({hero:agg, vill:cal, stack:deep, open}, 0);
      for (const h in o.strat) aggM[h] = o.strat[h].f ? o.strat[h].f['3b'] || 0 : 0;
      const put = r1((agg === 'SB' || agg === 'BB' ? D.x3oop : D.x3ip) * open);
      const t = sp3B({hero:cal, vill:agg, stack:deep, open, threeb:put}, 0);
      for (const h in t.strat) calM[h] = t.strat[h].f ? t.strat[h].w * (t.strat[h].f.call || 0) : 0;
      R = {aggW:mapToW(aggM), calW:mapToW(calM), put};
    }
    PFR_CACHE.set(key, R);
  }
  return {...R, pot:r1(2 * R.put + dead), behind:r1(eff - R.put)};
}

const DECS = {
  cbet:{label:'C-bet', heroAgg:true, street:'flop', n:3},
  vcbet:{label:'Facing a c-bet', heroAgg:false, street:'flop', n:3},
  barrel:{label:'Turn barrel', heroAgg:true, street:'turn', n:4},
  rcall:{label:'Facing a river bet', heroAgg:false, street:'river', n:5}
};
const pct = x => Math.round(x * 100);
// tiny floor weight so hands outside the usual range still get a sensible answer
function floorW(ids, w){ const o = new Float32Array(w); for (const i of ids) o[i] = Math.max(o[i], 0.003); return o; }
const boardTxt = cs => cs.map(cardTxt).join(' ');
function postValid(sp){
  if (sp.pt === 'srp') return sp.agg !== 'BB' && pIdx(sp.cal) > pIdx(sp.agg);
  return sp.cal !== 'BB' && pIdx(sp.agg) > pIdx(sp.cal);
}
function solvePost(sp){
  const b = solvePostBase(sp);
  if (b.invalid) return b;
  let out = b;
  if (sp.prof){ out = applyProfile(b, sp); out.situation = `${b.situation} Villain: ${PROFILES[sp.prof].label.toLowerCase()}.`; }
  if (sp.note) out = Object.assign({}, out, {situation:`${sp.note} ${out.situation}`});
  return out;
}
/* Shallow stacks: when the "big" bet is really an overbet shove, value hands should only shove if the
   hands that CALL a shove are mostly worse. If the worse hands would call a small bet but fold to the
   shove (pocket pairs on a paired board, weaker top pairs), the value hand bets small instead.
   small/big are the hero's per-combo frequency arrays; they are changed in place. */
function jamValueFix(T, ids, heroW, oppW, small, big, pot, behind, street, o){
  const sJam = behind / pot, sSmall = street === 'flop' ? 0.33 : 0.5;
  if (sJam < 0.9 || sJam > 4) return 0;
  const callRange = (sz, arr) => {
    const bw = new Float32Array(1326); let any = 0;
    for (const i of ids){ bw[i] = heroW[i] * arr[i]; any += bw[i]; }
    if (any < 1e-6) return null;
    // how the pool calls a big bet: on equity against the betting range vs the price, not by
    // minimum-defence (players rarely hero-call a shove with an underpair just to "defend")
    const eV = equityVs(T, floorW(ids, bw), street).E, req = sz / (1 + 2 * sz) + 0.02;
    const cw = new Float32Array(1326); for (const i of ids) cw[i] = eV[i] >= req ? oppW[i] : 0;
    return equityVs(T, floorW(ids, cw), street).E;
  };
  // the range that bets: value + bluffs as the strategy has them, so villain's calls react to a real range
  const both = new Float32Array(1326); for (const i of ids) both[i] = small[i] + big[i];
  const eJ = callRange(sJam, both), eS = callRange(sSmall, both);
  if (!eJ || !eS) return 0;
  const E = equityVs(T, floorW(ids, oppW), street).E;
  let moved = 0;
  for (const i of ids){
    if (!(big[i] > 0) || E[i] < 0.5) continue;           // bluffs keep shoving
    if (eJ[i] < 0.5 && eS[i] >= 0.5){ small[i] += big[i]; moved += big[i] * heroW[i]; big[i] = 0; }
  }
  return moved;
}
function solvePostBase(sp){
  // postflop only part of the stack is at risk on each street: half the preflop risk premium
  const rp = clamp(rpOf(sp), -0.15, 0.3) * 0.5;
  const D = DECS[sp.dec];
  const board = sp.board.map(x => typeof x === 'number' ? x : cardId(x));
  const {agg, cal, pt} = sp;
  const R = pfRanges(pt, agg, cal, sp.stack);
  const aggIP = isIP(agg, cal);
  const hero = D.heroAgg ? agg : cal, vill = D.heroAgg ? cal : agg;
  const heroIP = D.heroAgg ? aggIP : !aggIP;
  const T1 = tablesFor(board.slice(0, 3));
  const ids1 = Array.from(T1.base.ord);
  let pot = R.pot, behind = R.behind;
  const pre = pt === 'srp'
    ? (D.heroAgg ? `You open the ${agg} and the ${cal} calls.` : `The ${agg} opens and you call in the ${cal}.`)
    : (D.heroAgg ? `The ${cal} opens, you 3-bet from the ${agg} and they call.` : `You open the ${cal}, the ${agg} 3-bets and you call.`);
  const o = {pt, rp};
  let st, keys, actions, situation, lesson, heroW, ids, T, street = D.street, facing = null, villBet = 0;
  const flopS = sp.flopSize === 'big' ? 0.75 : 0.33;
  const cap = (s) => Math.min(s, behind / pot);

  if (sp.dec === 'cbet'){
    T = T1; ids = ids1; heroW = R.aggW;
    const b = betStrategy(T, ids, floorW(ids, R.aggW), R.calW, 'flop', {...o, ip:aggIP, spr:behind / pot});
    st = {check:b.check, bet:b.small, big:b.big}; facing = null;
    if (pot * 0.75 >= behind * 0.7) jamValueFix(T, ids, R.aggW, R.calW, st.bet, st.big, pot, behind, 'flop', {...o, ip:aggIP});
    situation = `${pre} Flop ${boardTxt(board.slice(0, 3))}, pot ${fmt(pot)}bb. ${heroIP ? `The ${cal} checks to you.` : 'You act first.'}`;
    lesson = `${b.tx.desc ? b.tx.desc[0].toUpperCase() + b.tx.desc.slice(1) + ' flop' : 'This flop'}: your range has ~${pct(b.RA)}% equity${b.nutMe > b.nutOpp + 0.02 ? ' and more nuts' : b.nutOpp > b.nutMe + 0.02 ? ', but they have more nuts' : ''}. Bet ~${pct(b.F)}%, ${b.B > 0.55 ? 'mostly big (polar)' : b.B < 0.35 ? 'mostly small (merged)' : 'mixed sizes'}. ${heroIP ? 'In position, bet more.' : 'Out of position, check more.'}`;
    st.stats = b;
  } else if (sp.dec === 'vcbet'){
    T = T1; ids = ids1; heroW = R.calW;
    const vb = betStrategy(T, ids, R.aggW, R.calW, 'flop', {...o, ip:aggIP, spr:behind / pot});
    const s = cap(sp.bet / 100);
    const bw = betWeights(ids, R.aggW, vb, s, [0.33, 0.75]);
    villBet = r1(pot * s);
    const f = facingStrategy(T, ids, floorW(ids, R.calW), bw, 'flop', {...o, ip:!aggIP, s, canRaise:behind > villBet * 1.5});
    st = {fold:f.fold, call:f.call, raise:f.raise}; facing = f;
    situation = `${pre} Flop ${boardTxt(board.slice(0, 3))}, pot ${fmt(pot)}bb. ${heroIP ? 'The' : 'You check, and the'} ${agg} bets ${Math.round(s * 100)}% (${fmt(villBet)}bb).`;
    lesson = `Need ${pct(f.req)}% equity; defend ~${pct(f.mdf)}%. Raise strong hands and top draws, call pairs and decent draws${heroIP ? '; float a bit wider in position' : ''}.`;
  } else {
    // flop: aggressor bets, caller calls
    const vb = betStrategy(T1, ids1, R.aggW, R.calW, 'flop', {...o, ip:aggIP, spr:behind / pot});
    const s1 = Math.min(flopS, behind / pot);
    const aggW2 = betWeights(ids1, R.aggW, vb, s1, [0.33, 0.75]);
    const fc = facingStrategy(T1, ids1, R.calW, aggW2, 'flop', {...o, ip:!aggIP, s:s1, canRaise:false});
    const calW2 = new Float32Array(1326); for (const i of ids1) calW2[i] = R.calW[i] * fc.call[i];
    const f1 = r1(pot * s1); behind = r1(behind - f1); pot = r1(pot + 2 * f1);
    const T2 = tablesFor(board.slice(0, 4)); const ids2 = Array.from(T2.base.ord);
    const flopLine = `Flop ${boardTxt(board.slice(0, 3))}: ${D.heroAgg ? `you bet ${Math.round(s1 * 100)}% and the ${cal} calls` : `the ${agg} bets ${Math.round(s1 * 100)}% and you call`}.`;
    if (behind <= 0.5) return {invalid:`Stacks are all-in on the flop in this spot — try a deeper stack.`};
    if (sp.dec === 'barrel'){
      T = T2; ids = ids2; heroW = aggW2;
      const b = betStrategy(T, ids, floorW(ids, aggW2), calW2, 'turn', {...o, ip:aggIP, spr:behind / pot});
      st = {check:b.check, bet:b.small, big:b.big}; st.stats = b;
      if (pot * 1 >= behind * 0.7) jamValueFix(T, ids, aggW2, calW2, st.bet, st.big, pot, behind, 'turn', {...o, ip:aggIP});
      situation = `${pre} ${flopLine} Turn ${cardTxt(board[3])}, pot ${fmt(pot)}bb. ${heroIP ? `The ${cal} checks to you.` : 'You act first.'}`;
      lesson = `Their range got stronger. Keep betting ~${pct(b.F)}%, ${b.B > 0.5 ? 'mostly big: strong hands and improved draws' : 'mostly half-pot: value and good-equity bluffs'}. Unimproved showdown hands check.`;
    } else {
      // turn: aggressor barrels 75%, caller calls
      const vt = betStrategy(T2, ids2, aggW2, calW2, 'turn', {...o, ip:aggIP, spr:behind / pot});
      const s2 = Math.min(0.75, behind / pot);
      const aggW3 = betWeights(ids2, aggW2, vt, s2, [0.5, 1]);
      const fc2 = facingStrategy(T2, ids2, calW2, aggW3, 'turn', {...o, ip:!aggIP, s:s2, canRaise:false});
      const calW3 = new Float32Array(1326); for (const i of ids2) calW3[i] = calW2[i] * fc2.call[i];
      const f2 = r1(pot * s2); behind = r1(behind - f2); pot = r1(pot + 2 * f2);
      if (behind <= 0.5) return {invalid:`Stacks are all-in by the turn in this spot — try a deeper stack.`};
      T = tablesFor(board); ids = Array.from(T.base.ord); heroW = calW3;
      const vr = betStrategy(T, ids, aggW3, calW3, 'river', {...o, ip:aggIP, spr:behind / pot});
      const s = Math.min(sp.bet / 100, behind / pot);
      const bw = betWeights(ids, aggW3, vr, s, [0.5, 1]);
      // pool exploit: micro river bets are under-bluffed, the bigger the bet the fewer bluffs (not vs maniacs)
      if (sp.prof !== 'maniac'){ const ub = s >= 0.7 ? 0.88 : 0.95; for (const i of ids) if (vr.eq.E[i] < 0.5) bw[i] *= ub; }
      villBet = r1(pot * s);
      const f = facingStrategy(T, ids, floorW(ids, calW3), bw, 'river', {...o, ip:!aggIP, s, canRaise:behind > villBet * 1.5});
      st = {fold:f.fold, call:f.call, raise:f.raise}; facing = f;
      situation = `${pre} ${flopLine} Turn ${cardTxt(board[3])}: they bet ${Math.round(s2 * 100)}% and you call. River ${cardTxt(board[4])}, pot ${fmt(pot)}bb: ${heroIP ? 'the' : 'you check and the'} ${agg} bets ${villBet >= behind ? 'all-in' : Math.round(s * 100) + '%'} (${fmt(villBet)}bb).`;
      lesson = `Need ${pct(f.req)}% to call. Call hands that beat their missed draws: about ${pct(wavg(ids, calW3, new Float32Array(1326).map((_, i) => f.call[i] + f.raise[i])))}% of your range.`;
    }
  }
  lesson += PX_NOTE[sp.dec];
  // actions
  street = D.street;
  const bb = x => `${fmt(x)}bb`;
  if (st.check){
    const sz = D.street === 'flop' ? [0.33, 0.75] : [0.5, 1];
    const smallAmt = r1(pot * sz[0]), bigAmt = r1(pot * sz[1]);
    const bigJam = bigAmt >= behind * 0.7, smallJam = smallAmt >= behind * 0.9;
    keys = ['check'];
    actions = [{k:'check'}];
    if (smallJam){ for (const i of ids){ st.big[i] += st.bet[i]; st.bet[i] = 0; } }
    else { actions.push({k:'bet', label:`Bet ${Math.round(sz[0] * 100)}%`, size:bb(smallAmt)}); keys.push('bet'); }
    if (bigJam){ actions.push({k:'jam', label:'All-in', size:bb(behind)}); st.jam = st.big; delete st.big; keys.push('jam'); }
    else { actions.push({k:'big', label:`Bet ${Math.round(sz[1] * 100)}%`, size:bb(bigAmt)}); keys.push('big'); }
  } else {
    const callAmt = Math.min(villBet, behind);
    const raiseTo = r1(villBet * (heroIP ? 3 : 3.5));
    keys = ['fold','call']; actions = [{k:'fold'},{k:'call', size:bb(callAmt)}];
    const anyRaise = ids.some(i => st.raise[i] > 0.001);
    if (behind > villBet * 1.5 && anyRaise){
      if (raiseTo >= behind * 0.6){ st.jam = st.raise; delete st.raise; actions.push({k:'jam', label:'All-in', size:bb(behind)}); keys.push('jam'); }
      else { actions.push({k:'raise', label:!heroIP && sp.dec === 'vcbet' ? 'Check-raise' : 'Raise', size:`to ${bb(raiseTo)}`}); keys.push('raise'); }
    } else { for (const i of ids) st.call[i] += st.raise[i]; delete st.raise; }
  }
  // per-combo and per-class output
  const comboF = new Map(), cls = {};
  const eqArr = facing ? facing.eq.E : st.stats.eq.E;
  let den = 0;
  for (const i of ids){
    const w = heroW[i]; const inRange = w >= 0.01;
    const C = COMBOS[i]; const f = {};
    let tot = 0; for (const k of keys) tot += st[k][i];
    for (const k of keys) f[k] = tot > 0 ? st[k][i] / tot : 0;
    comboF.set(C.key, {w:Math.max(w, 0.003), f, eq:eqArr[i], inRange});
    if (!inRange) continue;
    const c = cls[C.cls] || (cls[C.cls] = {w:0, f:{}, n:0});
    c.w += w; c.n++; for (const k of keys) c.f[k] = (c.f[k] || 0) + w * f[k];
    den += w;
  }
  const strat = {};
  for (const h of ORDER_OPEN){
    const c = cls[h];
    if (!c){ strat[h] = {w:0, f:{}}; continue; }
    const f = {}; for (const k of keys) f[k] = c.f[k] / c.w;
    strat[h] = {w:c.w / combos(h), f, near:true};
  }
  finalize(strat, keys);
  const cStrat = {};
  comboF.forEach((v, k) => cStrat[k] = {w:v.w, f:{...v.f}});
  finalize(cStrat, keys);
  comboF.forEach((v, k) => { v.f = cStrat[k].f; v.mixed = cStrat[k].mixed; });
  // table
  const t = blankTable(sp.avg || sp.stack);
  POS.forEach(p => { t.seats[p].bet = 0; });
  t.seats[hero].status = 'hero';
  POS.forEach(p => { if (p !== hero && p !== vill) t.seats[p].status = 'fold'; });
  t.seats[hero].behind = behind; t.seats[vill].behind = r1(behind - (villBet && !D.heroAgg ? Math.min(villBet, behind) : 0));
  if (villBet){ t.seats[vill].bet = Math.min(villBet, behind); t.seats[vill].tag = villBet >= behind ? 'all-in' : 'bet'; }
  else if (heroIP) t.seats[vill].tag = 'check';
  t.board = board; t.potLabel = pot; t.ante = 0;
  const label = D.label;
  return {
    title:`${hero} ${label.toLowerCase()} · ${pt === 'srp' ? 'SRP' : '3-bet pot'}`,
    short:`${label} · ${hero} vs ${vill}`, kind:label, table:t, post:true,
    situation, lesson, actions, strat, comboF, sumDen:den, board, restricted:true, keys,
    handNote(p){
      const hole = [cardId(p.hand[0] + p.suits[0]), cardId(p.hand[1] + p.suits[1])];
      const cf = comboF.get(COMBOS[comboOf(hole[0], hole[1])].key);
      const e = cf ? Math.round(cf.eq * 100) : null;
      return `You have ${describeHand(hole, board)}. Equity against their ${facing ? 'betting' : ''} range: about ${e}%${facing ? ` (you need ${pct(facing.req)}% to call)` : ''}.`;
    }
  };
}

/* postflop quiz spots */
const PF_SRP = [['UTG','BB'],['UTG1','BB'],['HJ','BB'],['CO','BB'],['BU','BB'],['BU','BB'],['SB','BB'],['UTG','HJ'],['HJ','CO'],['CO','BU'],['HJ','BU'],['UTG2','CO']];
const PF_3BP = [['CO','BU'],['HJ','CO'],['BU','SB'],['BU','BB'],['CO','BB'],['UTG','BB'],['HJ','BU'],['SB','BB']]; // [opener, 3-bettor]
function genPost(dec){
  return r => {
    const pt = r() < 0.7 ? 'srp' : '3bp';
    const [x, y] = pick(r, pt === 'srp' ? PF_SRP : PF_3BP);
    const deep = dec === 'rcall' || dec === 'barrel';
    const p = {scen:'post', dec, pt, agg:pt === 'srp' ? x : y, cal:pt === 'srp' ? y : x,
      stack:pt === 'srp' ? pick(r, deep ? [50,60,100] : [30,40,60,100]) : pick(r, deep ? [100,120] : [50,60,100]),
      board:shuffle(DECK, r).slice(0, DECS[dec].n)};
    if (dec === 'vcbet') p.bet = pick(r, [33,33,50,75]);
    if (dec === 'rcall') p.bet = pick(r, [50,75,75,125]);
    if (dec === 'barrel') p.flopSize = 'small';
    return p;
  };
}
Object.assign(TEMPLATES, {
  p_cbet:{name:'Flop c-bet', gen:genPost('cbet'), build:solvePost},
  p_vcbet:{name:'Facing a flop c-bet', gen:genPost('vcbet'), build:solvePost},
  p_barrel:{name:'Turn barrel', gen:genPost('barrel'), build:solvePost},
  p_rcall:{name:'Facing a river bet', gen:genPost('rcall'), build:solvePost},
  // big blind vs a single-raised-pot c-bet, dealt toward hands that should check-raise
  p_xr:{name:'Check-raise from the BB', gen:r => {
      const agg = pick(r, ['UTG','UTG1','HJ','CO','CO','BU','BU','BU','SB']);
      return {scen:'post', dec:'vcbet', pt:'srp', agg, cal:'BB', stack:pick(r, [30,40,60,100]), board:shuffle(DECK, r).slice(0, 3), bet:pick(r, [33,33,50,75])};
    }, build:solvePost,
    pick:(b, r) => { const list = []; let tot = 0;
      b.comboF.forEach((v, k) => { if (!v.inRange) return; const x = (v.f.raise || 0) + (v.f.jam || 0); const w = v.w * (0.25 + 3 * x + (v.mixed ? 1 : 0)); list.push([k, w]); tot += w; });
      let y = r() * tot; for (const [k, w] of list){ y -= w; if (y <= 0) return k; } return list.length ? list[list.length - 1][0] : null; }}
});
function paramsCombo(p){ return COMBOS[comboOf(cardId(p.hand[0] + p.suits[0]), cardId(p.hand[1] + p.suits[1]))]; }
function spotF(b, p){
  if (b.comboF){ const cf = b.comboF.get(paramsCombo(p).key); return cf ? cf.f : null; }
  const e = b.strat[p.hand];
  if (e && e.f) return e.f;
  // a hand outside this node's range (e.g. you opened a hand the chart folds, then faced a 3-bet): fold
  return b.actions && b.actions.some(a => a.k === 'fold') ? {fold:1} : null;
}

const buildCache = new Map();
function built(params){
  const key = JSON.stringify({...params, hand:undefined, suits:undefined});
  if (!buildCache.has(key)){
    let b = TEMPLATES[params.tid].build(params);
    // Trainer only (Spot review calls solveSpot directly and stays on this app's charts): plain chip-EV
    // preflop spots are graded with the RYE free ranges when the account has them
    if (params.scen && !b.tctx && !params.prof && !params.ctx && !params.stage && typeof rfOverlay === 'function') b = rfOverlay(params, b);
    buildCache.set(key, b);
    if (buildCache.size > 700) buildCache.delete(buildCache.keys().next().value);
  }
  return buildCache.get(key);
}
function pickHand(strat, r){
  const list = []; let tot = 0;
  for (const h in strat){
    const e = strat[h]; if (!e.f) continue;
    const w = combos(h) * (e.mixed ? 6 : e.near ? 2 : 0.25);
    list.push([h, w]); tot += w;
  }
  let x = r() * tot;
  for (const [h, w] of list){ x -= w; if (x <= 0) return h; }
  return list[list.length-1][0];
}
function pickSuits(h, r){
  const s = ['s','h','d','c'];
  const a = pick(r, s);
  if (handType(h) === 's') return [a, a];
  const rest = s.filter(x => x !== a);
  return [a, pick(r, rest)];
}
function makeSpot(tid, r = rand){
  // a rare generated spot leaves the hero no hand to deal (or is invalid): try a fresh one
  for (let t = 0; t < 6; t++){ try { const sp = makeSpotOnce(tid, r); if (sp) return sp; } catch (e){ if (t === 5) throw e; } }
  return makeSpotOnce(tid, r);
}
function makeSpotOnce(tid, r){ return dealFor({tid, ...TEMPLATES[tid].gen(r)}, r); }
// deal a hand for ready-made params. Obvious folds are kept only sometimes so sets stay instructive.
function dealFor(params, r = rand, keepFold = 0.14){
  const tid = params.tid;
  const b = built(params);
  if (b.invalid) return null;
  if (b.comboF && TEMPLATES[tid].pick){
    const key = TEMPLATES[tid].pick(b, r); if (!key) return null;
    const C = COMBOS.find(c => c.key === key);
    params.hand = C.cls; params.suits = [C.key[1], C.key[3]];
    return {params, answer:null, score:null, verdict:null};
  }
  if (b.comboF){
    let best = null;
    for (let i = 0; i < 900; i++){
      const d = dealTwo(r);
      const C = COMBOS[comboOf(cardId(d.hand[0] + d.suits[0]), cardId(d.hand[1] + d.suits[1]))];
      const cf = b.comboF.get(C.key); if (!cf || !cf.inRange) continue;
      if (!best || cf.w > best[1].w) best = [C, cf];
      if (r() < cf.w * (cf.mixed ? 1 : 0.3)){ best = [C, cf]; break; }
    }
    if (!best) return null;
    const C = best[0];
    params.hand = C.cls; params.suits = [C.key[1], C.key[3]];
    return {params, answer:null, score:null, verdict:null};
  }
  // Deal from a real shuffled deck. Obvious folds are kept only sometimes so sets stay instructive.
  for (let i = 0; i < 300; i++){
    const d = dealTwo(r); const e = b.strat[d.hand];
    if (!e || !e.f) continue;
    const keep = e.mixed ? 1 : e.near ? 0.6 : keepFold;
    if (r() < keep){ params.hand = d.hand; params.suits = d.suits; return {params, answer:null, score:null, verdict:null}; }
  }
  params.hand = pickHand(b.strat, r);
  params.suits = pickSuits(params.hand, r);
  return {params, answer:null, score:null, verdict:null};
}

