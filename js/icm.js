/* ================= TOURNAMENT MATHS: ICM + bounties =================
   - icmEV: Malmuth-Harville ICM ($ equity of each stack for a payout list)
   - eqVsRange: preflop all-in equity of a hand class vs a weighted range (EQ169 table)
   - all-in decisions (call a jam, call a re-jam, push short) solved exactly
     against an estimated villain range, in chips (chipEV), $ (ICM) and with bounties (PKO).
   Villain ranges are estimates (chart ranges adjusted for the villain profile). */

const EQ_IX = (() => { const m = {}; EQ169_CLS.forEach((h, i) => { m[h] = i; }); return m; })();
const eqHH = (a, b) => EQ169[EQ_IX[a] * 169 + EQ_IX[b]] / 65535;
const EQ_CMB = EQ169_CLS.map(h => combos(h));
function eqVsRange(hand, range){
  const i = EQ_IX[hand] * 169; let s = 0, w = 0;
  for (const h in range){
    const f = range[h]; if (!(f > 0.0005)) continue;
    const j = EQ_IX[h]; const c = EQ_CMB[j] * f; s += EQ169[i + j] * c; w += c;
  }
  return w > 0 ? s / w / 65535 : 0.5;
}
// fast typed versions for the solvers: ranges as Float64Array(169) of frequencies in EQ169 order
const toArr = r => { const a = new Float64Array(169); for (const h in r){ const j = EQ_IX[h]; if (j != null) a[j] = r[h] || 0; } return a; };
const toMap = a => { const m = {}; EQ169_CLS.forEach((h, j) => { m[h] = a[j]; }); return m; };
function eqAll(fr){   // equity of every hand class against the range fr
  const out = new Float64Array(169); let w = 0; const wt = new Float64Array(169);
  for (let j = 0; j < 169; j++){ const f = fr[j]; if (f > 0.0005){ wt[j] = EQ_CMB[j] * f; w += wt[j]; } }
  if (!(w > 0)){ out.fill(0.5); return out; }
  for (let i = 0; i < 169; i++){ const b = i * 169; let s = 0; for (let j = 0; j < 169; j++){ const c = wt[j]; if (c) s += EQ169[b + j] * c; } out[i] = s / w / 65535; }
  return out;
}
const shareArr = a => { let c = 0; for (let j = 0; j < 169; j++) c += EQ_CMB[j] * a[j]; return c / 13.26; };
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
  // forward Malmuth-Harville: prob[mask] = chance that exactly the players in mask are still
  // unplaced; places are handed out from 1st down. Supersets have larger mask values, so a
  // descending sweep sees every state after all the states that lead to it.
  let paid = 0; for (let k = 0; k < m; k++) if (P[k] > 0) paid = k + 1;
  const size = 1 << m, full = size - 1;
  const tot = new Float64Array(size), cnt = new Uint8Array(size), prob = new Float64Array(size);
  for (let mask = 1; mask < size; mask++){ const low = mask & -mask; const j = 31 - Math.clz32(low); tot[mask] = tot[mask ^ low] + st[j]; cnt[mask] = cnt[mask ^ low] + 1; }
  const out = new Float64Array(m);
  prob[full] = 1;
  for (let mask = full; mask > 0; mask--){
    const pr = prob[mask]; if (!(pr > 0)) continue;
    const place = m - cnt[mask]; if (place >= paid) continue;
    const t = tot[mask], pay = P[place];
    for (let j = 0; j < m; j++){
      if (!(mask >> j & 1)) continue;
      const q = pr * st[j] / t;
      out[j] += q * pay;
      if (cnt[mask] > 1) prob[mask ^ (1 << j)] += q;
    }
  }
  alive.forEach((i, k) => { ev[i] = out[k]; });
  return ev;
}

/* payout presets: shares of what is left to win (only relative sizes matter).
   Field-size models collapse the rest of the field into a 10-12 player table whose payouts give
   the same pressure (bubble factor) a real stage gives: big fields play like a satellite on the
   bubble (flat early pay jumps), small fields are steeper (the big money is close). */
