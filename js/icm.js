/* ================= TOURNAMENT MATHS: ICM + bounties =================
   - icmEV: Malmuth-Harville ICM ($ equity of each stack for a payout list)
   - eqVsRange: preflop all-in equity of a hand class vs a weighted range (EQ169 table)
   - all-in decisions (call a jam, call a re-jam, push short) solved exactly
     against an estimated villain range, in chips (chipEV), $ (ICM) and with bounties (PKO).
   Villain ranges are estimates (chart ranges adjusted for the villain profile). */

const EQ_IX = (() => { const m = {}; EQ169_CLS.forEach((h, i) => { m[h] = i; }); return m; })();
const eqHH = (a, b) => EQ169[EQ_IX[a] * 169 + EQ_IX[b]] / 65535;
function eqVsRange(hand, range){
  const i = EQ_IX[hand] * 169; let s = 0, w = 0;
  for (const h in range){
    const f = range[h]; if (!(f > 0)) continue;
    const c = combos(h) * f; s += EQ169[i + EQ_IX[h]] / 65535 * c; w += c;
  }
  return w > 0 ? s / w : 0.5;
}
const rangeSharePct = r => { let c = 0; for (const h in r) c += combos(h) * (r[h] || 0); return c / 13.26; };

/* ICM: stacks (any unit) + payouts (any money unit, 1st place first). Busted players (stack <= 0)
   share the lowest remaining places, since they finish last among those still in. */
function icmEV(stacks, pay){
  const n = stacks.length;
  const alive = [], dead = [];
  stacks.forEach((s, i) => (s > 1e-9 ? alive : dead).push(i));
  const P = pay.slice(0, n); while (P.length < n) P.push(0);
  const ev = new Array(n).fill(0);
  if (dead.length){ const tail = P.slice(alive.length); const share = tail.reduce((a, b) => a + b, 0) / dead.length; dead.forEach(i => { ev[i] = share; }); }
  const m = alive.length; if (!m) return ev;
  const st = alive.map(i => stacks[i]);
  const memo = new Map();
  function g(mask){
    let out = memo.get(mask); if (out) return out;
    out = new Float64Array(m);
    let cnt = 0, tot = 0; for (let i = 0; i < m; i++) if (mask >> i & 1){ cnt++; tot += st[i]; }
    const place = m - cnt;
    if (cnt && tot > 0 && P.slice(place, m).some(x => x)){
      for (let j = 0; j < m; j++) if (mask >> j & 1){
        const pj = st[j] / tot; out[j] += pj * P[place];
        if (cnt > 1){ const sub = g(mask & ~(1 << j)); for (let i = 0; i < m; i++) out[i] += pj * sub[i]; }
      }
    }
    memo.set(mask, out); return out;
  }
  const r = g((1 << m) - 1);
  alive.forEach((i, k) => { ev[i] = r[k]; });
  return ev;
}

/* payout presets: shares of what is left to win (only relative sizes matter) */
const PAY_PRESETS = {
  ft9:{label:'Final table (9 left)', n:9, pay:[25, 17.5, 12.5, 9.5, 7.5, 6, 5, 4, 3]},
  ftb:{label:'Final table bubble (10 left, 9 paid)', n:10, pay:[25, 17.5, 12.5, 9.5, 7.5, 6, 5, 4, 3]},
  ft6:{label:'6 left at the final table', n:6, pay:[25, 17.5, 12.5, 9.5, 7.5, 6]},
  hu3:{label:'3 left', n:3, pay:[25, 17.5, 12.5]},
  bub:{label:'Money bubble (model: 10 left, 9 paid)', n:10, pay:[6, 3.5, 2.4, 1.8, 1.5, 1.3, 1.15, 1.05, 1]},
  sng:{label:'9-max SNG (3 paid)', n:9, pay:[50, 30, 20]}
};

/* Tournament context, shared by Spot review and the trainer:
   {icm:bool, preset, n, others:[stacks in bb], pko:bool, buyin, bounty, startBB} */
function ctxDefaults(c, avg){
  const x = Object.assign({icm:false, preset:'ftb', pko:false, buyin:10, bounty:5, startBB:50}, c || {});
  const P = PAY_PRESETS[x.preset] || PAY_PRESETS.ftb;
  x.n = P.n; x.pay = P.pay;
  const need = Math.max(0, x.n - 2);
  const others = (x.others || []).filter(v => v > 0).slice(0, need);
  while (others.length < need) others.push(avg);
  x.othersUsed = others;
  return x;
}
// PKO: you win half the shown bounty in cash; half of each buy-in funds the prize pool,
// so one starting stack is worth buy-in/2. Chips-equivalent of the cash you win:
const bountyBB = c => c && c.pko && c.buyin > 0 && c.bounty > 0 && c.startBB > 0 ? (c.bounty / c.buyin) * c.startBB : 0;

