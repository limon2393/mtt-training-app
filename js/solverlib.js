/* ================= SOLVER SPOT LIBRARY =================
   Postflop spots solved offline with an open-source CFR solver (b-inary postflop-solver),
   using this app's own preflop ranges, 40bb deep, BB ante. Each spot stores, for every combo,
   the solver's action frequencies and the EV of each action, at five decisions:
     flop c-bet (IP after a check), facing a 33% and a 75% c-bet; then, for three turn cards,
     the turn barrel after flop bet-call and the river decision after bet-call, bet-call, each
     re-solved as its own turn subgame from the flop solution's reach (much tighter convergence).
   Graded the way pro tools grade: by EV lost against the solver, in big blinds.
   Each answer also gets the pool exploit for that hand, worked out from the EVs. */

const SOLV = {index:null, spots:{}, ready:false};
const SOLV_NODE_LABEL = {cbet:'Flop c-bet', vc:'Facing a flop c-bet', barrel:'Turn barrel', rcall:'River: facing a bet'};

async function solvIndex(){
  if (!SOLV.index){ try { SOLV.index = await (await fetch('data/solver/index.json')).json(); } catch (e){ SOLV.index = []; } }
  return SOLV.index;
}
function solvDecodeNode(n){
  const A = n.keys.length, raw = atob(n.b), per = 1 + 3 * A, N = n.hands.length / 4;
  const comboF = new Map(); let wsum = 0;
  for (let i = 0; i < N; i++){
    const o = i * per, hs = n.hands.slice(i * 4, i * 4 + 4);
    const C = COMBOS[comboOf(cardId(hs.slice(0, 2)), cardId(hs.slice(2, 4)))];
    const w = raw.charCodeAt(o) / 255, f = {}, ev = {};
    n.keys.forEach((k, a) => {
      f[k] = raw.charCodeAt(o + 1 + a) / 200;
      const lo = raw.charCodeAt(o + 1 + A + 2 * a), hi = raw.charCodeAt(o + 2 + A + 2 * a);
      let v = lo | (hi << 8); if (v >= 32768) v -= 65536; ev[k] = v / 100;
    });
    comboF.set(C.key, {w, f, ev, inRange:w > 0.001, cls:C.cls});
    wsum += w;
  }
  return {keys:n.keys, labels:n.labels, comboF, wsum, bet:n.bet, pct:n.pct};
}
async function solvLoad(id){
  if (SOLV.spots[id]) return SOLV.spots[id];
  const s = await (await fetch(`data/solver/${id}.json`)).json();
  const nodes = {};
  for (const k in s.nodes) nodes[k] = solvDecodeNode(s.nodes[k]);
  s.turns.forEach((t, i) => { nodes['barrel' + i] = solvDecodeNode(t.barrel); if (t.rcall) nodes['rcall' + i] = solvDecodeNode(t.rcall); });
  s.dec = nodes;
  SOLV.spots[id] = s;
  return s;
}
// load a few spots so packs can be dealt synchronously
async function solvPreload(n = 5){
  const idx = await solvIndex(); if (!idx.length) return [];
  const ids = shuffle(idx.map(x => x.id)).slice(0, n);
  await Promise.all(ids.map(id => solvLoad(id).catch(() => null)));
  SOLV.ready = Object.keys(SOLV.spots).length > 0;
  return ids.filter(id => SOLV.spots[id]);
}
const solvNodeKind = node => node === 'cbet' ? 'cbet' : node.startsWith('vc') ? 'vc' : node.startsWith('barrel') ? 'barrel' : 'rcall';

