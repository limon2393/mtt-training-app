/* ================= HAND-BY-HAND REVIEW =================
   Replays one imported hand street by street and gives every decision you made an exact
   recommendation: the action and size, how often, your equity, the price, and why.
     · preflop first decision and your answer to a 3-bet / re-jam: the chart engine (same as the report)
     · preflop spots outside the charts (facing several raises, later all-ins): equity vs a modelled range
     · postflop, heads-up: both ranges are walked through the real action with the postflop engine,
       so the advice fits what you and villain actually did on earlier streets
     · postflop, multiway: the same model against the main villain, tightened for the extra players */

const HV = {sel:null, filter:'played', tour:'', page:1, cache:new Map()};
const VERD_COL = {best:'var(--best)', good:'var(--good)', inaccuracy:'var(--inacc)', mistake:'var(--mistake)', timeout:'var(--mistake)'};
const VERD_TXT = {best:'Best', good:'Good', inaccuracy:'Inaccuracy', mistake:'Mistake'};

// top x% of hands (ORDER_OPEN is strongest first) as a class -> weight map
function topMap(lo, hi){
  const m = {}; let acc = 0;
  for (const h of ORDER_OPEN){
    const c = combos(h) / 1326, a0 = acc, a1 = acc + c; acc = a1;
    const take = Math.max(0, Math.min(a1, hi) - Math.max(a0, lo)) / c;
    if (take > 0) m[h] = Math.min(1, take);
    if (acc > hi) break;
  }
  return m;
}
const topW = (lo, hi) => mapToW(topMap(lo, hi));

/* ---- one pass over the hand: every action with the pot, the price and the stacks at that moment ---- */
function hhEvents(h){
  const L = h.lines, bb = h.bb, committed = {}, put = {}, stack = {...h.chips};
  for (const n in h.posts){ const p = h.posts[n]; const blind = (p['small blind'] || 0) + (p['big blind'] || 0); committed[n] = blind + (p.ante || 0); put[n] = blind; stack[n] -= committed[n]; }
  const pot = () => Object.values(committed).reduce((a, b) => a + b, 0);
  const streets = [{name:'preflop', board:[], potBB:r1(pot() / bb), acts:[]}];
  let cur = streets[0], level = Math.max(0, ...Object.values(put)), folded = new Set();
  const shows = {}, won = {};
  for (let i = h.holeIdx + 1; i < L.length; i++){
    const l = L[i];
    const sm = l.match(/^\*\*\* (FLOP|TURN|RIVER) \*\*\*\s*(.*)$/);
    if (sm){ cur = {name:sm[1].toLowerCase(), board:sm[2].match(/[2-9TJQKA][shdc]/g) || [], potBB:r1(pot() / bb), acts:[]}; streets.push(cur); for (const n in put) put[n] = 0; level = 0; continue; }
    const sh = l.match(/^(.+?): shows \[([^\]]+)\]/); if (sh){ shows[sh[1]] = sh[2].split(' '); continue; }
    const cl = l.match(/^(.+?) collected ([\d,.]+) from/); if (cl){ won[cl[1]] = (won[cl[1]] || 0) + hnum(cl[2]); continue; }
    if (/^\*\*\* SUMMARY/.test(l)) break;
    if (/^\*\*\* /.test(l)) continue;
    const u = l.match(/^Uncalled bet \(([\d,.]+)\) returned to (.+)$/);
    if (u){ const v = hnum(u[1]); committed[u[2]] -= v; put[u[2]] -= v; stack[u[2]] += v; continue; }
    const m = l.match(/^(.+?): (folds|checks|calls|bets|raises)(?: ([\d,.]+))?(?: to ([\d,.]+))?(.*all-in)?/);
    if (!m || !(m[1] in h.posOf)) continue;
    const [, name, verb, a1, a2, ai] = m;
    const before = pot(), toCall = Math.max(0, level - (put[name] || 0)), behind = stack[name];
    let add = 0;
    if (verb === 'calls' || verb === 'bets') add = hnum(a1);
    else if (verb === 'raises') add = hnum(a2 || a1) - (put[name] || 0);
    put[name] = (put[name] || 0) + add; committed[name] = (committed[name] || 0) + add; stack[name] -= add;
    if (verb === 'bets' || verb === 'raises') level = put[name];
    const act = {folds:'fold', checks:'check', calls:'call', bets:'bet', raises:'raise'}[verb];
    if (act === 'fold') folded.add(name);
    cur.acts.push({name, pos:h.posOf[name], hero:name === h.hero, act, allin:!!ai || (stack[name] <= 0 && add > 0),
      addBB:r1(add / bb), toBB:r1(put[name] / bb), potBB:r1(before / bb), callBB:r1(Math.min(toCall, behind) / bb), behindBB:r1(behind / bb),
      live:Object.keys(h.posOf).filter(n => !folded.has(n)).length});
  }
  const net = r1(((won[h.hero] || 0) - (committed[h.hero] || 0)) / bb);
  return {streets, shows, net, won:!!won[h.hero]};
}

