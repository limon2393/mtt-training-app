/* ================= POSTFLOP FROM YOUR HAND HISTORIES =================
   Finds the heads-up postflop decisions the postflop engine models and grades them:
     flop c-bet (you raised preflop)            -> p_cbet
     facing a flop c-bet (you called preflop)   -> p_vcbet  (fold / call / raise, i.e. check-raise out of position)
     turn barrel after flop bet-call            -> p_barrel
     facing a river bet after bet-call, bet-call -> p_rcall
   Single-raised and 3-bet pots only. Limped, 4-bet, multiway and preflop all-in pots are skipped. */

function parseStreets(h){
  const L = h.lines, committed = {}, put = {};
  for (const n in h.posts){
    const p = h.posts[n];
    committed[n] = (p['small blind'] || 0) + (p['big blind'] || 0) + (p.ante || 0);
    put[n] = (p['small blind'] || 0) + (p['big blind'] || 0);
  }
  const pot = () => Object.values(committed).reduce((a, b) => a + b, 0);
  const S = {pre:{acts:[]}}; let cur = S.pre, street = 'pre';
  for (let i = h.holeIdx + 1; i < L.length; i++){
    const l = L[i];
    const sm = l.match(/^\*\*\* (FLOP|TURN|RIVER) \*\*\*\s*(.*)$/);
    if (sm){
      street = sm[1].toLowerCase();
      const board = (sm[2].match(/[2-9TJQKA][shdc]/g) || []);
      cur = S[street] = {board, acts:[], pot:pot()};
      for (const n in put) put[n] = 0;
      continue;
    }
    if (/^\*\*\* (SHOW ?DOWN|SUMMARY)/.test(l)) break;
    const u = l.match(/^Uncalled bet \(([\d,.]+)\) returned to (.+)$/);
    if (u){ committed[u[2]] = (committed[u[2]] || 0) - hnum(u[1]); continue; }
    const m = l.match(/^(.+?): (folds|checks|calls|bets|raises)(?: ([\d,.]+))?(?: to ([\d,.]+))?(.*all-in)?/);
    if (!m || !(m[1] in h.posOf)) continue;
    const [, name, verb, a1, a2, ai] = m;
    let add = 0;
    if (verb === 'calls' || verb === 'bets') add = hnum(a1);
    else if (verb === 'raises') add = hnum(a2 || a1) - (put[name] || 0);
    put[name] = (put[name] || 0) + add; committed[name] = (committed[name] || 0) + add;
    cur.acts.push({name, act:{folds:'fold', checks:'check', calls:'call', bets:'bet', raises:'raise'}[verb], amt:add, to:put[name], allin:!!ai});
  }
  return S;
}