const PAY_PRESETS = {
  ft9:{label:'Final table (9 left)', n:9, pay:[25, 17.5, 12.5, 9.5, 7.5, 6, 5, 4, 3]},
  ftb:{label:'Final table bubble (10 left, 9 paid)', n:10, pay:[25, 17.5, 12.5, 9.5, 7.5, 6, 5, 4, 3]},
  ft6:{label:'6 left at the final table', n:6, pay:[25, 17.5, 12.5, 9.5, 7.5, 6]},
  hu3:{label:'3 left', n:3, pay:[25, 17.5, 12.5]},
  bub:{label:'Money bubble, medium field', n:10, pay:[20, 10, 6, 4, 2.8, 2, 1.5, 1.15, 1]},
  bubS:{label:'Money bubble, small field (big money is close)', n:10, pay:[40, 20, 10, 6, 3.8, 2.5, 1.7, 1.2, 1]},
  bubL:{label:'Money bubble, big field (satellite-like)', n:10, pay:[10, 6, 4, 3, 2.2, 1.7, 1.35, 1.12, 1]},
  near:{label:'Near the bubble', n:12, pay:[14, 7, 4, 2.6, 1.9, 1.45, 1.2, 1.07, 1]},
  itm:{label:'Just in the money', n:10, pay:[4, 2.6, 2, 1.6, 1.35, 1.2, 1.1, 1.05, 1.02, 1]},
  day2:{label:'Deep in the money', n:10, pay:[10, 6, 4, 3, 2.3, 1.8, 1.5, 1.25, 1.1, 1]},
  sng:{label:'9-max SNG (3 paid)', n:9, pay:[50, 30, 20]}
};
// which model a stage uses when no payout model was set (entrants: field size, left: players left)
const ICM_STAGES = ['late','bubble','itm','day2','ft'];
function stagePreset(stage, entrants, left){
  if (stage === 'bubble') return !entrants ? 'bub' : entrants <= 300 ? 'bubS' : entrants >= 3000 ? 'bubL' : 'bub';
  if (stage === 'ft') return !left ? 'ft9' : left >= 10 ? 'ftb' : left >= 7 ? 'ft9' : left >= 4 ? 'ft6' : 'hu3';
  return ({late:'near', itm:'itm', day2:'day2'})[stage] || null;
}
// a realistic spread of other stacks around the average (short stacks matter for ICM)
const SPREAD = [0.3, 1.6, 0.6, 1.1, 2.2, 0.85, 1.3, 0.45, 1, 1.8];
const spreadAround = (avg, k) => Array.from({length:k}, (_, i) => r1(avg * SPREAD[i % SPREAD.length]));

/* Tournament context, shared by Spot review and the trainer:
   {icm:bool, preset, n, others:[stacks in bb], pko:bool, buyin, bounty, startBB} */