/* ---- preflop decisions the chart engine doesn't cover ---- */
function prefEstimate(h, ev, a, idx, stage){
  const acts = ev.streets[0].acts, prior = acts.slice(0, idx), hp = parseHand(h.cards.join('')); if (!hp) return null;
  const aggr = prior.filter(x => x.act === 'raise' || x.act === 'bet');
  const lastAgg = aggr[aggr.length - 1];
  if (!lastAgg) return null;
  const nRaises = aggr.length, S = a.behindBB + (acts.slice(0, idx).filter(x => x.hero).reduce((s, x) => s + x.addBB, 0)), eff = Math.min(S, h.chips[lastAgg.name] / h.bb);
  const played = a.act === 'fold' ? 'fold' : a.act === 'call' ? 'call' : a.allin ? 'jam' : 'raise';
  const icm = ['bubble', 'near', 'itm', 'ft', 'day2'].includes(stage) ? 0.04 : 0;
  // facing an all-in (or a raise that puts you all-in): equity against a modelled jamming range
  if (lastAgg.allin || a.callBB >= a.behindBB * 0.95){
    const share = nRaises === 1 ? clamp(0.08 + 18 / Math.max(6, lastAgg.toBB) * 0.1, 0.1, 0.45) : nRaises === 2 ? (eff <= 25 ? 0.12 : 0.07) : nRaises === 3 ? 0.045 : 0.03;
    const others = prior.filter(x => x.act === 'call' && acts.indexOf(x) > acts.indexOf(lastAgg)).length;
    const rng = topMap(0, share * (others ? 0.75 : 1));
    let E = eqVsRange(hp.hand, rng); if (others) E = Math.pow(E, 1 + 0.6 * others);
    const call = a.callBB, potAfter = a.potBB + call, req = call / potAfter + icm;
    const evCall = r1(E * potAfter - call);
    const best = E >= req + 0.02 ? 'call' : E >= req - 0.02 ? 'mix' : 'fold';
    const f = best === 'call' ? {call:0.9, fold:0.1} : best === 'fold' ? {fold:1} : {call:0.5, fold:0.5};
    const key = played === 'jam' || played === 'raise' ? 'call' : played;
    const g = grade(f, key);
    return {kind:'pre-allin', label:`Facing ${nRaises > 1 ? 'a ' + (nRaises + 1) + '-bet ' : 'an '}all-in from the ${lastAgg.pos}`, source:'estimate',
      opts:[{k:'call', label:`Call ${fmt(call)}bb`, f:f.call || 0}, {k:'fold', label:'Fold', f:f.fold || 0}],
      played:key === 'call' ? `Call ${fmt(call)}bb` : 'Fold', playedKey:key, verdict:g.verdict, score:g.score,
      why:`${hp.hand} has about ${Math.round(E * 100)}% equity against a ${Math.round(share * 100)}% ${nRaises > 1 ? 're-jam' : 'jam'} range${others ? ` and ${others} caller${others > 1 ? 's' : ''}` : ''}. You need ${Math.round(req * 100)}% to call (${fmt(call)}bb to win ${fmt(a.potBB)}bb${icm ? ', plus an ICM premium' : ''}). Calling is worth ${evCall >= 0 ? '+' : ''}${evCall}bb in chips.`,
      ev:{call:evCall, fold:0}};
  }
  if (nRaises === 1){
    const limpers = prior.filter(x => x.act === 'call' && acts.indexOf(x) < acts.indexOf(lastAgg)).length;
    const callers = prior.filter(x => x.act === 'call' && acts.indexOf(x) > acts.indexOf(lastAgg)).length;
    const hero = h.posOf[h.hero];
    if (POS.indexOf(lastAgg.pos) < POS.indexOf(hero)){
      const sp = {stage, scen:'open', hero, vill:lastAgg.pos, open:r1(lastAgg.toBB), callers:Math.min(2, callers + limpers), stack:r1(S), avg:r1(S), vstack:r1(eff)};
      let b = null; try { b = built({tid:'hh', ...sp}); } catch (e){ b = null; }
      if (b && b.strat[hp.hand] && b.strat[hp.hand].f){
        const f = b.strat[hp.hand].f, keys = b.actions.map(x => x.k);
        let key = played === 'raise' ? (keys.includes('3b') ? '3b' : 'jam') : played === 'jam' ? (keys.includes('jam') ? 'jam' : '3b') : played;
        const g = grade(f, key), lbl = k => (b.actions.find(x => x.k === k) || {}).label || (ACT[k] || {label:k}).label;
        return {kind:'pre-chart', label:`${hero} vs ${lastAgg.pos} raise${limpers ? ' after a limp' : ''}`, source:'estimate',
          opts:Object.keys(f).filter(k => f[k] > 0.04).sort((x, y) => f[y] - f[x]).map(k => ({k, label:lbl(k), f:f[k]})),
          played:lbl(key), playedKey:key, verdict:g.verdict, score:g.score, why:`${b.lesson} (Closest chart: the ${lastAgg.pos} open${callers + limpers ? ` with ${callers + limpers} other player${callers + limpers > 1 ? 's' : ''} in` : ''}.)`,
          drill:{tid:'hh', ...sp, hand:hp.hand, suits:hp.suits}};
      }
    }
    // you limped (or acted) and a later seat raised: continue with the top of your range
    if (prior.some(x => x.hero)){
      const t = ORDER_OPEN.indexOf(hp.hand) / ORDER_OPEN.length, mult = lastAgg.toBB / Math.max(1, prior.filter(x => x.hero).slice(-1)[0].toBB);
      const short = eff <= 25, jamTop = short ? 0.12 : 0.05, callTop = mult >= 4.5 ? 0.3 : mult >= 3.5 ? 0.4 : 0.5;
      const best = t <= jamTop ? (short ? 'jam' : 'raise') : t <= callTop ? 'call' : 'fold';
      let key = played; if (key === 'jam' && !short) key = 'raise'; if (key === 'raise' && short) key = 'jam';
      const g = grade({[best]:1}, key);
      const lbl = k => k === 'jam' ? `All-in ${fmt(Math.min(eff, a.behindBB))}bb` : k === 'raise' ? `Raise to ${fmt(r1(lastAgg.toBB * 3))}bb` : k === 'call' ? `Call ${fmt(a.callBB)}bb` : 'Fold';
      return {kind:'pre-multi', label:`Facing a raise after you ${prior.filter(x => x.hero).slice(-1)[0].act === 'call' ? 'limped' : 'acted'}`, source:'rule',
        opts:[{k:best, label:lbl(best), f:1}], played:lbl(key), playedKey:key, verdict:g.verdict, score:g.score,
        why:`The ${lastAgg.pos} raised ${fmt(mult)}x your limp. You already have chips in and a good price, so continue with roughly the top ${Math.round(callTop * 100)}% of hands${short ? ', jamming the top ' + Math.round(jamTop * 100) + '%' : ', re-raising only the strongest'}. ${hp.hand} is in the top ${Math.max(1, Math.round(t * 100))}%.`};
    }
    return null;
  }
  // facing two or more raises without being all-in (cold 4-bet spots, facing a 4-bet after you 3-bet)
  const tier = cls => ORDER_OPEN.indexOf(cls) / ORDER_OPEN.length;
  const t = tier(hp.hand), heroIn = prior.some(x => x.hero && (x.act === 'raise' || x.act === 'bet'));
  const jamTop = nRaises >= 3 ? 0.025 : heroIn ? 0.04 : 0.03, callTop = nRaises >= 3 ? 0.035 : heroIn ? 0.065 : 0.05;
  const shortish = eff <= 40;
  const best = t <= jamTop ? (shortish ? 'jam' : 'raise') : t <= callTop && !shortish ? 'call' : 'fold';
  const f = {[best]:1};
  let key = played; if (key === 'jam' && !shortish) key = 'raise'; if (key === 'raise' && shortish) key = 'jam';
  const g = grade(f, key);
  const lbl = k => k === 'jam' ? `All-in ${fmt(Math.min(eff, a.behindBB))}bb` : k === 'raise' ? `Raise to ${fmt(r1(lastAgg.toBB * 2.3))}bb` : k === 'call' ? `Call ${fmt(a.callBB)}bb` : 'Fold';
  return {kind:'pre-multi', label:`Facing ${nRaises === 2 ? 'a 3-bet' : 'a ' + (nRaises + 1) + '-bet'}${heroIn ? ' after you raised' : ' cold'}`, source:'rule',
    opts:[{k:best, label:lbl(best), f:1}], played:lbl(key), playedKey:key, verdict:g.verdict, score:g.score,
    why:`Against ${nRaises >= 3 ? 'a 5-bet' : nRaises === 2 && !heroIn ? 'an open and a 3-bet' : 'a re-raise'} ranges are narrow: continue with roughly the top ${Math.round(callTop * 100)}% (${shortish ? 'all-in with QQ+/AK at this stack' : 'raise QQ+/AK, call a few hands like JJ/AQs in position'}). ${hp.hand} is in the top ${Math.max(1, Math.round(t * 100))}%.`};
}