// the hero's decisions that fit one of the four postflop models
function postNodes(h, stage){
  const S = parseStreets(h);
  if (!S.flop || S.flop.board.length !== 3) return [];
  const hero = h.hero, bb = h.bb;
  const pre = S.pre.acts;
  if (pre.some(a => a.allin)) return [];
  const folded = new Set(pre.filter(a => a.act === 'fold').map(a => a.name));
  const live = Object.keys(h.posOf).filter(n => !folded.has(n) && pre.some(a => a.name === n));
  if (live.length !== 2 || !live.includes(hero)) return [];
  const vill = live.find(n => n !== hero);
  const raises = pre.filter(a => a.act === 'raise');
  let pt, agg;
  if (raises.length === 1){ pt = 'srp'; agg = raises[0].name; }
  else if (raises.length === 2 && raises[0].name !== raises[1].name){ pt = '3bp'; agg = raises[1].name; if (!live.includes(raises[0].name)) return []; }
  else return [];
  if (!live.includes(agg)) return [];
  const cal = agg === hero ? vill : hero;
  const A = h.posOf[agg], C = h.posOf[cal];
  const eff = Math.min(h.chips[hero], h.chips[vill]) / bb;
  if (eff < 12) return [];
  const base = {scen:'post', pt, agg:A, cal:C, stack:Math.round(eff), stage};
  if (!postValid(base)) return [];
  const heroAgg = agg === hero, aggIP = isIP(A, C), heroIP = heroAgg ? aggIP : !aggIP;
  const hc = h.cards.map(cardId), Cm = COMBOS[comboOf(hc[0], hc[1])];
  const hand = {hand:Cm.cls, suits:[Cm.key[1], Cm.key[3]]};
  const board = [...S.flop.board, ...(S.turn ? S.turn.board.slice(3) : []), ...(S.river ? S.river.board.slice(4) : [])];
  const out = [];
  const only = st => (st ? st.acts.filter(a => a.name === hero || a.name === vill) : []);
  // aggressor bets, caller calls (and nothing else) on this street
  const betCall = st => { const a = only(st).filter(x => x.act !== 'check'); return a.length === 2 && a[0].name === agg && a[0].act === 'bet' && !a[0].allin && a[1].name === cal && a[1].act === 'call' && !a[1].allin; };
  // first decision of `who` on a street, if everything before it was checks
  const firstAfterChecks = (st, who) => { const a = only(st); const i = a.findIndex(x => x.name === who); if (i < 0) return null; return a.slice(0, i).every(x => x.act === 'check') ? a[i] : null; };
  // hero facing the aggressor's bet, with only a check from hero before it
  const facingBet = st => { const a = only(st); const i = a.findIndex(x => x.name === agg && x.act === 'bet'); if (i < 0) return null; if (!a.slice(0, i).every(x => x.act === 'check' && x.name === hero)) return null; const r = a.slice(i + 1).find(x => x.name === hero); return r ? {bet:a[i], resp:r} : null; };
  const pct = (amt, st) => Math.round(clamp(amt / Math.max(1, st.pot) * 100, 20, 200));

  // flop
  if (heroAgg){
    const x = firstAfterChecks(S.flop, hero);
    if (x) out.push({dec:'cbet', street:'flop', p:{...base, dec:'cbet', board:board.slice(0, 3)}, act:x, potChips:S.flop.pot});
  } else {
    const f = facingBet(S.flop);
    if (f && !f.bet.allin) out.push({dec:'vcbet', street:'flop', p:{...base, dec:'vcbet', board:board.slice(0, 3), bet:pct(f.bet.amt, S.flop)}, act:f.resp, potChips:S.flop.pot});
  }
  // turn
  if (S.turn && board.length >= 4 && betCall(S.flop)){
    const fb = only(S.flop).find(x => x.act === 'bet');
    const flopSize = fb.amt / Math.max(1, S.flop.pot) >= 0.5 ? 'big' : 'small';
    if (heroAgg){
      const x = firstAfterChecks(S.turn, hero);
      if (x) out.push({dec:'barrel', street:'turn', p:{...base, dec:'barrel', board:board.slice(0, 4), flopSize}, act:x, potChips:S.turn.pot});
    } else if (S.river && board.length === 5 && betCall(S.turn)){
      const f = facingBet(S.river);
      if (f) out.push({dec:'rcall', street:'river', p:{...base, dec:'rcall', board:board.slice(0, 5), bet:pct(f.bet.amt, S.river)}, act:f.resp, potChips:S.river.pot});
    }
  }
  return out.map(n => ({...n, p:{tid:'p_' + n.dec, ...n.p}, hand, heroIP, behind:0}));
}

