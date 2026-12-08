/* ================= VILLAIN PROFILES =================
   Exploit layer on top of the charts. The profile describes the player you are
   playing against in this spot (the opener, the 3-bettor, the jammer, the limper,
   the players behind you when you open, or your postflop opponent).
   Each profile shifts the chart answer in the direction that exploits that player. */
const PROFILES = {
  reg:{label:'Reg', icon:'🎯', blurb:'Solid regular: plays close to the charts.'},
  fish:{label:'Fish', icon:'🐟', blurb:'Loose-passive: calls too much, rarely bluffs, plays any suited or any ace.'},
  nit:{label:'Nit', icon:'🪨', blurb:'Very tight: opens, 3-bets and jams only strong hands; folds too much.'},
  maniac:{label:'Maniac', icon:'🔥', blurb:'Hyper-aggressive: opens, 3-bets and jams far too wide; bluffs a lot.'}
};
const PROF_IDS = ['fish','nit','maniac','reg'];

/* ---- range transforms (work on the engine's {hand:{w,f}} strategies) ---- */
function actCombos(strat, acts){ let t = 0; for (const h in strat){ const e = strat[h]; if (e.f && e.w) for (const a of acts) t += (e.f[a] || 0) * combos(h) * e.w; } return t; }
// move folded hands into `act`, best hands first, adding `frac` of the current `act` combos (or of `base` combos)
function widen(strat, act, frac, order, base){
  let need = (base != null ? base : actCombos(strat, [act])) * frac;
  if (need <= 0.01) return;
  for (const h of order){
    const e = strat[h]; if (!e || !e.f || !e.w) continue;
    const fo = e.f.fold || 0; if (fo <= 0.001) continue;
    const c = combos(h) * e.w, take = Math.min(fo * c, need);
    e.f.fold = fo - take / c; e.f[act] = (e.f[act] || 0) + take / c; need -= take; e.near = true;
    if (need <= 0.01) break;
  }
}
// move part of `from` into `to`: strongest combos first (top=true) or weakest first
function shift(strat, from, to, frac, order, top){
  let need = actCombos(strat, [from]) * frac;
  const list = top ? order : order.slice().reverse();
  for (const h of list){
    if (need <= 0.01) break;
    const e = strat[h]; if (!e || !e.f || !e.w) continue;
    const v = e.f[from] || 0; if (v <= 0.001) continue;
    const c = combos(h) * e.w, take = Math.min(v * c, need);
    e.f[from] = v - take / c; e.f[to] = (e.f[to] || 0) + take / c; need -= take; e.near = true;
  }
}
const PROF_NOTE = {
  RFI:{fish:'Fish behind call too wide: open a bit wider with hands that make strong pairs.',
       nit:'Nits behind fold too much: steal wider.',
       maniac:'Maniacs behind re-raise light: open tighter, with hands that can call it off.',
       reg:'Regs behind defend well: stick to the chart.'},
  'vs open':{fish:'Fish open wide and call 3-bets: 3-bet more for value, no bluffs; flat more.',
       nit:'Nit opens are strong: continue tighter, drop 3-bet bluffs.',
       maniac:'Maniacs open wide: defend wider and re-raise strong hands for value.',
       reg:'Reg opens are standard: stick to the chart.'},
  'vs 3-bet':{fish:'Fish 3-bets are usually strong: fold more, no 4-bet bluffs.',
       nit:'A nit 3-bet is QQ+/AK most of the time: fold almost everything else.',
       maniac:'Maniacs 3-bet light: continue wider, 4-bet or jam strong hands for value.',
       reg:'Reg 3-bets are balanced: stick to the chart.'},
  'vs jam':{fish:'Fish jam wider than they should: call a little wider.',
       nit:'Nits jam only strong hands: call much tighter.',
       maniac:'Maniacs jam far too wide: call much wider.',
       reg:'Regs jam close to correct ranges: stick to the chart.'},
  'vs limp':{fish:'Fish limp weak hands and call raises: iso-raise wider and bigger for value.',
       nit:'A nit limp can be a trap: iso-raise tighter.',
       maniac:'Maniacs limp-reraise: iso tighter, with hands you can continue with.',
       reg:'Reg limps are rare and often traps: iso tighter.'},
  bet:{fish:'Fish call too much: bet more thin value, bluff less.',
       nit:'Nits fold too much: bluff more, value-bet thinner less.',
       maniac:'Maniacs raise and bluff: check some strong hands and let them bet.',
       reg:'Reg: stick to the baseline.'},
  face:{fish:'Fish bet when they have it: fold more marginal hands.',
       nit:'Nit bets are value: fold more.',
       maniac:'Maniacs bluff a lot: call wider.',
       reg:'Reg: stick to the baseline.'}
};