// params for one solver question (spot must be loaded)
function solvParams(r = rand, id){
  const ids = id ? [id] : Object.keys(SOLV.spots); if (!ids.length) return null;
  const s = SOLV.spots[pick(r, ids)];
  const opts = [['cbet', 3], ...Object.keys(s.dec).filter(k => k.startsWith('vc')).map(k => [k, 1.5]),
    ...Object.keys(s.dec).filter(k => k.startsWith('barrel')).map(k => [k, 0.7]), ...Object.keys(s.dec).filter(k => k.startsWith('rcall')).map(k => [k, 0.7])];
  let tot = opts.reduce((a, o) => a + o[1], 0), x = r() * tot, node = opts[0][0];
  for (const [k, w] of opts){ x -= w; if (x <= 0){ node = k; break; } }
  const N = s.dec[node];
  // deal a hand by reach weight, favouring close decisions (pros drill the hard ones)
  const list = []; let sum = 0;
  N.comboF.forEach((v, k) => { if (!v.inRange) return; const vals = Object.values(v.ev); const spread = Math.max(...vals) - Math.min(...vals);
    const mixed = Math.max(...Object.values(v.f)) < 0.85; const w = v.w * (mixed ? 3 : spread < s.pot * 0.08 ? 1.5 : 0.5); list.push([k, w]); sum += w; });
  let y = r() * sum, key = list[0][0];
  for (const [k, w] of list){ y -= w; if (y <= 0){ key = k; break; } }
  const ti = node.replace(/\D/g, '');
  const turn = /^(barrel|rcall)/.test(node) ? s.turns[+ti] : null;
  const board = [...s.board, ...(turn ? [turn.card] : []), ...(node.startsWith('rcall') && turn ? [turn.river] : [])];
  const dec = {cbet:'cbet', vc:'vcbet', barrel:'barrel', rcall:'rcall'}[solvNodeKind(node)];
  return {tid:'p_solv', scen:'post', dec, lib:s.id, node, pt:s.pt, agg:s.agg, cal:s.cal, stack:Math.round(s.stack + (s.pt === 'srp' ? 2.3 : 0)), board,
    hand:COMBO_BY_KEY(key).cls, suits:[key[1], key[3]]};
}
const COMBO_BY_KEY = key => COMBOS[comboOf(cardId(key.slice(0, 2)), cardId(key.slice(2, 4)))];

function solvExploit(kind, v, pot){
  const ev = v.ev, f = v.f, top = Object.keys(f).sort((a, b) => f[b] - f[a])[0];
  const best = k => ev[k] != null ? ev[k] : -1e9;
  const bigBet = Math.max(best('bet'), best('big'), best('jam'));
  if (kind === 'vc'){
    const cont = Math.max(best('call'), best('raise'), best('jam'));
    if (top === 'fold' && cont - best('fold') > -0.03 * pot) return 'Vs the micro pool, which c-bets too often, this fold becomes a call.';
    if (top !== 'fold' && (f.raise || 0) + (f.jam || 0) > 0.25) return 'The pool rarely check-raises and folds too much to it: take the raise whenever it is part of the mix.';
  }
  if (kind === 'rcall'){
    const callEv = Math.max(best('call'), best('raise'));
    if (top !== 'fold' && callEv - best('fold') < 0.06 * pot) return 'Vs the micro pool, which bluffs too little with big river bets, fold this bluff-catcher.';
  }
  if (kind === 'cbet' && top === 'check' && ((f.bet || 0) + (f.big || 0) + (f.jam || 0)) >= 0.15 && bigBet > best('check') - 0.01 * pot) return 'The pool folds too much to small c-bets and rarely check-raises: bet this one.';
  if (kind === 'barrel' && top === 'check' && ((f.bet || 0) + (f.big || 0) + (f.jam || 0)) >= 0.15 && bigBet > best('check') - 0.01 * pot) return 'The pool folds too often to turn barrels: this is a profitable barrel in practice.';
  return '';
}