const DEC_LABEL = {cbet:'flop c-bet', vcbet:'vs flop c-bet', barrel:'turn barrel', rcall:'vs river bet'};
function gradePost(n){
  const b = built(n.p);
  if (!b || b.invalid || !b.comboF) return null;
  const C = COMBOS[comboOf(cardId(n.hand.hand[0] + n.hand.suits[0]), cardId(n.hand.hand[1] + n.hand.suits[1]))];
  const cf = b.comboF.get(C.key); if (!cf) return null;
  const f = cf.f, keys = b.keys, a = n.act;
  let key;
  if (n.dec === 'cbet' || n.dec === 'barrel'){
    if (a.act === 'check') key = 'check';
    else if (a.act === 'bet'){
      const frac = a.amt / Math.max(1, n.potChips), cut = n.dec === 'cbet' ? 0.5 : 0.75;
      key = a.allin && keys.includes('jam') ? 'jam' : frac <= cut ? 'bet' : 'big';
      if (!keys.includes(key)) key = keys.includes('big') ? 'big' : keys.includes('jam') ? 'jam' : 'bet';
    } else return null;
  } else {
    if (a.act === 'fold') key = 'fold';
    else if (a.act === 'call') key = 'call';
    else if (a.act === 'raise') key = keys.includes('raise') ? 'raise' : keys.includes('jam') ? 'jam' : 'call';
    else return null;
  }
  let g = grade(f, key);
  // right action, different size (e.g. bet 33% where the chart bets 75%): only a sizing note
  const grp = ['bet','big','jam'].includes(key) ? ['bet','big','jam'] : ['raise','jam'].includes(key) ? ['raise','jam'] : null;
  if (grp && g.score < 70 && grp.reduce((a, k) => a + (f[k] || 0), 0) >= 0.5) g = {score:70, verdict:'good'};
  const xr = n.dec === 'vcbet' && !n.heroIP;
  const lbl = k => (xr && (k === 'raise' || k === 'jam')) ? (k === 'jam' ? 'Check-raise all-in' : 'Check-raise') : ((b.actions.find(x => x.k === k) || {}).label || (ACT[k] || {label:k}).label);
  const best = Object.keys(f).filter(k => f[k] > 0.005).sort((x, y) => f[y] - f[x]);
  const pos = n.dec === 'cbet' || n.dec === 'barrel' ? n.p.agg : n.p.cal, vs = pos === n.p.agg ? n.p.cal : n.p.agg;
  const pot = b.table.potLabel, villBet = b.table.seats[vs] ? b.table.seats[vs].bet || 0 : 0;
  return {sp:n.p, post:true, dec:n.dec, xr, hand:n.hand.hand, suits:n.hand.suits, board:n.p.board,
    label:`${pos} ${DEC_LABEL[n.dec]} vs ${vs}${n.p.pt === '3bp' ? ' (3-bet pot)' : ''}`,
    played:lbl(key), playedKey:key, f, best:best.map(k => `${lbl(k)} ${Math.round(f[k] * 100)}%`).join(' / '), topLabel:lbl(best[0]),
    verdict:g.verdict, score:g.score, lesson:b.lesson, cat:catOf(n.p, b), eq:cf.eq, pot, villBet};
}

// cost in bb (estimate). Facing a bet: the call's immediate EV against their betting range.
function costPost(r){
  if (r.verdict === 'best' || r.verdict === 'good') return {bb:0, exact:false};
  const w = r.verdict === 'mistake' ? 1 : 0.5, P = r.pot || 5, B = r.villBet || 0;
  let bb = w * 0.12 * P;
  if (B > 0){
    const evCall = r.eq * (P + 2 * B) - B;
    if (r.playedKey === 'fold') bb = Math.max(bb, w * Math.max(0, evCall));
    else if (r.playedKey === 'call') bb = Math.max(bb, w * Math.max(0, -evCall));
    else bb = w * 0.18 * (P + B);
  }
  return {bb:r1(Math.max(0.1, bb)), exact:false};
}

// how often you took each line vs how often the charts would, for the exact hands you held
const FREQ_GROUPS = [
  {k:'cbet', label:'C-bet the flop', sub:'as the preflop raiser', dec:'cbet', you:r => r.playedKey !== 'check', chart:r => 1 - (r.f.check || 0)},
  {k:'xr', label:'Check-raise vs c-bet', sub:'out of position, e.g. from the BB', dec:'vcbet', when:r => r.xr, you:r => r.playedKey === 'raise' || r.playedKey === 'jam', chart:r => (r.f.raise || 0) + (r.f.jam || 0)},
  {k:'fvc', label:'Fold to flop c-bet', sub:'as the preflop caller', dec:'vcbet', you:r => r.playedKey === 'fold', chart:r => r.f.fold || 0},
  {k:'rip', label:'Raise vs c-bet in position', sub:'', dec:'vcbet', when:r => !r.xr, you:r => r.playedKey === 'raise' || r.playedKey === 'jam', chart:r => (r.f.raise || 0) + (r.f.jam || 0)},
  {k:'barrel', label:'Barrel the turn', sub:'after a called flop c-bet', dec:'barrel', you:r => r.playedKey !== 'check', chart:r => 1 - (r.f.check || 0)},
  {k:'rfold', label:'Fold to river bet', sub:'after calling flop and turn', dec:'rcall', you:r => r.playedKey === 'fold', chart:r => r.f.fold || 0}
];
function postFreq(rows){
  const out = [];
  for (const G of FREQ_GROUPS){
    const rs = rows.filter(r => r.post && r.dec === G.dec && (!G.when || G.when(r)));
    if (rs.length < 3) continue;
    const you = rs.filter(G.you).length / rs.length, chart = rs.reduce((a, r) => a + G.chart(r), 0) / rs.length;
    if (you < 0.02 && chart < 0.02) continue;
    out.push({k:G.k, label:G.label, sub:G.sub, n:rs.length, you:Math.round(you * 100), chart:Math.round(chart * 100)});
  }
  return out;
}
