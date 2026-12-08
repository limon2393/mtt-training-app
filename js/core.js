/* ============================================================
   Poker MTT Trainer (v0.3)
   Preflop: standard spots come from BOOK (exploit charts for
   micro/low-stakes MTTs, 6 stack depths). Spots the book does not
   cover (callers in between, limps, 3-bets faced, <4.5bb) fall back
   to the equity-based percentage model. Postflop: range-vs-range
   equity with micro-stakes adjustments. None of it is solver output.
   ============================================================ */
const RANKS = 'AKQJT98765432';
const POS = ['UTG','UTG1','UTG2','HJ','CO','BU','SB','BB'];
const ORDER_PUSH = 'AA KK QQ JJ TT 99 88 77 AKs AQs 66 AKo ATs AJs AQo 55 AJo KQs A9s KJs KTs A8s ATo A7s KQo 44 QJs A6s K9s A5s QTs A9o KJo A8o A4s KTo A3s K8s A7o JTs A2s QJo K7s A5o Q9s A6o K9o 33 QTo K6s Q8s A4o K8o A3o K5s Q9o J9s Q7s K4s K7o T9s A2o JTo J8s K3s Q6s K6o K2s Q8o 22 K5o Q5s J7s J9o Q4s T8s K4o Q7o Q3s T9o 98s K3o Q6o T7s J8o J6s J5s Q2s Q5o J4s 97s K2o J7o T6s T8o 87s Q4o J3s J2s Q3o T4s T7o T5s 96s J6o 98o J5o 86s 76s 97o T3s J4o 95s Q2o T6o T2s J3o 85s 87o 96o 75s 94s T5o J2o T4o 93s 65s 84s 86o 74s 92s T3o 95o 54s T2o 64s 76o 83s 85o 82s 73s 63s 94o 75o 93o 53s 65o 43s 84o 92o 74o 52s 62s 72s 54o 64o 42s 83o 73o 82o 63o 32s 53o 43o 52o 72o 62o 42o 32o'.split(' ');
const ORDER_OPEN = 'AA KK QQ JJ TT 99 88 AKs AQs 77 AJs ATs 66 KQs A9s 55 AKo KJs A8s A7s KTs AQo QJs AJo A6s A5s QTs 44 A4s K9s JTs KQo A3s A2s ATo KJo K8s Q9s K7s KTo 33 T9s QJo K6s J9s Q8s A9o A8o K5s QTo Q7s K4s J8s A7o K9o Q9o K3s Q6s A5o 22 K2s A6o JTo Q5s 98s T8s J7s Q4s A4o A3o K8o J9o Q3s T7s A2o 97s 87s J6s J5s K7o Q2s T9o J4s K6o Q8o T6s K5o J3s 76s J2s 96s 86s T4s J8o T5s K4o Q7o K3o Q6o T3s T8o 95s Q5o 75s K2o 65s T2s 85s J7o Q4o T7o 54s 94s 98o 93s Q3o 74s J6o 97o 84s 64s J5o 92s J4o Q2o 43s T6o 83s 87o 96o 53s J3o 63s 82s 73s T5o J2o T4o 86o 52s 42s 76o 62s 72s 32s T3o 95o 85o T2o 75o 65o 94o 93o 74o 84o 92o 54o 64o 83o 63o 73o 53o 82o 43o 52o 72o 62o 42o 32o'.split(' ');
const ORDER_VALUE = 'AA KK QQ AKs JJ AKo AQs TT AQo AJs KQs 99 ATs AJo KQo KJs 88 A9s ATo KTs QJs 77 66 55 A8s A7s 44 A6s K9s A5s QTs A9o KJo A8o A4s KTo A3s K8s A7o JTs A2s QJo K7s A5o Q9s A6o K9o 33 QTo K6s Q8s A4o K8o A3o K5s Q9o J9s Q7s K4s K7o T9s A2o JTo J8s K3s Q6s K6o K2s Q8o 22 K5o Q5s J7s J9o Q4s T8s K4o Q7o Q3s T9o 98s K3o Q6o T7s J8o J6s J5s Q2s Q5o J4s 97s K2o J7o T6s T8o 87s Q4o J3s J2s Q3o T4s T7o T5s 96s J6o 98o J5o 86s 76s 97o T3s J4o 95s Q2o T6o T2s J3o 85s 87o 96o 75s 94s T5o J2o T4o 93s 65s 84s 86o 74s 92s T3o 95o 54s T2o 64s 76o 83s 85o 82s 73s 63s 94o 75o 93o 53s 65o 43s 84o 92o 74o 52s 62s 72s 54o 64o 42s 83o 73o 82o 63o 32s 53o 43o 52o 72o 62o 42o 32o'.split(' ');
const ACT_ORDER = ['jam','4b','3b','big','raise','bet','call','limp','check','fold'];
const ACT = {
  fold:{label:'Fold',color:'var(--a-fold)'}, call:{label:'Call',color:'var(--a-call)'}, limp:{label:'Limp',color:'var(--a-limp)'}, check:{label:'Check',color:'var(--a-check)'}, bet:{label:'Bet small',color:'var(--a-raise)'}, big:{label:'Bet big',color:'var(--a-big)'},
  raise:{label:'Raise',color:'var(--a-raise)'}, '3b':{label:'3-Bet',color:'var(--a-3b)'},
  '4b':{label:'4-Bet',color:'var(--a-4b)'}, jam:{label:'Jam',color:'var(--a-jam)'}
};
const VERDICT = {
  best:{label:'Best',sub:'Optimal answer',color:'var(--best)'},
  good:{label:'Good',sub:'Playable, but not the top line',color:'var(--good)'},
  inaccuracy:{label:'Inaccuracy',sub:'A small leak in this spot',color:'var(--inacc)'},
  mistake:{label:'Mistake',sub:'The chart never takes this line',color:'var(--mistake)'},
  timeout:{label:'Mistake',sub:'Time ran out',color:'var(--mistake)'}
};
const SUIT = {s:'♠',h:'♥',d:'♦',c:'♣'};
const combos = h => h.length === 2 ? 6 : h[2] === 's' ? 4 : 12;
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
const fmt = n => (Math.round(n*10)/10).toString();
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ---------- seeded rng ---------- */
function rngFrom(seed){ let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hashStr(s){ let h = 2166136261; for (const ch of s){ h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
// crypto-grade randomness: every refresh and every new set is a fresh deal
const rand = () => { try { return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296; } catch (e) { return Math.random(); } };
function shuffle(arr, r = rand){ const a = arr.slice(); for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const DECK = [...RANKS].flatMap(rk => ['s','h','d','c'].map(su => rk + su));
function dealTwo(r = rand){
  const [c1, c2] = shuffle(DECK, r).slice(0, 2);
  const [hi, lo] = RANKS.indexOf(c1[0]) <= RANKS.indexOf(c2[0]) ? [c1, c2] : [c2, c1];
  const hand = hi[0] === lo[0] ? hi[0] + lo[0] : hi[0] + lo[0] + (hi[1] === lo[1] ? 's' : 'o');
  return {hand, suits:[hi[1], lo[1]]};
}
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };

/* ---------- range model ---------- */
function positions(order, elig){
  let total = 0;
  for (const h of order) total += combos(h) * (elig ? (elig[h] || 0) : 1);
  const base = elig ? total : 1326;
  let c = 0; const pos = {};
  for (const h of order){ const w = combos(h) * (elig ? (elig[h] || 0) : 1); pos[h] = (c + w/2) / base * 100; c += w; }
  return pos;
}
// layers: [{a:'jam', to:12}, {a:'call', to:40}] = cumulative % boundaries, best hands first
function layered(order, layers, band = 1.5, elig = null){
  const pos = positions(order, elig); const out = {};
  for (const h of order){
    const w = elig ? (elig[h] || 0) : 1;
    if (w <= 0.001){ out[h] = {w:0, f:{}}; continue; }
    const c = pos[h]; const f = {}; let prev = 0;
    for (const L of layers){
      const s = clamp((L.to - c) / (2*band) + 0.5, 0, 1);
      if (s - prev > 0) f[L.a] = (f[L.a] || 0) + (s - prev);
      prev = Math.max(prev, s);
    }
    f.fold = (f.fold || 0) + (1 - prev);
    const near = layers.some(L => Math.abs(L.to - c) < 6);
    out[h] = {w, f, near};
  }
  return out;
}
// value actions ranked by raw strength, flats ranked by playability
function valueThenCall(valueLayers, callTo, band, elig = null, vOrder = ORDER_VALUE){
  const v = layered(vOrder, valueLayers, band, elig);
  const c = layered(ORDER_OPEN, [{a:'call', to:callTo}], band, elig);
  for (const h in v){
    const e = v[h]; if (!e.w) continue;
    const rest = e.f.fold || 0; const cl = Math.min(rest, c[h].f.call || 0);
    e.f.call = (e.f.call || 0) + cl; e.f.fold = rest - cl;
    e.near = e.near || c[h].near;
  }
  return v;
}
function override(strat, hands, action, freq){
  for (const h of hands){
    const e = strat[h]; if (!e || !e.w) continue;
    const f = e.f; let need = freq - (f[action] || 0); if (need <= 0) continue;
    const t = Math.min(need, f.fold || 0); f.fold = (f.fold || 0) - t; f[action] = (f[action] || 0) + t; need -= t;
    if (need > 0){
      const others = Object.keys(f).filter(k => k !== action && f[k] > 0);
      const sum = others.reduce((s,k) => s + f[k], 0);
      if (sum > 0){ const take = Math.min(need, sum); for (const k of others) f[k] -= take * f[k]/sum; f[action] += take; }
    }
    e.near = true;
  }
}
function split(strat, from, to, weightFn){
  for (const h in strat){ const f = strat[h].f; if (!f[from]) continue; const m = f[from] * clamp(weightFn(h),0,1); f[from] -= m; f[to] = (f[to] || 0) + m; }
}
function finalize(strat, keys){
  for (const h in strat){
    const e = strat[h]; if (!e.w) { e.f = null; continue; }
    const f = {}; for (const k of keys) f[k] = Math.max(0, e.f[k] || 0);
    for (const k of keys) if (f[k] < 0.03) f[k] = 0;
    let s = keys.reduce((a,k) => a + f[k], 0);
    if (s <= 0){ f.fold = 1; s = 1; }
    for (const k of keys) f[k] = Math.round(f[k] / s * 100) / 100;
    const mixed = Math.max(...keys.map(k => f[k])) < 0.95;
    e.f = f; e.mixed = mixed;
  }
  return strat;
}
const handType = h => h.length === 2 ? 'p' : h[2];
const rv = ch => 14 - RANKS.indexOf(ch); // A=14 … 2=2
function jamWeight(h){
  const t = handType(h), a = rv(h[0]), b = rv(h[1]);
  if (t === 'p') return a >= 11 ? 0.1 : a >= 6 ? 0.85 : 0.55;
  if (a === 14){
    if (h === 'AKs' || h === 'AKo' || h === 'AQs') return 0.1;
    if (t === 'o') return 0.7;
    return b <= 9 ? 0.55 : 0.35;
  }
  if (h === 'KQo') return 0.5;
  if (['KJs','KQs','QJs','KTs'].includes(h)) return 0.25;
  return 0;
}

/* ---------- table helpers ---------- */
function blankTable(stack){
  const seats = {};
  for (const p of POS) seats[p] = {pos:p, stack, bet:0, status:'wait', tag:null};
  seats.SB.bet = 0.5; seats.BB.bet = 1;
  return {seats, ante:1};
}
function setStatus(t, hero, foldBefore, extra = {}){
  const hi = POS.indexOf(hero);
  POS.forEach((p,i) => { if (p === hero) t.seats[p].status = 'hero'; else if (foldBefore(i, hi, p)) t.seats[p].status = 'fold'; });
  Object.assign(t, extra);
}
function potOf(t){ return t.ante + POS.reduce((s,p) => s + t.seats[p].bet, 0); }

const RFI_PF   = {UTG:15, UTG1:17, UTG2:19, HJ:23, CO:29, BU:38, SB:56};
const RFI_MID  = {UTG:16, UTG1:18, UTG2:20, HJ:23, CO:28, BU:40, SB:48};
const RFI_DEEP = {UTG:15, UTG1:17, UTG2:19, HJ:22, CO:28, BU:46, SB:48};
const openFreqMap = (pos) => { const s = layered(ORDER_OPEN, [{a:'open', to:RFI_DEEP[pos]}], 1.5); const m = {}; for (const h in s) m[h] = s[h].f.open || 0; return m; };