function solveLib(sp){
  const s = SOLV.spots[sp.lib];
  if (!s) return {invalid:true, title:'Solver spot not loaded', actions:[], strat:{}};
  const N = s.dec[sp.node], kind = solvNodeKind(sp.node);
  const ti = sp.node.replace(/\D/g, ''), turn = /^(barrel|rcall)/.test(sp.node) ? s.turns[+ti] : null;
  // the engine supplies the table and wording; the solver supplies the strategy
  const dec = kind === 'vc' ? 'vcbet' : kind;
  const eng = solvePostBase({scen:'post', dec, pt:s.pt, agg:s.agg, cal:s.cal, stack:sp.stack, board:sp.board, bet:N.pct || 33, flopSize:'small'});
  const aggIP = isIP(s.agg, s.cal), heroAgg = kind === 'cbet' || kind === 'barrel';
  const hero = heroAgg ? s.agg : s.cal, vill = heroAgg ? s.cal : s.agg, heroIP = heroAgg ? aggIP : !aggIP;
  const t = eng.table;
  let pot = s.pot, villBet = 0, behind = r1(s.stack);
  if (kind === 'vc'){ villBet = N.bet; }
  if (kind === 'barrel'){ pot = turn.pot; behind = r1(s.stack - s.b1); }
  if (kind === 'rcall'){ pot = turn.rpot; villBet = turn.rbet; behind = r1(s.stack - s.b1 - (turn.rpot - turn.pot) / 2); }
  // the river node sits deep in its subgame and is reached rarely, so its frequencies converge less
  // than its EVs: there the shown strategy comes from the EVs (actions within 0.5% of the pot of the best)
  if (kind === 'rcall' && !N.pure){
    N.comboF.forEach(v => { const b = Math.max(...N.keys.map(k => v.ev[k])); const ok = N.keys.filter(k => v.ev[k] >= b - 0.005 * pot); const f = {}; N.keys.forEach(k => { f[k] = ok.includes(k) ? 1 / ok.length : 0; }); v.f = f; });
    N.pure = true;
  }
  t.potLabel = r1(pot);
  t.seats[hero].behind = behind; t.seats[vill].behind = r1(behind - villBet);
  t.seats[vill].bet = villBet || 0; if (villBet) t.seats[vill].tag = 'bet';
  const actions = N.keys.map((k, i) => ({k, label:kind === 'vc' && !heroIP && k === 'raise' ? 'Check-raise' : N.labels[i]}));
  const cls = {};
  N.comboF.forEach(v => { if (!v.inRange) return; const c = cls[v.cls] || (cls[v.cls] = {w:0, f:{}}); c.w += v.w; for (const k of N.keys) c.f[k] = (c.f[k] || 0) + v.w * v.f[k]; });
  const strat = {};
  for (const h of ORDER_OPEN){ const c = cls[h]; if (!c){ strat[h] = {w:0, f:{}}; continue; } const f = {}; for (const k of N.keys) f[k] = c.f[k] / c.w; strat[h] = {w:Math.min(1, c.w / combos(h)), f, near:true}; }
  finalize(strat, N.keys);
  const agg = {}; let tw = 0; N.comboF.forEach(v => { if (!v.inRange) return; tw += v.w; for (const k of N.keys) agg[k] = (agg[k] || 0) + v.w * v.f[k]; });
  const mix = N.keys.map((k, i) => `${actions[i].label} ${Math.round(agg[k] / tw * 100)}%`).join(', ');
  const pre = s.pt === 'srp' ? (heroAgg ? `You open the ${s.agg} and the ${s.cal} calls.` : `The ${s.agg} opens and you call in the ${s.cal}.`) : (heroAgg ? `The ${s.cal} opens, you 3-bet from the ${s.agg} and they call.` : `You open the ${s.cal}, the ${s.agg} 3-bets and you call.`);
  const fb = boardTxt(sp.board.slice(0, 3).map(cardId));
  const situation = kind === 'cbet' ? `${pre} Flop ${fb}, pot ${fmt(pot)}bb. ${heroIP ? `The ${s.cal} checks to you.` : 'You act first.'}`
    : kind === 'vc' ? `${pre} Flop ${fb}, pot ${fmt(pot)}bb. ${heroIP ? 'The' : 'You check, and the'} ${s.agg} bets ${N.pct}% (${fmt(villBet)}bb).`
    : kind === 'barrel' ? `${pre} Flop ${fb}: you bet 33% and they call. Turn ${cardTxt(cardId(turn.card))}, pot ${fmt(pot)}bb. ${heroIP ? `The ${s.cal} checks to you.` : 'You act first.'}`
    : `${pre} Flop ${fb}: they bet 33% and you call. Turn ${cardTxt(cardId(turn.card))}: they bet 66% and you call. River ${cardTxt(cardId(turn.river))}, pot ${fmt(pot)}bb: ${heroIP ? 'the' : 'you check and the'} ${s.agg} bets ${fmt(villBet)}bb.`;
  return {
    title:`${hero} ${SOLV_NODE_LABEL[kind].toLowerCase()} · solver`, short:`Solver · ${SOLV_NODE_LABEL[kind]} · ${hero} vs ${vill}`, kind:SOLV_NODE_LABEL[kind],
    table:t, post:true, solver:true, situation, actions, strat, comboF:N.comboF, keys:N.keys, board:sp.board.map(cardId), restricted:true, chart:{kind:'solver'},
    lesson:`Solver baseline (CFR, ${(s.expl * 100).toFixed(1)}% pot exploitability, this app's preflop ranges): ${mix}. Graded by EV lost against the solver.`,
    gradeHand(p, key){
      const v = N.comboF.get(paramsCombo(p).key); if (!v || key === 'timeout') return {score:0, verdict:key === 'timeout' ? 'timeout' : 'mistake'};
      const evs = v.ev, bestEv = Math.max(...N.keys.map(k => evs[k]));
      const loss = Math.max(0, bestEv - (evs[key] != null ? evs[key] : bestEv)), lp = loss / pot;
      const fmax = Math.max(...Object.values(v.f)), fr = (v.f[key] || 0) / fmax;
      let verdict, score;
      if (lp < 0.005 || (kind !== 'rcall' && fr >= 0.9)){ verdict = 'best'; score = 100; }
      else if (lp < 0.02){ verdict = 'good'; score = Math.round(90 - (lp - 0.005) / 0.015 * 30); }
      else if (lp < 0.06){ verdict = 'inaccuracy'; score = Math.round(59 - (lp - 0.02) / 0.04 * 24); }
      else { verdict = 'mistake'; score = Math.max(0, Math.round(30 - (lp - 0.06) * 300)); }
      return {score:clamp(score, 0, 100), verdict, evLoss:r1(loss), evPct:Math.round(lp * 1000) / 10, exploit:solvExploit(kind, v, pot)};
    },
    handNote(p){
      const v = N.comboF.get(paramsCombo(p).key); if (!v) return '';
      const hole = [cardId(p.hand[0] + p.suits[0]), cardId(p.hand[1] + p.suits[1])];
      const evs = N.keys.map((k, i) => `${actions[i].label} ${v.ev[k] >= 0 ? '+' : ''}${v.ev[k].toFixed(2)}bb`).join(' · ');
      return `You have ${describeHand(hole, sp.board.map(cardId))}. Solver EV: ${evs}.`;
    }
  };
}
TEMPLATES.p_solv = {name:'Solver spot', hidden:true, build:solveLib};

async function startSolverPack(){
  toast('Loading solved spots…');
  const ids = await solvPreload(6);
  if (!ids.length){ toast("Couldn't load the solver library"); return; }
  const quiz = [];
  for (let i = 0; i < 12; i++){ const p = solvParams(rand); if (p) quiz.push({params:p, answer:null, score:null, verdict:null}); }
  startQuizPack('solver', 'Solver spots', 'Postflop spots solved by a CFR solver with this app\'s ranges. Graded by EV lost; each answer also shows the pool exploit.', quiz);
}