/* ---- postflop: walk both ranges through the real action ---- */
function rangeFor(h, name, pt, aggName, openerName){
  const pos = h.posOf[name], aggPos = aggName && h.posOf[aggName], opPos = openerName && h.posOf[openerName];
  const eff = Math.min(h.chips[name], aggName ? h.chips[aggName] : h.chips[name]) / h.bb;
  try {
    if (pt === 'srp' && aggName){
      if (name === aggName && aggPos !== 'BB') return pfRanges('srp', aggPos, aggPos === 'SB' ? 'BB' : 'BB', eff).aggW;
      if (name !== aggName && postValid({pt:'srp', agg:aggPos, cal:pos})) return pfRanges('srp', aggPos, pos, eff).calW;
      return name === aggName ? topW(0, 0.3) : topW(0.04, 0.45);
    }
    if (pt === '3bp' && aggName){
      if (name === aggName && opPos && postValid({pt:'3bp', agg:aggPos, cal:opPos})) return pfRanges('3bp', aggPos, opPos, eff).aggW;
      if (name === openerName && postValid({pt:'3bp', agg:aggPos, cal:pos})) return pfRanges('3bp', aggPos, pos, eff).calW;
      return name === aggName ? topW(0, 0.1) : topW(0.02, 0.16);
    }
    if (pt === '4bp') return name === aggName ? topW(0, 0.04) : topW(0, 0.07);
  } catch (e){}
  // limped pots: the big blind checks most hands, limpers hold the middle of the deck
  return pos === 'BB' ? topW(0.08, 1) : topW(0.1, 0.75);
}
function postReview(h, ev, stage){
  const out = [];
  const pre = ev.streets[0].acts;
  if (ev.streets.length < 2) return out;
  const folded = new Set(pre.filter(a => a.act === 'fold').map(a => a.name));
  const live = new Set(Object.keys(h.posOf).filter(n => !folded.has(n)));
  if (!live.has(h.hero)) return out;
  const raises = pre.filter(a => a.act === 'raise');
  const pt = raises.length === 0 ? 'limp' : raises.length === 1 ? 'srp' : raises.length === 2 ? '3bp' : '4bp';
  const agg = raises.length ? raises[raises.length - 1].name : null;
  const opener = raises.length ? raises[0].name : null;
  const W = {};
  for (const n of live) W[n] = rangeFor(h, n, pt, agg, opener);
  const ci = comboOf(cardId(h.cards[0]), cardId(h.cards[1]));
  const hole = [cardId(h.cards[0]), cardId(h.cards[1])];
  const ptE = pt === '3bp' || pt === '4bp' ? '3bp' : 'srp';
  for (let si = 1; si < ev.streets.length; si++){
    const S = ev.streets[si]; if (!S.board.length) continue;
    const board = S.board.map(cardId);
    const street = S.name; let T; try { T = tablesFor(board); } catch (e){ break; }
    const ids = Array.from(T.base.ord);
    const sizes = street === 'flop' ? [0.33, 0.75] : [0.5, 1];
    let lastAgg = null;
    for (const a of S.acts){
      if (!live.has(a.name)) continue;
      if (a.act === 'fold' && !a.hero){ live.delete(a.name); continue; }
      const nOpp = live.size - 1; if (nOpp < 1) break;
      // main opponent: whoever bet into you; otherwise the preflop raiser; otherwise the next live player
      const others = [...live].filter(n => n !== a.name);
      const opp = a.hero ? (lastAgg && lastAgg !== a.name && live.has(lastAgg) ? lastAgg : agg && agg !== a.name && live.has(agg) ? agg : others[0]) : h.hero && live.has(h.hero) ? h.hero : others[0];
      const ip = isIP(a.pos, h.posOf[opp]);
      const pot = Math.max(1, a.potBB), behind = Math.max(0, a.behindBB);
      const o = {pt:ptE, rp:0, ip, spr:behind / pot};
      const myW = W[a.name], opW = W[opp];
      if (a.callBB <= 0.001){
        // nobody has bet: check or bet
        let st; try { st = betStrategy(T, ids, floorW(ids, myW), floorW(ids, opW), street, o); } catch (e){ continue; }
        const s = a.act === 'bet' || a.act === 'raise' ? a.addBB / pot : 0;
        if (a.hero){
          let f = {check:st.check[ci], small:st.small[ci], big:st.big[ci]};
          const E = st.eq.E[ci], Emw = nOpp > 1 ? Math.pow(E, 1 + 0.75 * (nOpp - 1)) : E;
          if (nOpp > 1){   // several players to get through: bet only real value and strong draws
            const drawy = Math.max(0, st.eq.e1[ci] - st.eq.e0[ci]) > 0.2;
            f = Emw >= 0.6 ? {big:0.7, small:0.3, check:0} : Emw >= 0.48 ? {small:0.65, check:0.35, big:0} : drawy && E > 0.4 ? {small:0.4, check:0.6, big:0} : {check:1, small:0, big:0};
          }
          // river value bets must win against the hands that call, not just against the whole checking range
          if (street === 'river' && nOpp === 1 && E > 0.3){
            for (const [k, sz] of [['small', sizes[0]], ['big', sizes[1]]]){
              if (!(f[k] > 0)) continue;
              try {
                const bw = betWeights(ids, myW, st, sz, sizes);
                const fv = facingStrategy(T, ids, floorW(ids, opW), floorW(ids, bw), 'river', {...o, ip:!ip, s:sz, canRaise:false});
                const cw = new Float32Array(1326); for (const i of ids) cw[i] = opW[i] * (fv.call[i] + fv.raise[i]);
                const ec = equityVs(T, floorW(ids, cw), 'river').E[ci];
                if (ec < 0.5){ f.check += f[k]; f[k] = 0; }
              } catch (e){}
            }
          }
          if (nOpp === 1 && pot * sizes[1] >= behind * 0.7 && f.big > 0 && E >= 0.5){
            try {
              const sm = new Float32Array(1326), bg = new Float32Array(1326);
              for (const i of ids){ sm[i] = st.small[i]; bg[i] = st.big[i]; }
              jamValueFix(T, ids, myW, opW, sm, bg, pot, behind, street, o);
              if (bg[ci] === 0 && st.big[ci] > 0){ f.small += f.big; f.big = 0; }
            } catch (e){}
          }
          const tot = f.check + f.small + f.big || 1; for (const k in f) f[k] /= tot;
          const smallAmt = r1(pot * sizes[0]), bigAmt = r1(pot * sizes[1]), jamBig = bigAmt >= behind * 0.7;
          const playedKey = a.act === 'check' ? 'check' : a.allin || s >= (sizes[0] + sizes[1]) / 2 ? 'big' : 'small';
          const lbl = {check:'Check', small:`Bet ${Math.round(sizes[0] * 100)}% (${fmt(Math.min(smallAmt, behind))}bb)`, big:jamBig ? `All-in ${fmt(behind)}bb` : `Bet ${Math.round(sizes[1] * 100)}% (${fmt(bigAmt)}bb)`};
          const g = grade(f, playedKey);
          out.push({at:S.acts.indexOf(a), street, board:S.board, kind:'post-bet', source:nOpp > 1 ? 'multiway' : 'engine', label:`${cap1(street)}: ${nOpp > 1 ? `${nOpp + 1}-way, ` : ''}${a.act === 'check' || !lastAgg ? (ip ? 'checked to you' : 'first to act') : ''}`,
            opts:['big','small','check'].map(k => ({k, label:lbl[k], f:f[k]})).filter(x => x.f > 0.04).sort((x, y) => y.f - x.f),
            played:a.act === 'check' ? 'Check' : `${a.allin ? 'All-in' : 'Bet'} ${fmt(a.addBB)}bb (${Math.round(s * 100)}%)`, playedKey, verdict:g.verdict, score:g.score,
            E, desc:describeHand(hole, board), pot, why:postWhy({E, Emw, nOpp, desc:describeHand(hole, board), bet:true, top:Object.keys(f).sort((x, y) => f[y] - f[x])[0], st, ip, street})});
        }
        // narrow the actor's range by what they did
        if (a.act === 'check'){ const w = new Float32Array(1326); for (const i of ids) w[i] = myW[i] * st.check[i]; W[a.name] = w; }
        else { W[a.name] = betWeights(ids, myW, st, Math.max(sizes[0], Math.min(sizes[1], s)), sizes); lastAgg = a.name; }
      } else {
        // facing a bet or raise
        const call = a.callBB, prior = Math.max(0.5, pot - call), s = clamp(call / prior, 0.1, 3);
        const canRaise = behind > call * 1.5 && !(S.acts.some(x => x.name === lastAgg && x.allin));
        let f; try { f = facingStrategy(T, ids, floorW(ids, myW), floorW(ids, opW), street, {...o, s, canRaise}); } catch (e){ continue; }
        if (a.hero){
          let fr = {fold:f.fold[ci], call:f.call[ci], raise:canRaise ? f.raise[ci] : 0};
          const E = f.eq.E[ci], req = call / (pot + call);
          if (nOpp > 1){
            const Emw = Math.pow(E, 1 + 0.5 * (nOpp - 1));
            const bigDraw = street !== 'river' && f.eq.e1 && Math.max(0, f.eq.e1[ci] - f.eq.e0[ci]) > 0.25;
            fr = Emw >= 0.66 && canRaise ? {raise:0.6, call:0.4, fold:0} : bigDraw && canRaise && E > 0.4 ? {raise:0.3, call:0.7, fold:0} : Emw >= req + 0.03 ? {call:1, raise:0, fold:0} : Emw >= req - 0.03 ? {call:0.5, fold:0.5, raise:0} : {fold:1, call:0, raise:0};
          }
          // value raises on the turn and river need two pair or better (one pair rarely gets called by worse)
          if (street !== 'flop' && fr.raise > 0 && E >= 0.45){
            const cat = cs => Math.floor(evalCards(cs) / B5);
            if (!(cat([...hole, ...board]) >= 2 && cat([...hole, ...board]) > cat(board))){ fr.call += fr.raise; fr.raise = 0; }
          }
          const tot = fr.fold + fr.call + fr.raise || 1; for (const k in fr) fr[k] /= tot;
          const raiseTo = r1((call + (a.toBB - a.addBB)) * (ip ? 3 : 3.5));
          const jamR = raiseTo >= behind * 0.6;
          const playedKey = a.act === 'fold' ? 'fold' : a.act === 'call' ? 'call' : 'raise';
          const lbl = {fold:'Fold', call:`Call ${fmt(call)}bb`, raise:jamR ? `All-in ${fmt(behind)}bb` : `Raise to ${fmt(raiseTo)}bb`};
          const g = grade(fr, playedKey);
          out.push({at:S.acts.indexOf(a), street, board:S.board, kind:'post-face', source:nOpp > 1 ? 'multiway' : 'engine', label:`${cap1(street)}: facing ${a.callBB >= behind ? 'an all-in' : `${Math.round(s * 100)}% ${lastAgg && S.acts.filter(x => x.act === 'bet' || x.act === 'raise').length > 1 ? 'raise' : 'bet'}`}${nOpp > 1 ? ` (${nOpp + 1}-way)` : ''}`,
            opts:['raise','call','fold'].map(k => ({k, label:lbl[k], f:fr[k]})).filter(x => x.f > 0.04).sort((x, y) => y.f - x.f),
            played:a.act === 'fold' ? 'Fold' : a.act === 'call' ? `Call ${fmt(a.addBB)}bb` : `${a.allin ? 'All-in' : 'Raise to'} ${fmt(a.toBB)}bb`, playedKey, verdict:g.verdict, score:g.score,
            E, req, desc:describeHand(hole, board), pot, why:postWhy({E, req, nOpp, desc:describeHand(hole, board), bet:false, top:Object.keys(fr).sort((x, y) => fr[y] - fr[x])[0], f, ip, street, call})});
        }
        if (a.act === 'fold'){ live.delete(a.name); if (a.hero) return out; continue; }
        if (a.act === 'call'){ const w = new Float32Array(1326); for (const i of ids) w[i] = myW[i] * f.call[i]; W[a.name] = floorW(ids, w); }
        else if (a.act === 'raise' || a.act === 'bet'){ const w = new Float32Array(1326); for (const i of ids) w[i] = myW[i] * (f.raise[i] + 0.15 * f.call[i]); W[a.name] = floorW(ids, w); lastAgg = a.name; }
      }
    }
  }
  return out;
}
const cap1 = s => s[0].toUpperCase() + s.slice(1);
function postWhy(x){
  const e = Math.round(x.E * 100);
  let t = `You have ${x.desc}. Equity against their range: about ${e}%${x.nOpp > 1 ? ` heads-up, less against ${x.nOpp} opponents` : ''}. `;
  const bluff = x.E < 0.45;
  if (x.bet){
    if (x.top === 'check') t += x.E > 0.6 ? 'Strong, but betting gets called mostly by better hands or folds out the worse ones: check and keep their bluffs in.'
      : x.E > 0.35 ? 'A showdown hand: too weak to bet for value, too good to turn into a bluff. Check.'
      : 'Too weak to value bet and not a good bluff (no draw, no blockers that matter): check and give up if they bet.';
    else if (bluff) t += `As a bluff: you rarely win by checking, and a ${x.top === 'big' ? 'big bet folds out' : 'small bet already folds out'} better hands${x.street === 'river' ? '' : ' while your draw can still improve'}.`;
    else t += x.top === 'big' ? 'Bet big for value: you are ahead of most of the hands that call, and draws pay a high price.' : 'Bet small for value and protection: worse pairs and draws keep calling.';
    if (x.st && x.st.tx && x.st.tx.desc) t += ` Board: ${x.st.tx.desc}.`;
  } else {
    const need = Math.round(x.req * 100);
    t += `Calling costs ${fmt(x.call)}bb, so on raw equity you need ${need}%. `;
    if (x.top === 'fold') t += x.E >= x.req ? 'Your equity is close, but out of position this hand realises far less than its raw share: fold.' : 'You are below the price: fold.';
    else if (x.top === 'call') t += x.E >= x.req ? 'You have the equity to continue: call.' : 'Slightly under the raw price, but folding here too often lets them bluff you off every pot (minimum defence): call.';
    else t += bluff ? 'Raise as a semi-bluff: you have good equity when called and they fold a lot of their range.' : 'Raise for value: you are ahead of the hands they bet with.';
  }
  return t;
}
/* ---- full review of one hand ---- */
function reviewHand(h, stage, rows){
  const key = h.id + '|' + stage; if (HV.cache.has(key)) return HV.cache.get(key);
  const ev = hhEvents(h);
  const pre = ev.streets[0].acts;
  const heroPre = pre.map((a, i) => ({a, i})).filter(x => x.a.hero);
  const mine = (rows || []).filter(r => r.id === h.id);
  const preRows = mine.filter(r => !r.post);
  const decs = [];
  heroPre.forEach(({a, i}, k) => {
    const r = preRows[k];
    if (r && (k === 0 || r.label.includes('3-bet') || r.label.includes('re-jam'))){
      const keys = String(r.best).split(' / ').map(x => { const m = x.match(/^(.*) (\d+)%$/); return m ? {label:m[1], f:+m[2] / 100} : null; }).filter(Boolean);
      const yours = a.act === 'fold' ? 'Fold' : a.act === 'check' ? 'Check' : `${r.played} ${a.act === 'call' ? fmt(a.addBB) : fmt(a.toBB)}bb`;
      decs.push({street:'preflop', at:i, kind:'pre-chart', source:'chart', label:r.label, opts:keys, played:yours, playedKey:r.playedKey, verdict:r.verdict, score:r.score,
        why:r.lesson, cost:r.cost, drill:{tid:'hh', ...r.sp, hand:r.hand, suits:r.suits}});
    } else if (a.act !== 'check' || pre.slice(0, i).some(x => x.act === 'raise' || x.act === 'bet')){
      let d = null; try { d = prefEstimate(h, ev, a, i, stage); } catch (e){ d = null; }
      if (d) decs.push({street:'preflop', at:i, ...d});
    }
  });
  let post = []; try { post = postReview(h, ev, stage); } catch (e){ post = []; }
  // the four engine nodes already graded in the report keep that grade, so hand view and report agree
  const parseBest = s => String(s || '').split(' / ').map(x => { const m = x.match(/^(.*) (\d+)%$/); return m ? {label:m[1], f:+m[2] / 100} : null; }).filter(Boolean);
  for (const r of mine.filter(x => x.post && x.sp)){
    const n = (r.sp.board || []).length, kind = r.sp.dec === 'cbet' || r.sp.dec === 'barrel' ? 'post-bet' : 'post-face';
    const d = post.find(x => x.board.length === n && x.kind === kind && !x.drill);
    if (!d) continue;
    const o = parseBest(r.best);
    Object.assign(d, {drill:{...r.sp, hand:r.hand, suits:r.suits}, source:'engine', verdict:r.verdict, score:r.score, cost:r.cost,
      why:`You have ${d.desc}${d.E != null ? `, about ${Math.round(d.E * 100)}% against their range` : ''}${d.req ? ` (you need ${Math.round(d.req * 100)}% to call)` : ''}. ${r.lesson || ''}`});
    if (o.length) d.opts = o.map(x => { const m = x.label.match(/^Bet (\d+)%$/); return m && d.pot ? {...x, label:`${x.label} (${fmt(r1(d.pot * m[1] / 100))}bb)`} : x; });
    if (r.played) d.played = r.played;
  }
  const res = {id:h.id, ev, decs:decs.concat(post)};
  HV.cache.set(key, res);
  if (HV.cache.size > 300) HV.cache.delete(HV.cache.keys().next().value);
  return res;
}
const worstOf = ds => { const o = ['mistake','inaccuracy','good','best']; let w = null; for (const d of ds) if (w == null || o.indexOf(d.verdict) < o.indexOf(w)) w = d.verdict; return w; };