function applyPreProfile(b, sp){
  const P = sp.prof, strat = b.strat, keys = b.actions.map(a => a.k);
  const cont = keys.filter(k => k !== 'fold' && k !== 'check');
  const has = k => keys.includes(k);
  const passiveKey = has('check') ? 'check' : 'fold';
  // the engine strategies use 'fold' for the passive option except BB vs limp, which uses 'check'
  if (passiveKey === 'check') for (const h in strat){ const e = strat[h]; if (e.f){ e.f.fold = (e.f.fold || 0) + (e.f.check || 0); e.f.check = 0; } }
  const kind = b.kind === 'vs re-jam' ? 'vs jam' : b.kind;
  const T = (acts, frac) => { for (const a of acts) tighten(strat, [a], frac, a === 'call' || a === 'limp' || a === 'raise' ? ORDER_OPEN : ORDER_VALUE); };
  if (kind === 'RFI'){
    const main = has('raise') ? 'raise' : 'jam';
    if (P === 'fish') widen(strat, main, 0.12, ORDER_VALUE);
    if (P === 'nit') widen(strat, main, 0.22, ORDER_OPEN);
    if (P === 'maniac') T(cont.filter(k => k !== 'limp'), 0.18);
  } else if (kind === 'vs open'){
    const big = has('3b') ? '3b' : has('jam') ? 'jam' : null;
    const flat = has('call') ? 'call' : big;
    if (P === 'nit'){ T(cont, 0.3); if (big) tighten(strat, [big], 0.2, ORDER_VALUE); }
    if (P === 'fish'){ if (big && has('call')){ shift(strat, big, 'call', 0.3, ORDER_VALUE, false); shift(strat, 'call', big, 0.18, ORDER_VALUE, true); } if (flat) widen(strat, flat, 0.12, ORDER_OPEN); }
    if (P === 'maniac'){ if (flat) widen(strat, flat, 0.25, ORDER_OPEN); if (big && has('call')) shift(strat, 'call', big, 0.12, ORDER_VALUE, true); }
  } else if (kind === 'vs 3-bet'){
    const big = has('jam') ? 'jam' : has('4b') ? '4b' : null;
    if (P === 'nit'){ T(cont, 0.35); if (has('4b')) shift(strat, '4b', has('call') ? 'call' : 'fold', 0.25, ORDER_VALUE, false); }
    if (P === 'fish'){ T(cont, 0.1); if (has('4b')) shift(strat, '4b', has('call') ? 'call' : 'fold', 0.25, ORDER_VALUE, false); }
    if (P === 'maniac'){ widen(strat, has('call') ? 'call' : big, 0.35, ORDER_VALUE); if (big && has('call')) shift(strat, 'call', big, 0.12, ORDER_VALUE, true); }
  } else if (kind === 'vs jam'){
    if (P === 'nit') T(['call'], 0.4);
    if (P === 'fish') widen(strat, 'call', 0.15, ORDER_VALUE);
    if (P === 'maniac') widen(strat, 'call', 0.5, ORDER_VALUE);
  } else if (kind === 'vs limp'){
    const iso = has('raise') ? 'raise' : 'jam';
    if (P === 'fish'){ widen(strat, iso, 0.25, ORDER_VALUE); if (has('call')) shift(strat, 'call', iso, 0.3, ORDER_VALUE, true); }
    if (P === 'nit' || P === 'reg') T([iso], P === 'nit' ? 0.2 : 0.1);
    if (P === 'maniac') T([iso], 0.15);
  }
  if (passiveKey === 'check') for (const h in strat){ const e = strat[h]; if (e.f){ e.f.check = (e.f.check || 0) + (e.f.fold || 0); e.f.fold = 0; } }
  return finalize(strat, keys);
}

