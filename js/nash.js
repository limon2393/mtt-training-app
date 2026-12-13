/* ================= PUSH/FOLD EQUILIBRIUM =================
   Reads the solved tables in data-nash.js (chip EV, every stack 3-25bb, 8-max with BB ante)
   and turns them into strategies the engine can use. Between solved stacks it interpolates. */
const NASH_CACHE = {};
function nashVec(kind, key, s){
  const k = `${kind}|${key}|${s}`;
  if (!(k in NASH_CACHE)){
    const b = NASH_PF[kind][s] && NASH_PF[kind][s][key];
    NASH_CACHE[k] = b ? Float32Array.from(atob(b), c => c.charCodeAt(0) / 200) : null;
  }
  return NASH_CACHE[k];
}
// hand class -> frequency, for jam (key = position) or call (key = 'BB>BU': caller>jammer)
function nashFreqs(kind, key, S){
  const st = NASH_PF.stacks; S = clamp(S, st[0], st[st.length - 1]);
  const i = st.findIndex(x => x >= S), hi = st[i], lo = st[i] === S ? S : st[i - 1];
  const a = nashVec(kind, key, lo), b = nashVec(kind, key, hi); if (!a || !b) return null;
  const t = hi === lo ? 0 : (S - lo) / (hi - lo), m = {};
  EQ169_CLS.forEach((h, j) => { m[h] = a[j] * (1 - t) + b[j] * t; });
  return m;
}
function nashStrat(kind, key, S, act){
  const m = nashFreqs(kind, key, S); if (!m) return null;
  const top = h => m[h] >= 0.5;
  const strat = {};
  for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++){
    const h = handAt(i, j), x = m[h] || 0;
    const nb = [[i-1,j],[i+1,j],[i,j-1],[i,j+1]].filter(([a, b]) => a >= 0 && a < 13 && b >= 0 && b < 13);
    strat[h] = {w:1, f:{[act]:x, fold:1 - x}, near:(x > 0.03 && x < 0.97) || nb.some(([a, b]) => top(handAt(a, b)) !== top(h))};
  }
  return strat;
}
const NASH_NOTE = 'Baseline: push/fold equilibrium (solved). Against a known player type, adjust: tighter vs nits, wider vs fish and maniacs.';