/* villain range estimates */
function profScale(range, prof, scale){
  // no profile = the micro pool, which jams tighter than the chart
  const sc = scale || {nit:0.6, maniac:1.7, fish:1.2, reg:1}[prof] || 0.85;
  if (sc === 1) return range;
  const share = rangeSharePct(range);
  const target = clamp(share * sc, 1, 100);
  const s = layered(ORDER_PUSH, [{a:'x', to:target}], 1.2);
  const m = {}; for (const h in s) m[h] = s[h].f.x || 0; return m;
}
function jamRangeOf(V, J, prof){
  const d = depthFor(J); let m = {}; let n = 0;
  if (J <= 10.5 && typeof NASH_PF !== 'undefined' && V !== 'BB'){ const x = nashFreqs('jam', V, J); if (x){ m = x; n = Object.values(m).reduce((a, b) => a + b, 0); } }
  if (n < 1 && d){
    const B = bookStrat('rfi', d, V);
    for (const h in B.strat){ m[h] = B.strat[h].f.jam || 0; n += m[h]; }
  }
  if (n < 1){
    const jr = clamp(JAM_RANGE[V] * Math.pow(10 / J, 0.6), 3, 70);
    const s = layered(ORDER_PUSH, [{a:'x', to:jr}], 1.4);
    for (const h in s) m[h] = s[h].f.x || 0;
  }
  return profScale(m, prof);
}
function rejamRangeOf(V, H, J, prof){
  const d = depthFor(J); const m = {}; let n = 0;
  if (d && V !== H){
    const B = bookStrat('vs', d, V, H);   // the re-jammer is the "hero" of that chart, facing our open
    if (B) for (const h in B.strat){ m[h] = B.strat[h].f.jam || 0; n += m[h]; }
  }
  if (n < 1){
    const pct = clamp((8 + 1.2 * pIdx(V) + (V === 'BB' || V === 'SB' ? 3 : 0)) * Math.pow(20 / J, 0.4), 4, 40);
    const s = layered(ORDER_PUSH, [{a:'x', to:pct}], 1.4);
    for (const h in s) m[h] = s[h].f.x || 0;
  }
  return profScale(m, prof);
}
// how wide the micro pool calls an 8bb jam from the big blind, by jammer seat (wider than equilibrium)
const CALL_BASE = {UTG:18, UTG1:20, UTG2:22, HJ:25, CO:30, BU:38, SB:48};
function callRangeVsJam(jammer, caller, E, rp, prof){
  // solved equilibrium calls up to 25bb, then ICM pressure and player type
  if (E <= 25 && typeof NASH_PF !== 'undefined'){
    const st = nashStrat('call', `${caller}>${jammer}`, Math.max(3, E), 'x');
    if (st){
      if (rp > 0.02) tighten(st, ['x'], Math.min(0.8, rp), ORDER_VALUE);
      const pf = {fish:0.4, maniac:0.5, nit:-0.4}[prof] || 0;
      if (pf < 0) tighten(st, ['x'], -pf, ORDER_VALUE); else if (pf > 0) loosen(st, ['fold','x'], pf);
      const m = {}; for (const h in st) m[h] = st[h].f.x || 0; return m;
    }
  }
  let pct = CALL_BASE[jammer] * Math.pow(8 / Math.max(3, E), 1.15);
  if (caller === 'SB') pct *= 0.6; else if (caller !== 'BB') pct *= 0.45;
  pct *= (1 - rp) * ({fish:1.4, maniac:1.5, nit:0.6}[prof] || 1);
  pct = clamp(pct, 1.5, 70);
  const s = layered(ORDER_VALUE, [{a:'x', to:pct}], 1.2);
  const m = {}; for (const h in s) m[h] = s[h].f.x || 0; return m;
}

/* build an engine strategy from a per-hand decision */
function mathStrat(decide, elig, act){
  const strat = {};
  for (const h of ORDER_OPEN){
    const w = elig ? (elig[h] || 0) : 1;
    if (w <= 0.001){ strat[h] = {w:0, f:{}}; continue; }
    const {x, near} = decide(h);
    strat[h] = {w, f:{[act]:x, fold:1 - x}, near};
  }
  return strat;
}
const band = (v, lo, width) => clamp((v - lo) / width + 0.5, 0, 1);