// postflop: move frequency between actions per combo, using each combo's equity
function applyPostProfile(b, sp){
  const P = sp.prof, keys = b.keys || b.actions.map(a => a.k);
  const betting = keys.includes('check');
  const bets = keys.filter(k => k !== 'check' && k !== 'fold');
  const req = b.mathReq || 0.33;
  b.comboF.forEach(v => {
    const f = v.f, e = v.eq;
    const mv = (from, to, x) => { for (const a of from){ const t = (f[a] || 0) * x; f[a] -= t; f[to] = (f[to] || 0) + t; } };
    if (betting){
      if (P === 'fish'){ if (e < 0.45) mv(bets, 'check', 0.6); else if (e >= 0.55 && e < 0.75) { const t = (f.check || 0) * 0.4; f.check -= t; f[bets[0]] = (f[bets[0]] || 0) + t; } }
      if (P === 'nit'){ if (e < 0.4){ const t = (f.check || 0) * 0.3; f.check -= t; f[bets[0]] = (f[bets[0]] || 0) + t; } else if (e >= 0.55 && e < 0.7) mv(bets, 'check', 0.3); }
      if (P === 'maniac'){ if (e > 0.8) mv(bets, 'check', 0.25); else if (e < 0.4) mv(bets, 'check', 0.3); }
    } else {
      const go = keys.filter(k => k !== 'fold');
      if (P === 'nit' && e < 0.75) mv(go, 'fold', 0.6);
      if (P === 'fish' && e < 0.6) mv(go, 'fold', 0.25);
      if (P === 'maniac' && (f.fold || 0) > 0 && e >= 0.22){ const t = f.fold * 0.6; f.fold -= t; f.call = (f.call || 0) + t; }
    }
  });
  // rebuild the class view from the combos
  const cls = {};
  b.comboF.forEach((v, key) => {
    if (!v.inRange) return;
    const C = COMBOS[comboOf(cardId(key.slice(0, 2)), cardId(key.slice(2, 4)))];
    const c = cls[C.cls] || (cls[C.cls] = {w:0, f:{}});
    c.w += v.w; for (const k of keys) c.f[k] = (c.f[k] || 0) + v.w * (v.f[k] || 0);
  });
  for (const h in b.strat){ const c = cls[h]; if (!c || !b.strat[h].w) continue; const f = {}; for (const k of keys) f[k] = c.f[k] / c.w; b.strat[h].f = f; }
  finalize(b.strat, keys);
  const cs = {}; b.comboF.forEach((v, k) => { cs[k] = {w:v.w, f:{...v.f}}; }); finalize(cs, keys);
  b.comboF.forEach((v, k) => { v.f = cs[k].f; v.mixed = cs[k].mixed; });
  return b;
}

function applyProfile(b, sp){
  const P = sp.prof; if (!P || !PROFILES[P] || b.invalid) return b;
  const out = Object.assign({}, b);
  if (b.post){
    // postflop results hold Maps; copy the combo map so the cached baseline stays untouched
    out.comboF = new Map(); b.comboF.forEach((v, k) => out.comboF.set(k, {...v, f:{...v.f}}));
    out.strat = {}; for (const h in b.strat) out.strat[h] = {...b.strat[h], f:b.strat[h].f ? {...b.strat[h].f} : b.strat[h].f};
    applyPostProfile(out, sp);
    out.lesson = b.lesson + ' ' + PROF_NOTE[b.actions.some(a => a.k === 'check') ? 'bet' : 'face'][P];
  } else {
    out.strat = {}; for (const h in b.strat) out.strat[h] = {...b.strat[h], f:b.strat[h].f ? {...b.strat[h].f} : b.strat[h].f};
    applyPreProfile(out, sp);
    const kind = b.kind === 'vs re-jam' ? 'vs jam' : b.kind;
    const note = PROF_NOTE[kind] && PROF_NOTE[kind][P];
    if (note) out.lesson = b.lesson + ' ' + note;
  }
  out.prof = P;
  if (out.table){
    out.table = Object.assign({}, out.table, {prof:{type:P, seats:profSeats(b, sp)}});
  }
  return out;
}
// which seats the profile badge goes on
function profSeats(b, sp){
  if (b.post) return [sp.dec === 'cbet' || sp.dec === 'barrel' ? sp.cal : sp.agg];
  if (sp.scen === 'rfi') return POS.slice(pIdx(sp.hero) + 1).filter(p => p === 'SB' || p === 'BB' || p === 'BU').slice(-2);
  return sp.vill ? [sp.vill] : [];
}