/* ---- hand list for a session ---- */
function handSummary(h, rows){
  const mine = rows.filter(r => r.id === h.id);
  const pre = h.acts.filter(a => a.hero);
  const vpip = pre.some(a => a.act !== 'fold' && a.act !== 'check');
  const sawFlop = h.lines.some(l => /^\*\*\* FLOP/.test(l)) && !h.acts.some(a => a.hero && a.act === 'fold');
  return {id:h.id, tid:h.tid, tname:h.tname, ts:h.ts, cards:h.cards, pos:h.posOf[h.hero], stack:r1(h.chips[h.hero] / h.bb), vpip, sawFlop, worst:worstOf(mine), n:mine.length};
}
function handListHtml(hands, rows){
  const tours = [...new Map(hands.map(h => [h.tid, h.tname || ('Tournament #' + h.tid)])).entries()];
  let list = hands.map(h => handSummary(h, rows));
  if (HV.tour) list = list.filter(x => x.tid === HV.tour);
  if (HV.filter === 'played') list = list.filter(x => x.vpip || x.sawFlop);
  if (HV.filter === 'miss') list = list.filter(x => x.worst === 'mistake' || x.worst === 'inaccuracy');
  list.sort((a, b) => b.ts - a.ts);
  const shown = list.slice(0, HV.page * 40);
  const chip = (v, t) => `<button data-hvf="${v}" aria-pressed="${HV.filter === v}">${t}</button>`;
  return `<section class="panel" id="hvList"><p class="kicker">Every hand</p>
    <p class="hint">Open any hand to replay it street by street: what you did at each decision, the recommended play with sizes, and why.</p>
    <div class="hv-bar"><div class="chips">${chip('played', 'Hands you played')}${chip('miss', 'Mistakes')}${chip('all', 'All hands')}</div>
      ${tours.length > 1 ? `<select id="hvTour" aria-label="Tournament"><option value="">All tournaments</option>${tours.map(([t, n]) => `<option value="${esc(t)}" ${HV.tour === t ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : ''}</div>
    <div class="hv-list">${shown.map(x => `<button class="hv-row" data-hv="${esc(x.id)}">
      <span class="hv-dot" style="background:${x.worst ? VERD_COL[x.worst] : 'var(--line)'}" title="${x.worst ? VERD_TXT[x.worst] : 'Not graded'}"></span>
      <span>${x.cards.map(miniCard).join('')}</span><b>${esc(x.pos || '')}</b><span class="hint">${x.stack}bb</span>
      <span class="hv-tn">${esc(x.tname || '')}</span><span class="hint">${x.ts ? new Date(x.ts).toLocaleTimeString('en-GB', {hour:'2-digit', minute:'2-digit'}) : ''}</span></button>`).join('') || '<p class="hint">No hands match this filter.</p>'}</div>
    ${list.length > shown.length ? `<button class="btn ghost" id="hvMore" style="margin-top:10px">Show more (${list.length - shown.length} left)</button>` : ''}</section>`;
}

/* ---- one hand ---- */
function actTxt(a, limp){
  const y = a.hero, v = (you, they) => y ? you : they;
  if (a.act === 'fold') return v('fold', 'folds');
  if (a.act === 'check') return v('check', 'checks');
  if (a.act === 'call') return limp ? `${v('limp', 'limps')} (${fmt(a.toBB)}bb)` : `${v('call', 'calls')} ${fmt(a.addBB)}bb${a.allin ? ' (all-in)' : ''}`;
  if (a.act === 'bet') return `${a.allin ? v('go all-in for', 'goes all-in for') : v('bet', 'bets')} ${fmt(a.addBB)}bb`;
  return `${a.allin ? v('go all-in to', 'goes all-in to') : v('raise to', 'raises to')} ${fmt(a.toBB)}bb`;
}
function decCard(d, i){
  const v = d.verdict, src = {chart:'Chart', engine:'Postflop engine', multiway:'Multiway estimate', estimate:'Equity estimate', rule:'Rule of thumb'}[d.source] || '';
  let top = d.opts && d.opts[0];
  const mine = d.opts && d.opts.find(o => o.label === d.played || o.k === d.playedKey);
  if (top && mine && mine.f >= top.f - 0.001) top = mine;   // a tie with what you did: show your line
  return `<div class="hv-dec" style="--vc:${VERD_COL[v] || 'var(--line)'}">
    <div class="hv-dh"><b>${esc(d.label)}</b><span class="hv-v">${VERD_TXT[v] || ''}</span></div>
    <div class="hv-cmp"><div><small>You</small><b>${esc(d.played)}</b></div><div><small>Recommended</small><b>${esc(top ? top.label : '–')}</b>${d.opts && d.opts.length > 1 ? `<span class="hint">${d.opts.map(o => `${esc(o.label)} ${Math.round(o.f * 100)}%`).join(' · ')}</span>` : ''}</div></div>
    <p class="hv-why">${esc(d.why || '')}</p>
    <div class="hv-foot"><span class="hint">${esc(src)}${d.cost && d.cost.bb > 0 ? ` · cost ${fmtBB(d.cost)}` : ''}</span>${d.drill ? `<button class="btn ghost" data-hvdrill="${i}" style="padding:5px 10px">Drill this spot</button>` : ''}</div></div>`;
}
function handViewHtml(h, stage, rows){
  const R = reviewHand(h, stage, rows), ev = R.ev;
  let k = 0; const decAt = new Map(); R.decs.forEach((d, i) => decAt.set(d, i));
  let html = `<section class="panel hv-hand"><div class="co-back"><button class="linkbtn" id="hvBack">← All hands</button></div>
    <p class="kicker">${esc(h.tname || 'Tournament')} · hand ${esc(h.id)}</p>
    <h2 style="margin:2px 0 4px">${h.cards.map(miniCard).join('')} <span style="margin-left:6px">${esc(h.posOf[h.hero])}, ${r1(h.chips[h.hero] / h.bb)}bb</span></h2>
    <p class="hint">Big blind ${h.bb.toLocaleString('en-US')} chips · result <b style="color:${ev.net >= 0 ? 'var(--best)' : 'var(--mistake)'}">${ev.net >= 0 ? '+' : ''}${ev.net}bb</b> · ${R.decs.length} decision${R.decs.length === 1 ? '' : 's'} reviewed</p></section>`;
  for (const S of ev.streets){
    const ds = R.decs.filter(d => d.street === S.name);
    html += `<section class="panel hv-st"><div class="hv-sh"><b>${cap1(S.name)}</b>${S.board.length ? `<span class="co-board">${S.board.map(miniCard).join('')}</span>` : ''}<span class="hint">pot ${fmt(S.potBB)}bb</span></div><ol class="hv-acts">`;
    S.acts.forEach((a, ai) => {
      const limp = S.name === 'preflop' && a.act === 'call' && !S.acts.slice(0, ai).some(x => x.act === 'raise' || x.act === 'bet');
      html += `<li class="${a.hero ? 'me' : ''}"><b>${a.hero ? 'You' : esc(a.pos)}</b> ${esc(actTxt(a, limp))}</li>`;
      if (a.hero){
        const d = ds.find(x => x.at === ai);
        if (d) html += `<li class="hv-li-dec">${decCard(d, decAt.get(d))}</li>`;
      }
    });
    html += '</ol></section>';
  }
  const sh = Object.entries(ev.shows).filter(([n]) => n !== h.hero);
  if (sh.length) html += `<section class="panel"><p class="kicker">Showdown</p>${sh.map(([n, c]) => `<div style="margin-top:6px"><b>${esc(h.posOf[n] || n)}</b> ${c.map(miniCard).join('')}</div>`).join('')}</section>`;
  return html;
}