/* outcome stacks -> value for hero (index 0) */
function valueFn(c){
  if (!c.icm) return s => s[0];
  return s => icmEV(s, c.pay)[0];
}

/* ---- calling an all-in (first-in jam, or a re-jam over your open) ---- */
function tourneyCall(b, sp){
  const c = ctxDefaults(sp.ctx, sp.avg || sp.stack);
  const H = sp.hero, V = sp.vill, S = sp.stack;
  const reJam = sp.scen === 'ojam';
  const J = sp.jam || sp.vstack || S;
  const E = Math.min(S, J);
  const heroIn = reJam ? (sp.open || 2.2) : posted(H) + (H === 'BB' ? 1 : 0);
  // chips in the pot from players outside the all-in: the blinds they posted plus the BB ante.
  // (When hero is the BB, hero's blind and the ante are already in heroIn.)
  const deadOthers = reJam
    ? 1 + (H !== 'SB' && V !== 'SB' ? 0.5 : 0) + (H !== 'BB' && V !== 'BB' ? 1 : 0)
    : (H !== 'SB' && V !== 'SB' ? 0.5 : 0) + (H !== 'BB' && V !== 'BB' ? 2 : 0);
  const B = bountyBB(c) * (S >= J ? 1 : 0);
  const others = c.othersUsed.slice();
  const stacks = (h, v) => [h, v, ...others];
  const val = valueFn(c);
  const vFold = val(stacks(S - heroIn, J + heroIn + deadOthers));
  const vWin = val(stacks(S + E + deadOthers + B, J - E));
  const vLose = val(stacks(S - E, J + E + deadOthers));
  const callAmt = E - heroIn, potAfter = 2 * E + deadOthers;
  const reqChip = callAmt / (potAfter + bountyBB(c) * (S >= J ? 1 : 0));
  const reqChipNoB = callAmt / potAfter;
  let req = (vFold - vLose) / Math.max(1e-9, vWin - vLose);
  const behind = reJam ? 0 : POS.slice(pIdx(H) + 1).length;
  req = clamp(req + 0.012 * behind, 0.02, 0.98);
  const vr = reJam ? rejamRangeOf(V, H, J, sp.prof) : jamRangeOf(V, J, sp.prof);
  const elig = reJam ? openRangeMap(H, S) : null;
  const strat = mathStrat(h => { const e = eqVsRange(h, vr); return {x:band(e, req, 0.02), near:Math.abs(e - req) < 0.05, e}; }, elig, 'call');
  const callShare = rangeShare(strat, ['call']) * 100;
  const parts = [];
  parts.push(`${V} ${reJam ? 're-jams' : 'jams'} about ${Math.round(rangeSharePct(vr))}% of hands${sp.prof && sp.prof !== 'reg' ? ` (${PROFILES[sp.prof].label.toLowerCase()} range)` : ''}.`);
  if (c.icm){
    const chipReq = Math.round(reqChip * 100), icmReq = Math.round(req * 100);
    parts.push(`ChipEV needs ${chipReq}%, ICM needs ${icmReq}% (risk premium +${Math.max(0, icmReq - chipReq)}%).`);
  } else parts.push(`You need ${Math.round(req * 100)}% equity (${r1(callAmt)}bb to win ${r1(potAfter)}bb${B ? ` + a ${r1(B)}bb bounty` : ''}).`);
  if (B && !c.icm) parts.push(`Without the bounty you'd need ${Math.round(reqChipNoB * 100)}%.`);
  if (!B && c.pko && S < J) parts.push(`You don't cover them, so no bounty for you.`);
  parts.push(`Call about ${Math.round(callShare)}% of hands${reJam ? ' you opened' : ''}.`);
  if (behind) parts.push(`${behind} still to act behind you: slightly tighter.`);
  const out = Object.assign({}, b, {strat:finalize(strat, ['call','fold']), math:true, chart:null,
    lesson:parts.join(' '), mathInfo:{req, reqChip, B, vr, kind:'call'}});
  out.handNote = p => { const e = eqVsRange(p.hand, vr); return `${p.hand} has ${Math.round(e * 100)}% against that range; you need ${Math.round(req * 100)}%.`; };
  return out;
}

/* ---- jamming first in (short stacks) ----
   Callers respond to your jam range (iterated best responses, so ranges settle near equilibrium),
   then lean the way the pool / profile deviates: the micro pool calls a little too wide. */