function ctxDefaults(c, avg){
  const x = Object.assign({icm:false, preset:'ftb', pko:false, buyin:10, bounty:5, startBB:50}, c || {});
  const P = PAY_PRESETS[x.preset] || PAY_PRESETS.ftb;
  x.n = P.n; x.pay = P.pay;
  const need = Math.max(0, x.n - 2);
  const others = (x.others || []).filter(v => v > 0).slice(0, need);
  const fill = spreadAround(avg, need);
  for (let i = others.length; i < need; i++) others.push(fill[i]);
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
  let vr = reJam ? rejamRangeOf(V, H, J, sp.prof) : jamRangeOf(V, J, sp.prof);
  // under ICM a first-in jammer also feels the pressure: solve their jam with their stack and the
  // table behind them (you included), then blend with the chipEV range — real players adjust only
  // part of the way.
  let icmJam = false;
  if (c.icm && !reJam && J <= 12.5 && pIdx(V) < pIdx(H)){
    const seats = POS.slice(pIdx(V) + 1);
    const pool = c.othersUsed.slice(), oth = [];
    for (const p of seats) oth.push(p === H ? S : (pool.length ? pool.shift() : (sp.avg || S)));
    while (oth.length < c.othersUsed.length) oth.push(pool.length ? pool.shift() : (sp.avg || S));
    try {
      const pb = tourneyPush({}, {scen:'rfi', hero:V, stack:J, avg:sp.avg || S, prof:null, ctx:Object.assign({}, sp.ctx, {others:oth.slice(0, c.othersUsed.length), pko:false})});
      const m = {}; for (const h in vr) m[h] = vr[h];
      for (const h in pb.strat){ const x = pb.strat[h].f.jam || 0; m[h] = 0.5 * (m[h] || 0) + 0.5 * x; }
      vr = sp.prof ? profScale(m, sp.prof) : m; icmJam = true;
    } catch (e){ /* keep the chipEV range */ }
  }
  const elig = reJam ? openRangeMap(H, S) : null;
  const strat = mathStrat(h => { const e = eqVsRange(h, vr); return {x:band(e, req, 0.02), near:Math.abs(e - req) < 0.05, e}; }, elig, 'call');
  const callShare = rangeShare(strat, ['call']) * 100;
  const parts = [];
  parts.push(`${V} ${reJam ? 're-jams' : 'jams'} about ${Math.round(rangeSharePct(vr))}% of hands${sp.prof && sp.prof !== 'reg' ? ` (${PROFILES[sp.prof].label.toLowerCase()} range)` : ''}${icmJam ? ' (their ICM jam range, blended with what players usually jam)' : ''}.`);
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
   Every player behind gets a stack from the table (ICM depends on who covers whom), each calls
   with their own ICM price against your jam range, and the ranges are settled by fictitious play
   (average of best responses), so neither side is left over- or under-adjusted.
   The micro pool calls a little wider than the maths says. */
const CALL_LEAN = {fish:-0.06, maniac:-0.08, nit:0.06, reg:0};
function seatStack(c, i, avg){ return c.othersUsed[i] != null ? c.othersUsed[i] : avg; }
function tourneyPush(b, sp){
  const c = ctxDefaults(sp.ctx, sp.avg || sp.stack);
  const H = sp.hero, S = sp.stack;
  const callers = POS.slice(pIdx(H) + 1);
  const avg = sp.avg || S;
  const heroPost = posted(H);
  const deadAll = 2.5; // SB + BB + BB ante
  const others = c.othersUsed.slice();
  const Bty = bountyBB(c);
  const lean = sp.prof ? (CALL_LEAN[sp.prof] || 0) : -0.02;
  const V = (stacks, who) => c.icm ? icmEV(stacks, c.pay)[who] : stacks[who];
  // table: [hero, filler, ...others]; the caller in seat i sits at index 2+i
  const base = [S, avg, ...others];
  const at = (arr, i, v) => { const x = arr.slice(); x[i] = v; return x; };
  const fold0 = at(base, 0, S - heroPost);
  const vFold = V(fold0, 0);
  const vSteal = V(at(base, 0, S - heroPost + deadAll), 0);
  const br = callers.map((cp, i) => {
    const ix = i < others.length ? 2 + i : 1;
    const vStack = base[ix];
    const E = Math.min(S, vStack);
    const cIn = posted(cp) + (cp === 'BB' ? 1 : 0);
    const deadX = deadAll - heroPost - cIn;
    const heroWin = at(at(base, 0, S + E + deadX + (S >= vStack ? Bty : 0)), ix, vStack - E);
    const heroLose = at(at(base, 0, S - E), ix, vStack + E + deadX + (vStack >= S ? Bty : 0));
    const cFold = at(at(base, 0, S - heroPost + deadAll), ix, vStack - cIn);
    const cw = V(heroLose, ix), cl = V(heroWin, ix), cf = V(cFold, ix);
    const reqC = clamp((cf - cl) / Math.max(1e-9, cw - cl) + lean, 0.05, 0.95);
    return {cp, vStack, reqC, win:V(heroWin, 0), lose:V(heroLose, 0), range:{}};
  });
  let R0 = {}; { const d = depthFor(S); const Bk = d ? bookStrat('rfi', d, H) : null;
    for (const h of ORDER_OPEN) R0[h] = Bk ? (Bk.strat[h].f.jam || Bk.strat[h].f.raise || 0) : 0.3; }
  let Ra = toArr(R0);
  let pNo = 1;
  for (let it = 0; it < 40; it++){
    const eqR = eqAll(Ra);
    for (const x of br){ const m = new Float64Array(169); for (let j = 0; j < 169; j++) m[j] = band(eqR[j], x.reqC, 0.03); x.arr = m; x.freq = shareArr(m) / 100; x.eq = eqAll(m); }
    pNo = 1; for (const x of br){ x.p = pNo * x.freq; pNo *= 1 - x.freq; }
    const a = 1 / (it + 2);   // fictitious play: average the best responses so the ranges settle
    for (let j = 0; j < 169; j++){
      let ev = pNo * vSteal; for (const x of br){ const e = x.eq[j]; ev += x.p * (e * x.win + (1 - e) * x.lose); }
      const nr = band((ev - vFold) / Math.max(1e-9, Math.abs(vSteal - vFold)), 0, 0.12);
      Ra[j] = (1 - a) * Ra[j] + a * nr;
    }
  }
  const R = toMap(Ra);
  const strat = {}; for (const h of ORDER_OPEN){ const x = R[h]; strat[h] = {w:1, f:{jam:x, fold:1 - x}, near:x > 0.05 && x < 0.95}; }
  const share = rangeShare(strat, ['jam']) * 100;
  const bb = br.find(x => x.cp === 'BB');
  const big = br.filter(x => x.vStack > S).length;
  const parts = [`Everyone folds about ${Math.round(pNo * 100)}% of the time.`];
  if (bb) parts.push(`The BB (${r1(bb.vStack)}bb) calls about ${Math.round(bb.freq * 100)}%${sp.prof && sp.prof !== 'reg' ? ` (${PROFILES[sp.prof].label.toLowerCase()})` : ''}.`);
  if (c.icm) parts.push(big ? `${big} of ${br.length} players behind cover you, and stacks that can bust you call wider while you pay a big ICM price for busting.` : `Nobody behind covers you: they risk more than you, so they call tighter.`);
  parts.push(c.icm ? `Under ICM, jam about ${Math.round(share)}% of hands.` : `Jam about ${Math.round(share)}% of hands.`);
  if (Bty) parts.push(`Bounties add ~${r1(Bty)}bb when you get called and win.`);
  return Object.assign({}, b, {strat:finalize(strat, ['jam','fold']), actions:[{k:'fold'},{k:'jam', size:`${r1(S)}bb`}], math:true, chart:null,
    lesson:parts.join(' '), mathInfo:{kind:'push', fe:pNo}});
}

/* ---- re-jamming over an open (the resteal), up to ~22bb effective ----
   The most common bubble leak is re-jamming far too tight against big stacks that open wide:
   they open a lot but can only call a small part of it. We play the opener's open range (wider
   for a big stack under ICM pressure) and their ICM calling range, plus anyone still behind,
   and settle the ranges like the push solver. The chart's flat calls are kept for hands that
   should not jam. */
function tourneyResteal(b, sp){
  if ((sp.callers || 0) > 0 || !b.strat || !b.actions.some(a => a.k === 'jam')) return null;
  const c = ctxDefaults(sp.ctx, sp.avg || sp.stack);
  const H = sp.hero, Vp = sp.vill, S = sp.stack, avg = sp.avg || S;
  const O = sp.vstack || avg, open = sp.open || 2.2;
  const E = Math.min(S, O);
  if (E > 22.5 || E < 4) return null;
  const others = c.othersUsed.slice();
  const Bty = bountyBB(c);
  const V = (stacks, who) => c.icm ? icmEV(stacks, c.pay)[who] : stacks[who];
  const heroIn = posted(H) + (H === 'BB' ? 1 : 0);
  // money in the middle from players outside: blinds they posted + the BB ante
  const deadOut = (H !== 'SB' && Vp !== 'SB' ? 0.5 : 0) + (H !== 'BB' && Vp !== 'BB' ? 2 : 0);
  // table: [hero, opener, ...others]; players behind hero (still to act) take seats from others
  const base = [S, O, ...others];
  const at = (arr, i, v) => { const x = arr.slice(); x[i] = v; return x; };
  const two = (h, o) => at(at(base, 0, h), 1, o);
  const vFold = V(two(S - heroIn, O + heroIn + deadOut), 0);
  const steal = two(S + open + deadOut, O - open);
  const vSteal = V(steal, 0);
  // opener's open range: chart, wider when a big stack can lean on medium stacks under ICM
  let OR = openRangeMap(Vp, O);
  const bigOpener = c.icm && O >= 1.5 * avg && O > S;
  if (bigOpener){ const st = {}; for (const h of ORDER_OPEN) st[h] = {w:1, f:{x:OR[h] || 0, fold:1 - (OR[h] || 0)}}; loosen(st, ['fold','x'], 0.45); OR = {}; for (const h in st) OR[h] = st[h].f.x; }
  if (sp.prof){ OR = profScale(OR, sp.prof, {nit:0.7, maniac:1.5, fish:1.3, reg:1}[sp.prof] || 1); }
  // opener's ICM price to call the jam
  const oWin = two(S - E, O + E + deadOut + (O >= S ? Bty : 0));
  const oLose = two(S + E + deadOut + (S >= O ? Bty : 0), O - E);
  const ow = V(oWin, 1), ol = V(oLose, 1), of = V(steal, 1);
  const lean = sp.prof ? (CALL_LEAN[sp.prof] || 0) : 0;
  const reqO = clamp((of - ol) / Math.max(1e-9, ow - ol) + lean, 0.05, 0.95);
  const heroWinO = V(oLose, 0), heroLoseO = V(oWin, 0);
  // players behind the hero (they act before the opener can call)
  const behind = POS.slice(pIdx(H) + 1).filter(p => p !== Vp);
  const bh = behind.map((cp, i) => {
    const ix = i < others.length ? 2 + i : 1;
    const st = base[ix], Ex = Math.min(S, st), cIn = posted(cp) + (cp === 'BB' ? 1 : 0);
    const D = open - posted(Vp) + 2.5 - heroIn - cIn;   // dead money if the opener then folds
    const hw = at(at(base, 0, S + Ex + D + (S >= st ? Bty : 0)), ix, st - Ex);
    const hl = at(at(base, 0, S - Ex), ix, st + Ex + D + (st >= S ? Bty : 0));
    const cf = at(at(base, 0, S + open + deadOut), ix, st - cIn);
    const cw = V(hl, ix), cl = V(hw, ix), cfv = V(cf, ix);
    const reqC = clamp((cfv - cl) / Math.max(1e-9, cw - cl) + (sp.prof ? 0 : -0.01), 0.05, 0.95);
    // if the opener calls as well it is three-way: their stack is live, not dead money
    const Eo = Math.min(S, O), Em = Math.max(Ex, Eo), D3 = Math.max(0, D - (open - posted(Vp)));
    const hw3 = at(at(at(base, 0, S + Ex + Eo + D3), ix, st - Ex), 1, O - Eo);
    const hl3 = at(at(at(base, 0, S - Em), ix, st + (st >= O ? Ex + Eo + D3 : 0)), 1, O + (O > st ? Ex + Eo + D3 : 0));
    return {cp, st, reqC, win:V(hw, 0), lose:V(hl, 0), win3:V(hw3, 0), lose3:V(hl3, 0), range:{}};
  });
  // What they call with is set against the re-jam range they EXPECT (a standard chart range), not
  // against our exploit: in practice openers and blinds do not widen their calls when you widen
  // your re-jams, which is exactly why wide re-jams print on bubbles.
  const R0 = {}; { const d = depthFor(E); const Bk = d && Vp !== H ? bookStrat('vs', d, H, Vp) : null;
    for (const h of ORDER_OPEN){ const f = Bk && Bk.strat[h] ? Bk.strat[h].f : (b.strat[h] && b.strat[h].f); R0[h] = f ? (f.jam || 0) : 0; } }
  if (rangeSharePct(R0) < 4){ const s0 = layered(ORDER_PUSH, [{a:'x', to:12}], 1.3); for (const h in s0) R0[h] = s0[h].f.x || 0; }
  const mix = (sp.adapt != null ? sp.adapt : 0.4);   // how much they adjust toward our real range
  const R0a = toArr(R0), ORa = toArr(OR);
  let Ra = Float64Array.from(R0a), fO = 1, pNo = 1;
  const callA = new Float64Array(169), evJ = new Float64Array(169), brJ = new Float64Array(169);
  for (let it = 0; it < 36; it++){
    const Rv = new Float64Array(169); for (let j = 0; j < 169; j++) Rv[j] = (1 - mix) * R0a[j] + mix * Ra[j];
    const eqV = eqAll(Rv);
    for (const x of bh){ const m = new Float64Array(169); for (let j = 0; j < 169; j++) m[j] = band(eqV[j], x.reqC, 0.03); x.freq = shareArr(m) / 100; x.eq = eqAll(m); }
    pNo = 1; for (const x of bh){ x.p = pNo * x.freq; pNo *= 1 - x.freq; }
    let inOpen = 0, inCall = 0;
    for (let j = 0; j < 169; j++){ const o = ORa[j]; callA[j] = o > 0 ? o * band(eqV[j], reqO, 0.03) : 0; inOpen += o * EQ_CMB[j]; inCall += callA[j] * EQ_CMB[j]; }
    fO = inOpen > 0 ? 1 - inCall / inOpen : 1;
    const eqO = eqAll(callA);
    const qO = open >= 0.45 * O ? 1 : 1 - fO;   // a pot-committed opener never folds after a caller
    const a = 1 / (it + 2);
    for (let j = 0; j < 169; j++){
      // a caller behind you: the opener then calls too when committed (or as often as they call a jam)
      let ev = 0; for (const x of bh){
        const e = x.eq[j], e3 = Math.min(e, eqO[j], 1.3 * e * eqO[j]);
        ev += x.p * ((1 - qO) * (e * x.win + (1 - e) * x.lose) + qO * (e3 * x.win3 + (1 - e3) * x.lose3));
      }
      const e = eqO[j];
      ev += pNo * (fO * vSteal + (1 - fO) * (e * heroWinO + (1 - e) * heroLoseO));
      evJ[j] = ev;
      const nr = band((ev - vFold) / Math.max(1e-9, Math.abs(vSteal - vFold)), 0, 0.12);
      brJ[j] = nr;
      Ra[j] = (1 - a) * Ra[j] + a * nr;
    }
  }
  // show the best response to how they actually end up playing (not the running average)
  const R = toMap(brJ);
  // Jam vs flat: a flat keeps the chart's call when it is worth more than the jam. Flat EV (chips,
  // relative to folding) ~ equity vs the open range x realization x pot - what it costs; the jam's
  // $ gain is turned into chips with the local value of a chip (steal gain / chips stolen).
  const stealChips = open + deadOut + heroIn - (H === 'BB' ? 1 : 0) * 0;
  const slope = Math.max(1e-9, (vSteal - vFold) / Math.max(0.5, open + deadOut + heroIn));
  const eqOpen = eqAll(ORa);
  const real = H === 'BB' ? 0.7 : H === 'SB' ? 0.62 : 0.85;
  const potCall = 2 * open + deadOut + (H === 'BB' ? 1 : 0);
  const flatEV = j => (eqOpen[j] * real * potCall - open + posted(H)) * (c.icm ? 0.85 : 1);
  const jamEV = j => (evJ[j] - vFold) / slope;
  // merge into the chart: jam where the maths says so; the chart's flats stay for the rest
  const keys = b.actions.map(a => a.k);
  const strat = {};
  for (const h in b.strat){
    const e = b.strat[h]; if (!e || !e.f || !(e.w > 0)){ strat[h] = e; continue; }
    const f = Object.assign({}, e.f);
    const rest = 1 - (f.jam || 0);
    const callish = keys.filter(k => k !== 'jam' && k !== 'fold').reduce((t, k) => t + (f[k] || 0), 0);
    let j = R[h] || 0;
    if (callish > 0.3 && f.call > 0.3){ const ix = EQ_IX[h]; if (flatEV(ix) >= jamEV(ix)) j = Math.min(j, f.jam || 0); }
    const nf = {}; keys.forEach(k => { nf[k] = 0; });
    nf.jam = j;
    const left = 1 - j;
    if (callish > 0.001 && rest > 0.001) keys.filter(k => k !== 'jam' && k !== 'fold').forEach(k => { nf[k] = left * (f[k] || 0) / rest; });
    const used = keys.reduce((t, k) => t + nf[k], 0);
    nf.fold = Math.max(0, 1 - used);
    strat[h] = {w:e.w, f:nf, near:e.near || (j > 0.05 && j < 0.95)};
  }
  const share = rangeShare(strat, ['jam']) * 100;
  const openPct = Math.round(rangeSharePct(OR)), callPct = Math.round((1 - fO) * openPct);
  const parts = [`The ${Vp} (${r1(O)}bb) opens about ${openPct}%${bigOpener ? ' (a big stack leaning on the table)' : ''} but can only call your jam with about ${callPct}% of hands${c.icm ? ` — under ICM they need ${Math.round(reqO * 100)}% equity` : ''}.`];
  parts.push(`They fold about ${Math.round(fO * 100)}% of the time.`);
  if (bh.length) parts.push(`${bh.map(x => x.cp).join(' and ')} still to act behind you.`);
  parts.push(`Re-jam about ${Math.round(share)}% of hands.`);
  if (Bty && S >= O) parts.push(`Their bounty (~${r1(Bty)}bb) is yours if you win.`);
  return Object.assign({}, b, {strat:finalize(strat, keys), math:true, chart:null,
    lesson:`${parts.join(' ')} ${b.lesson ? 'Chart flats kept for the rest.' : ''}`.trim(), mathInfo:{kind:'resteal', fe:fO * pNo, reqO}});
}

function applyTourney(b, sp){
  const c = sp.ctx; if (!c || !(c.icm || c.pko)) return null;
  if (sp.scen === 'jam' && !sp.callers) return tourneyCall(b, sp);
  if (sp.scen === 'ojam') return tourneyCall(b, sp);
  if (sp.scen === 'rfi' && sp.stack <= 12.5) return tourneyPush(b, sp);
  if (sp.scen === 'open') return tourneyResteal(b, sp);
  return null;
}
// a stage past the early levels means ICM: give all-in spots a payout model if none was set
function stageCtx(sp){
  if (!ICM_STAGES.includes(sp.stage)) return sp.ctx;
  const c = sp.ctx || {};
  if (c.icm) return c;
  const allIn = sp.scen === 'jam' || sp.scen === 'ojam' || (sp.scen === 'rfi' && sp.stack <= 12.5) || (sp.scen === 'open' && Math.min(sp.stack, sp.vstack || sp.stack) <= 22.5);
  if (!allIn) return sp.ctx;
  return Object.assign({}, c, {icm:true, preset:stagePreset(sp.stage, sp.entrants, sp.left)});
}