const CALL_LEAN = {fish:-0.06, maniac:-0.08, nit:0.06, reg:0};
function tourneyPush(b, sp){
  const c = ctxDefaults(sp.ctx, sp.avg || sp.stack);
  const H = sp.hero, S = sp.stack;
  const callers = POS.slice(pIdx(H) + 1);
  const avg = sp.avg || S;
  const heroPost = posted(H);
  const deadAll = 2.5; // SB + BB + BB ante
  const others = c.othersUsed.slice();
  const B = bountyBB(c);
  const vStack = avg, E = Math.min(S, vStack);
  const lean = sp.prof ? (CALL_LEAN[sp.prof] || 0) : -0.03;
  const V = (stacks, who) => c.icm ? icmEV(stacks, c.pay)[who] : stacks[who];
  // stacks: [hero, caller, ...others]
  const vFold = V([S - heroPost, vStack, ...others], 0);
  const vSteal = V([S - heroPost + deadAll, vStack, ...others], 0);
  const br = callers.map(cp => {
    const cIn = posted(cp) + (cp === 'BB' ? 1 : 0);
    const deadX = deadAll - heroPost - cIn;
    const heroWin = [S + E + deadX + (S >= vStack ? B : 0), vStack - E, ...others];
    const heroLose = [S - E, vStack + E + deadX + (vStack >= S ? B : 0), ...others];
    const cFold = [S - heroPost + deadAll, vStack - cIn, ...others];
    // the caller's own price (chipEV or ICM), from their seat
    const cw = V(heroLose, 1), cl = V(heroWin, 1), cf = V(cFold, 1);
    const reqC = clamp((cf - cl) / Math.max(1e-9, cw - cl) + lean, 0.05, 0.95);
    return {cp, reqC, win:V(heroWin, 0), lose:V(heroLose, 0), range:{}};
  });
  // start from the chart's jam range, then iterate
  let R = {}; { const d = depthFor(S); const Bk = d ? bookStrat('rfi', d, H) : null;
    for (const h of ORDER_OPEN) R[h] = Bk ? (Bk.strat[h].f.jam || Bk.strat[h].f.raise || 0) : 0.3; }
  let pNo = 1;
  for (let it = 0; it < 6; it++){
    for (const x of br){ const m = {}; for (const h of ORDER_OPEN) m[h] = band(eqVsRange(h, R), x.reqC, 0.03); x.range = m; x.freq = rangeSharePct(m) / 100; }
    pNo = 1; for (const x of br){ x.p = pNo * x.freq; pNo *= 1 - x.freq; }
    const nR = {};
    for (const h of ORDER_OPEN){
      let ev = pNo * vSteal; for (const x of br){ const e = eqVsRange(h, x.range); ev += x.p * (e * x.win + (1 - e) * x.lose); }
      nR[h] = band((ev - vFold) / Math.max(1e-9, Math.abs(vSteal - vFold)), 0, 0.12);
    }
    for (const h of ORDER_OPEN) R[h] = it ? 0.5 * R[h] + 0.5 * nR[h] : nR[h];
  }
  const strat = {}; for (const h of ORDER_OPEN){ const x = R[h]; strat[h] = {w:1, f:{jam:x, fold:1 - x}, near:x > 0.05 && x < 0.95}; }
  const share = rangeShare(strat, ['jam']) * 100;
  const bb = br.find(x => x.cp === 'BB');
  const parts = [`Everyone folds about ${Math.round(pNo * 100)}% of the time.`];
  if (bb) parts.push(`The BB calls about ${Math.round(bb.freq * 100)}%${sp.prof && sp.prof !== 'reg' ? ` (${PROFILES[sp.prof].label.toLowerCase()})` : ''}.`);
  parts.push(c.icm ? `Under ICM, jam about ${Math.round(share)}% of hands.` : `Jam about ${Math.round(share)}% of hands.`);
  if (B) parts.push(`Bounties add ~${r1(B)}bb when you get called and win.`);
  return Object.assign({}, b, {strat:finalize(strat, ['jam','fold']), actions:[{k:'fold'},{k:'jam', size:`${r1(S)}bb`}], math:true, chart:null,
    lesson:parts.join(' '), mathInfo:{kind:'push', fe:pNo}});
}

function applyTourney(b, sp){
  const c = sp.ctx; if (!c || !(c.icm || c.pko)) return null;
  if (sp.scen === 'jam' && !sp.callers) return tourneyCall(b, sp);
  if (sp.scen === 'ojam') return tourneyCall(b, sp);
  if (sp.scen === 'rfi' && sp.stack <= 12.5) return tourneyPush(b, sp);
  return null;
}
