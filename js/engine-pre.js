/* ---------- spot templates ----------
   Older template ids are kept so saved spots still load; they now
   all route through solveSpot, which reads the chart book. */
const TEMPLATES = {
  pf_rfi:{name:'Push/fold open',
    gen:r => ({hero:pick(r, ['UTG','UTG1','UTG2','HJ','CO','BU','SB']), stack:pick(r, [5,6,7,8,9,10])}),
    build:p => solveSpot({scen:'rfi', hero:p.hero, stack:p.stack})},
  rfi_mid:{name:'Open, raise or jam',
    gen:r => ({hero:pick(r, ['UTG','UTG1','UTG2','HJ','CO','BU','SB']), stack:pick(r, [11,12,13,14,15,18,20,22,24])}),
    build:p => solveSpot({scen:'rfi', hero:p.hero, stack:p.stack})},
  rfi_deep:{name:'Deep-stack open',
    gen:r => ({hero:pick(r, ['UTG','UTG1','UTG2','HJ','CO','BU','SB']), stack:pick(r, [28,30,35,40,50,60,80,100])}),
    build:p => solveSpot({scen:'rfi', hero:p.hero, stack:p.stack})},
  bb_def:{name:'Big blind defense',
    gen:r => { const vill = pick(r, ['UTG','HJ','CO','BU','BU','SB']); const stack = pick(r, [15,20,25,30,40,50,60,100]);
      const D = DEPTHS[depthFor(stack)]; return {vill, stack, open:vill === 'SB' ? pick(r, [2.5, D.sbOpen]) : pick(r, [2, D.open, D.open])}; },
    build:p => solveSpot({scen:'open', hero:'BB', vill:p.vill, open:p.open || 2.1, stack:p.stack})},
  vs_3bet:{name:'Facing a 3-bet',
    gen:r => ({hero:pick(r, ['UTG','UTG1','UTG2','HJ','CO','BU']), stack:pick(r, [40,45,50,55,60,70,80])}),
    build:p => solveSpot({scen:'3b', hero:p.hero, vill:'BB', open:2.1, threeb:8.4, stack:p.stack})},
  vs_open_jam:{name:'Re-jam over an open',
    gen:r => { const vill = pick(r, ['UTG','UTG2','HJ','CO']); const later = POS.slice(POS.indexOf(vill) + 1, 7);
      return {vill, hero:pick(r, later), stack:pick(r, [8,10,12,14,16,18,20,22])}; },
    build:p => solveSpot({scen:'open', hero:p.hero, vill:p.vill, open:2, stack:p.stack})},
  call_jam:{name:'Calling a jam',
    gen:r => ({vill:pick(r, ['UTG','HJ','CO','BU','BU','SB','SB']), stack:pick(r, [6,7,8,9,10,11,12,13,14,15])}),
    build:p => solveSpot({scen:'jam', hero:'BB', vill:p.vill, stack:p.stack, jam:p.stack})}
};
/* ---------- spot engine: shared by the live guide and the g_* quiz templates ---------- */
const STAGES = {
  early:{label:'Early', rp:0, note:'Early: play chipEV.'},
  mid:{label:'Middle', rp:0.03, note:'Middle: mostly chipEV. Note who covers whom.'},
  late:{label:'Near bubble', rp:0.12, note:'Near bubble: call off a bit tighter, pressure stacks you cover.'},
  bubble:{label:'Bubble', rp:0.28, note:'Bubble (ICM): call all-ins and flat much tighter. Big stacks attack.'},
  itm:{label:'In the money', rp:0.1, note:'Just ITM: near chipEV, slightly tighter calls.'},
  ft:{label:'Final table', rp:0.22, note:'Final table: avoid marginal all-ins vs bigger stacks. Target shorter ones.'},
  day2:{label:'Day 2 (ITM)', rp:0.12, note:'Deep in the money: pay jumps grow. Medium stacks tighten most; big stacks attack them.'}
};
// risk premium: a scenario can set its own (stack- and stage-dependent, negative with a bounty you cover)
const rpOf = sp => sp.rp != null ? sp.rp : (STAGES[sp.stage] || STAGES.early).rp;
// negative risk premium (a bounty you cover): add the best folded hands to the widest continue
function loosen(strat, keys, frac){
  const acts = keys.filter(k => k !== 'fold'); if (!acts.length || !(frac > 0.005)) return;
  const tot = {}; for (const h in strat){ const f = strat[h].f; if (f) for (const a of acts) tot[a] = (tot[a] || 0) + (f[a] || 0) * combos(h); }
  const act = acts.slice().sort((a, b) => (tot[b] || 0) - (tot[a] || 0))[0];
  const all = acts.reduce((a, k) => a + (tot[k] || 0), 0);
  let need = all * frac;
  for (const h of act === 'jam' ? ORDER_PUSH : ORDER_OPEN){
    if (need <= 0.5) break;
    const e = strat[h]; if (!e || !e.f || !(e.f.fold > 0.02)) continue;
    const take = Math.min(e.f.fold, need / combos(h));
    e.f.fold -= take; e.f[act] = (e.f[act] || 0) + take; e.near = true; need -= take * combos(h);
  }
}
const BLIND = {SB:0.5, BB:1};
const posted = p => BLIND[p] || 0;
const pIdx = p => POS.indexOf(p);
const r1 = n => Math.round(n * 10) / 10;
const between = (a, b) => POS.filter(p => pIdx(p) > pIdx(a) && pIdx(p) < pIdx(b));
const beforePos = h => POS.slice(0, pIdx(h));
const afterPos = h => POS.slice(pIdx(h) + 1);
const pfPct = (pos, eff) => Math.min(80, RFI_PF[pos] * Math.pow(10 / eff, 0.6));
function openRangeMap(pos, eff){
  const d = depthFor(eff);
  if (d){
    const B = bookStrat('rfi', d, pos);
    const m = {}; let n = 0;
    for (const h in B.strat){ m[h] = B.strat[h].f.raise || 0; n += m[h] * combos(h); }
    if (n >= 20) return m;
  }
  const s = eff <= 12 ? layered(ORDER_PUSH, [{a:'x', to:pfPct(pos, eff)}], 1.6)
                      : layered(ORDER_OPEN, [{a:'x', to:(eff <= 25 ? RFI_MID : RFI_DEEP)[pos]}], 1.5);
  const m = {}; for (const h in s) m[h] = s[h].f.x || 0; return m;
}
function moveKey(strat, from, to){ for (const h in strat){ const f = strat[h].f; if (f && f[from]){ f[to] = (f[to] || 0) + f[from]; f[from] = 0; } } }
function spotTable(sp){
  const t = blankTable(sp.avg || sp.stack);
  t.seats[sp.hero].stack = sp.stack;
  if (sp.vill && sp.vstack) t.seats[sp.vill].stack = sp.vstack;
  return t;
}

const RFI_TIP = {
  '100':'Open 2.5bb: the pool calls too much. Early seats stay tight (multiway pots).',
  '50':'Open 2.3bb. Early seats stay tight; KJo/QJo get dominated.',
  '30':'Open 2.2bb. Small pairs and suited connectors drop from early seats.',
  '20':'Min-raise 2bb. From HJ on, small pairs and weak aces jam instead.',
  '15':'Mostly jam or fold. Min-raise only premiums to trap.',
  '8':'Push or fold. The pool calls wide, so jam value, not offsuit bluffs.'
};
function sbTip(d, D){
  if (d === '100' || d === '50' || d === '30') return `Raise strong hands to ${D.sbOpen}bb, limp the playable middle. If the BB attacks limps, go raise-or-fold.`;
  if (d === '20') return `Jam medium hands, raise premiums to ${D.sbOpen}bb, limp cheap-flop hands.`;
  if (d === '15') return 'Jam most strong hands, min-raise premiums, limp cheap-flop hands.';
  return 'Jam about half your hands, limp some weak ones, fold the rest.';
}
const courseOn = () => typeof store !== 'undefined' && store.src === 'course';
function setSrc(v){
  store.src = v; save();
  buildCache.clear(); PFR_CACHE.clear();
  $('srcBadge').textContent = v === 'course' ? '★ RYE course ranges' : '★ Micro-stakes exploit';
  $('setSrc').value = v;
}
const shareTxt = (strat, keys) => keys.filter(k => k !== 'fold').map(k => `${ACT[k].label.toLowerCase()} ${Math.round(rangeShare(strat, [k]) * 100)}%`).join(', ');
function spRFI(sp, rp){
  const H = sp.hero, S = sp.stack;
  const t = spotTable(sp); setStatus(t, H, (i, hi) => i < hi);
  let wf = 1 - rp * 0.4, extra = '';
  const big = sp.avg && rp > 0.05 && S >= 1.6 * sp.avg;
  if (big){ wf = 1 + rp * 0.8; extra = ' Big stack: open a bit wider, pressure medium stacks.'; }
  const d = depthFor(S);
  // 3-10.5bb: solved push/fold equilibrium instead of one 5-10bb chart
  if (S >= 3 && S <= 10.5 && typeof NASH_PF !== 'undefined'){
    const strat = nashStrat('jam', H, S, 'jam');
    if (rp > 0.05 && !big) tighten(strat, ['jam'], rp * 0.4, ORDER_PUSH);
    if (big) loosen(strat, ['fold','jam'], (wf - 1) * 0.8);
    const keys = ['jam','fold'];
    return {title:`${H} first in, ${r1(S)}bb`, short:`${H} RFI · ${r1(S)}bb`, kind:'RFI', table:t, chart:{kind:'nash'},
      situation:`Everyone folds to you in the ${H}. You have ${r1(S)}bb.`,
      lesson:`${r1(S)}bb is jam or fold: jam about ${Math.round(rangeShare(strat, ['jam']) * 100)}%. ${NASH_NOTE}${rp > 0.05 && !big ? ' Near the money, the weakest jams are cut.' : ''}${extra}`,
      actions:[{k:'fold'},{k:'jam', size:`${r1(S)}bb`}], strat:finalize(strat, keys)};
  }
  if (d){
    const D = DEPTHS[d], B = bookStrat('rfi', d, H);
    if (rp > 0.05 && !big){ tighten(B.strat, ['raise','limp'], rp * 0.4, ORDER_OPEN); tighten(B.strat, ['jam'], rp * 0.4, ORDER_PUSH); }
    const size = H === 'SB' ? D.sbOpen : D.open;
    const actions = [{k:'fold'}];
    if (B.acts.includes('limp')) actions.push({k:'limp', size:'0.5bb'});
    if (B.acts.includes('raise')) actions.push({k:'raise', size:`${size}bb`});
    if (B.acts.includes('jam')) actions.push({k:'jam', size:`${r1(S)}bb`});
    const keys = actions.map(a => a.k);
    return {title:`${H} first in, ${r1(S)}bb`, short:`${H} RFI · ${r1(S)}bb`, kind:'RFI', table:t, chart:{kind:'rfi', d, hero:H},
      situation:`Everyone folds to you in the ${H}. You have ${r1(S)}bb.`,
      lesson:`${D.label} chart: ${shareTxt(B.strat, keys)}. ${H === 'SB' ? sbTip(d, D) : RFI_TIP[d]}${rp > 0.05 && !big ? ' Near the money, the weakest opens are cut.' : ''}${extra}`,
      actions, strat:finalize(B.strat, keys)};
  }
  let strat, keys, actions, lesson;
  if (S <= 12){
    const pct = Math.min(85, pfPct(H, S) * wf);
    strat = layered(ORDER_PUSH, [{a:'jam', to:pct}], 1.6); keys = ['jam','fold'];
    actions = [{k:'fold'},{k:'jam', size:`${r1(S)}bb`}];
    lesson = `${r1(S)}bb is jam or fold. Jam about ${Math.round(pct)}% of hands.`;
  } else if (S <= 25){
    const pct = RFI_MID[H] * wf; const size = H === 'SB' ? 2.5 : 2;
    strat = layered(ORDER_OPEN, [{a:'raise', to:pct}], 1.6);
    split(strat, 'raise', 'jam', h => jamWeight(h) * clamp(1.4 - (S - 14) / 10, 0.2, 1));
    keys = ['jam','raise','fold']; actions = [{k:'fold'},{k:'raise', size:`${size}bb`},{k:'jam', size:`${r1(S)}bb`}];
    lesson = `Play about ${Math.round(pct)}%. Small pairs, weak aces and KQo jam; premiums and suited hands raise to ${size}bb.`;
  } else {
    const pct = RFI_DEEP[H] * wf; const size = H === 'SB' ? 3 : S >= 40 ? 2.3 : 2.1;
    strat = layered(ORDER_OPEN, [{a:'raise', to:pct}], 1.5);
    keys = ['raise','fold']; actions = [{k:'fold'},{k:'raise', size:`${size}bb`}];
    lesson = `Open about ${Math.round(pct)}% to ${size}bb. Suited hands and pairs before offsuit ones.`;
  }
  return {title:`${H} first in, ${r1(S)}bb`, short:`${H} RFI · ${r1(S)}bb`, kind:'RFI', table:t,
    situation:`Everyone folds to you in the ${H}. You have ${r1(S)}bb.`, lesson:lesson + extra, actions, strat:finalize(strat, keys)};
}

function spLimp(sp, rp){
  const H = sp.hero, V = sp.vill, S = sp.stack;
  const eff = Math.min(S, sp.vstack || S);
  const t = spotTable(sp);
  const limpers = [V, ...between(V, H)].slice(0, Math.max(1, sp.limpers || 1));
  const n = limpers.length;
  limpers.forEach(p => { t.seats[p].bet = Math.max(t.seats[p].bet, 1); t.seats[p].tag = 'limp'; });
  setStatus(t, H, (i, hi, pos) => i < hi && !limpers.includes(pos));
  const isBB = H === 'BB', isSB = H === 'SB';
  const passive = isBB ? 'check' : 'fold';
  const who = n > 1 ? `${n} limpers` : `the ${V} limp`;
  let strat, keys, actions, lesson;
  if (eff <= 15){
    const base = isBB ? 34 : isSB ? 38 : RFI_PF[H] * 0.9 + 4;
    const pct = Math.min(75, base * Math.pow(10 / eff, 0.5) / Math.sqrt(n) * (1 - rp * 0.5));
    strat = isSB ? valueThenCall([{a:'jam', to:pct}], pct + 18, 1.8, null, ORDER_PUSH) : layered(ORDER_PUSH, [{a:'jam', to:pct}], 1.8);
    if (isBB) moveKey(strat, 'fold', 'check');
    keys = isSB ? ['jam','call','fold'] : ['jam', passive];
    actions = [{k:passive}, ...(isSB ? [{k:'call', label:'Complete', size:'0.5bb'}] : []), {k:'jam', size:`${r1(eff)}bb`}];
    lesson = `Limpers are weak and rarely call. Jam about ${Math.round(pct)}% over ${who}${isBB ? ', check the rest' : isSB ? ', complete some others' : ''}.`;
  } else {
    const iso = (isBB ? 14 : isSB ? 16 : RFI_DEEP[H] * 0.6) / (1 + 0.3 * (n - 1)) * (1 - rp * 0.3);
    const extra = isBB ? 0 : isSB ? 22 : (H === 'BU' || H === 'CO') ? 9 : 5;
    strat = valueThenCall([{a:'raise', to:iso}], iso + extra * (1 - rp * 0.5), 1.8);
    if (eff <= 25) split(strat, 'raise', 'jam', h => jamWeight(h) * clamp(1.4 - (eff - 16) / 9, 0.2, 1));
    if (isBB) moveKey(strat, 'fold', 'check');
    const isoSize = (isBB || isSB ? 4 : 3) + n;
    keys = [...(eff <= 25 ? ['jam'] : []), 'raise', ...(isBB ? [] : ['call']), passive];
    actions = [{k:passive}];
    if (!isBB) actions.push({k:'call', label:isSB ? 'Complete' : 'Over-limp', size:isSB ? '0.5bb' : '1bb'});
    actions.push({k:'raise', label:'Iso-raise', size:`${isoSize}bb`});
    if (eff <= 25) actions.push({k:'jam', size:`${r1(eff)}bb`});
    lesson = `Iso-raise about ${Math.round(iso)}% to ${isoSize}bb. ` +
      (isBB ? 'Check the rest.' : isSB ? 'Complete wide at a great price.' : 'Small pairs and suited connectors can over-limp.') +
      (eff <= 25 ? ' Pairs and weak aces often just jam.' : '');
  }
  return {title:`${H} vs ${n > 1 ? n + ' limpers' : V + ' limp'}, ${r1(eff)}bb`, short:`${H} vs limp · ${r1(eff)}bb`, kind:'vs limp', table:t,
    situation:`${n > 1 ? `${n} players limp, starting with the ${V},` : `The ${V} limps`} and it's on you in the ${H}. ${r1(eff)}bb effective.`,
    lesson, actions, strat:finalize(strat, keys)};
}

const BB_DEF = {UTG:30, UTG1:33, UTG2:36, HJ:42, CO:50, BU:60, SB:68};
const X3 = {UTG:3.5, UTG1:4, UTG2:4.5, HJ:5, CO:6, BU:8, SB:12};
const X3_IP = {UTG:2.8, UTG1:3.2, UTG2:3.6, HJ:4.5, CO:5.5};
function vsTip(hg, d, V, odds, s3){
  const late = V === 'CO' || V === 'BU' || V === 'SB';
  if (d === '100' || d === '50'){
    if (hg === 'BB') return `3-bet to ${s3}bb for value${late ? ', AJo/KQo included' : ', premiums only'}. Call wide (need ~${odds}%). Vs a 4-bet, keep only QQ+ and AK.`;
    if (hg === 'SB') return `3-bet to ${s3}bb or fold. Flat only pairs and a few suited broadways.`;
    return `3-bet to ${s3}bb ${V === 'CO' ? 'for value plus a few wheel aces' : 'for value only'}. Flat pairs and suited broadways in position.`;
  }
  if (d === '30') return `3-bet to ${s3}bb with premiums, jam TT/AJ/KQ, ${hg === 'BB' ? `call the rest (need ~${odds}%)` : 'flat very little'}.`;
  if (d === '20') return hg === 'BB' ? `No small 3-bets. Jam value, call suited connected hands (need ~${odds}%).` : 'Jam or fold. Flatting wastes fold equity.';
  if (d === '15') return hg === 'BB' ? `Jam wide for value, call hands that flop well (need ~${odds}%).` : 'Re-jam or fold.';
  return 'Jam or fold.';
}
function spOpen(sp, rp){
  const H = sp.hero, V = sp.vill, S = sp.stack, z = sp.open || 2.2;
  const eff = Math.min(S, sp.vstack || S);
  const t = spotTable(sp);
  t.seats[V].bet = z; t.seats[V].tag = 'raise';
  const callers = between(V, H).slice(0, sp.callers || 0);
  callers.forEach(p => { t.seats[p].bet = z; t.seats[p].tag = 'call'; });
  const c = callers.length;
  setStatus(t, H, (i, hi, pos) => i < hi && pos !== V && !callers.includes(pos));
  const pot = potOf(t);
  const szf = clamp(Math.pow(2.1 / z, 1.1), 0.45, 1.15);
  const oop = H === 'BB' || H === 'SB';
  let x, call;
  if (H === 'BB'){ x = X3[V] * Math.pow(1.12, c) * Math.sqrt(szf); call = BB_DEF[V] * szf * Math.pow(0.95, c); }
  else if (H === 'SB'){ x = X3[V] * 1.15 * Math.pow(1.12, c) * Math.sqrt(szf); call = x + 2 * szf; }
  else { x = (X3_IP[V] + (H === 'BU' ? 1 : 0)) * Math.pow(1.12, c) * Math.sqrt(szf); call = x + ({BU:8, CO:5}[H] || 3.5) * szf * Math.pow(0.75, c); }
  x *= 1 - rp * 0.5; call *= 1 - rp * 0.6;
  const size3 = r1(z * (oop ? 4.3 : 3) + z * c);
  const callCost = r1(z - posted(H));
  const odds = Math.round(callCost / (pot + callCost) * 100);
  const d = depthFor(eff);
  const CS = !c && courseOn() && COURSE[d] ? courseStrat(d, H, V, z) : null;
  if (CS){
    const D = DEPTHS[d], SZ = COURSE_SIZES[d], ch = CS.L.c;
    const exp = V === 'SB' ? D.sbOpen : D.open, over = z / exp;
    if (over > 1.3){ tighten(CS.strat, ['call'], clamp((over - 1.15) * 0.5, 0, 0.45), ORDER_OPEN); tighten(CS.strat, ['3b','jam'], clamp((over - 1.15) * 0.3, 0, 0.35), ORDER_VALUE); }
    if (rp > 0.05){ tighten(CS.strat, ['call'], rp * 0.7, ORDER_OPEN); tighten(CS.strat, ['3b','jam'], rp * 0.5, ORDER_VALUE); }
    const s3 = r1(z * (H === 'BB' ? SZ.bb : H === 'SB' ? SZ.sb : SZ.ip));
    const acts = [{k:'fold'}];
    if (CS.acts.includes('call')) acts.push({k:'call', size:`${callCost}bb`});
    if (CS.acts.includes('3b')) acts.push({k:'3b', size:`${s3}bb`});
    if (CS.acts.includes('jam')) acts.push({k:'jam', size:`${r1(eff)}bb`});
    const ks = acts.map(a => a.k);
    const nm = `${CSEAT(d, CS.L.key.split('>')[0])} vs ${CSEAT(d, CS.L.key.split('>')[1])}`;
    let les = `Course ${d}bb ${nm}${CS.L.exact ? '' : ' (closest)'}: ${shareTxt(CS.strat, ks)}. ${SZ.text}`;
    const ct = condText(ch, d); if (ct) les += ' ' + ct;
    if (ch.note) les += ' Note: ' + ch.note;
    if (over > 1.3) les += ` Big ${z}bb open: fold the weakest.`;
    if (rp > 0.05) les += ' Stage: weakest continues cut.';
    return {title:`${H} vs ${V} open, ${r1(eff)}bb`, short:`${H} vs ${V} open · ${r1(eff)}bb`, kind:'vs open', table:t,
      chart:{kind:'course', d, hero:CS.L.key.split('>')[0], vill:CS.L.key.split('>')[1]},
      situation:`The ${V} opens to ${z}bb and it's on you in the ${H}. ${r1(eff)}bb effective.`,
      lesson:les, actions:acts, strat:finalize(CS.strat, ks), handNote:p => planText(ch, p.hand)};
  }
  const B = !c && d ? bookStrat('vs', d, H, V) : null;
  if (B){
    const D = DEPTHS[d];
    const exp = V === 'SB' ? D.sbOpen : D.open, over = z / exp;
    if (over > 1.15){ tighten(B.strat, ['call'], clamp((over - 1) * 0.5, 0, 0.45), ORDER_OPEN); tighten(B.strat, ['3b','jam'], clamp((over - 1) * 0.3, 0, 0.35), ORDER_VALUE); }
    if (rp > 0.05){ tighten(B.strat, ['call'], rp * 0.7, ORDER_OPEN); tighten(B.strat, ['3b','jam'], rp * 0.5, ORDER_VALUE); }
    // short-stack fallacy: at 10-15bb the BB realises equity well (it can check-jam), so vs a
    // late min-raise it defends close to its 30-40bb width
    const sfal = H === 'BB' && eff <= 15.5 && eff >= 8 && over <= 1.15 && ['HJ','CO','BU','SB'].includes(V) && rp <= 0.08 && B.acts.includes('call');
    if (sfal) loosen(B.strat, ['fold','call'], 0.22);
    const s3 = r1(z * (oop ? (D.x3oop || 4) : (D.x3ip || 3)));
    const acts = [{k:'fold'}];
    if (B.acts.includes('call')) acts.push({k:'call', size:`${callCost}bb`});
    if (B.acts.includes('3b')) acts.push({k:'3b', size:`${s3}bb`});
    if (B.acts.includes('jam')) acts.push({k:'jam', size:`${r1(eff)}bb`});
    const ks = acts.map(a => a.k);
    const hg = H === 'BB' ? 'BB' : H === 'SB' ? 'SB' : 'IP';
    let les = `${D.label} chart: ${shareTxt(B.strat, ks)}. ${vsTip(hg, d, V, odds, s3)}`;
    if (over > 1.15) les += ` Big ${z}bb open (chart: ${exp}bb) is usually strong: fold the weakest.`;
    if (rp > 0.05) les += ' Stage: weakest continues cut.';
    if (sfal) les += ' Short-stack fallacy: short stacks realise their equity well (any decent pair or draw can check-jam), so keep defending wide vs late min-raises.';
    return {title:`${H} vs ${V} open, ${r1(eff)}bb`, short:`${H} vs ${V} open · ${r1(eff)}bb`, kind:'vs open', table:t, chart:{kind:'vs', d, hero:H, vill:V},
      situation:`The ${V} opens to ${z}bb and it's on you in the ${H}. ${r1(eff)}bb effective.`,
      lesson:les, actions:acts, strat:finalize(B.strat, ks)};
  }
  let strat, keys, lesson;
  if (eff <= 12){
    const jam = Math.min(70, (H === 'BB' ? X3[V] * 2.8 : H === 'SB' ? X3[V] * 2.3 : x * 2.4) * Math.pow(12 / eff, 0.4) * (1 - rp * 0.6));
    if (H === 'BB'){ strat = valueThenCall([{a:'jam', to:jam}], Math.max(jam, call * 0.7), 1.8, null, ORDER_PUSH); keys = ['jam','call','fold']; }
    else { strat = layered(ORDER_PUSH, [{a:'jam', to:jam}], 1.8); keys = ['jam','fold']; }
    lesson = `No room to 3-bet/fold: re-jam about ${Math.round(jam)}%.` +
      (H === 'BB' ? ` Some hands just call (need ~${odds}%).` : '');
  } else if (eff <= 22){
    const jam = Math.min(60, x * (oop ? 2 : 2.2) * (1 - rp * 0.5));
    const callTo = H === 'BB' ? Math.max(call, jam) : jam + (H === 'SB' ? 1 : 3);
    strat = valueThenCall([{a:'jam', to:jam}], callTo, 1.8, null, ORDER_PUSH);
    if (H !== 'BB') override(strat, ['AA','KK'], 'call', 0.2);
    keys = ['jam','call','fold'];
    lesson = `Re-jam about ${Math.round(jam)}% to take the ${fmt(pot)}bb pot. ` +
      (H === 'BB' ? `Also call some (need ~${odds}%).` : 'A few premiums flat to trap.');
  } else if (eff <= 35){
    const callTo = H === 'BB' ? call : x * 1.6 + (call - x) * 0.7;
    strat = valueThenCall([{a:'3b', to:x * 0.45}, {a:'jam', to:x * 1.6}], callTo, 1.8);
    override(strat, ['A5s','A4s','A3s'], '3b', 0.25);
    keys = ['jam','3b','call','fold'];
    lesson = `3-bet small with premiums and suited-ace bluffs; jam TT/AJ/KQ. ` +
      (H === 'BB' ? `Call wide (need ~${odds}%).` : oop ? 'Rarely flat from the SB.' : 'Flat a few hands in position.');
  } else {
    strat = valueThenCall([{a:'3b', to:x}], call, 1.8);
    override(strat, ['A5s','A4s','A3s'], '3b', H === 'BB' ? 0.45 : 0.35);
    if (H === 'BB') override(strat, ['K9s','Q9s','J9s','76s','65s'], '3b', 0.2);
    keys = ['3b','call','fold'];
    lesson = `3-bet about ${Math.round(x)}% to ${size3}bb (value + suited aces), ` +
      (H === 'BB' ? `call wide (need ~${odds}%).` : oop ? 'flat very little.' : `flat about ${Math.round(call - x)}%.`);
  }
  if (c) lesson += ` ${c} caller${c > 1 ? 's' : ''} in: flat tighter, squeeze more.`;
  if (z >= 3) lesson += ` Big ${z}bb open: tighten up.`;
  const actions = [{k:'fold'}];
  if (keys.includes('call')) actions.push({k:'call', size:`${callCost}bb`});
  if (keys.includes('3b')) actions.push({k:'3b', size:`${size3}bb`});
  if (keys.includes('jam')) actions.push({k:'jam', size:`${r1(eff)}bb`});
  return {title:`${H} vs ${V} open, ${r1(eff)}bb`, short:`${H} vs ${V} open · ${r1(eff)}bb`, kind:'vs open', table:t,
    situation:`The ${V} opens to ${z}bb${c ? `, the ${callers.join(' and ')} call${c > 1 ? '' : 's'},` : ''} and it's on you in the ${H}. ${r1(eff)}bb effective.`,
    lesson, actions, strat:finalize(strat, keys)};
}

function sp3B(sp, rp){
  const H = sp.hero, V = sp.vill, S = sp.stack, z = sp.open || 2.2;
  const eff = Math.min(S, sp.vstack || S);
  const vBlind = V === 'SB' || V === 'BB';
  const ideal = vBlind ? 4.2 * z : 3 * z;
  const y = sp.threeb || r1(ideal);
  const heroIP = vBlind && H !== 'SB';
  const t = spotTable(sp);
  t.seats[H].bet = z; t.seats[H].tag = 'raise';
  t.seats[V].bet = y; t.seats[V].tag = '3-bet';
  setStatus(t, H, (i, hi, pos) => pos !== V);
  const elig = openRangeMap(H, S);
  // a 3-bet from an early seat behind you is a stronger range than one from the button or the blinds
  const vTight = vBlind ? 1 : ({UTG:0.88, UTG1:0.9, UTG2:0.92, HJ:0.96}[V] || 1);
  const m = clamp(0.8 + 0.07 * pIdx(H), 0.8, 1.25) * clamp(Math.pow(ideal / y, 0.6), 0.6, 1.2) * (1 - rp * 0.8) * vTight;
  const popNote = vBlind
    ? ' Blind 3-bets here are mostly value.'
    : ['UTG','UTG1','UTG2','HJ'].includes(V)
      ? ` ${V} 3-bets are strong here: fold a bit more.`
      : ' Late 3-bets are wider but still mostly value.';
  const cost = r1(y - z);
  const pot = potOf(t);
  const odds = Math.round(cost / (pot + cost) * 100);
  const size4 = r1(y * (heroIP ? 2.2 : 2.5));
  // chart book: open, then facing a 3-bet (26bb+)
  const d3 = depthFor(eff);
  const B3 = eff >= 26 && (d3 === '100' || d3 === '50' || d3 === '30') ? bookStrat('v3', d3, H, V) : null;
  if (B3){
    for (const h in B3.strat) B3.strat[h].w = elig[h] || 0;
    const mm = clamp(Math.pow(ideal / y, 0.6), 0.6, 1.2) * (1 - rp * 0.8);
    if (mm < 0.97){ tighten(B3.strat, ['call'], clamp((1 - mm) * 1.2, 0, 0.5), ORDER_OPEN); tighten(B3.strat, ['4b','jam'], clamp((1 - mm) * 0.6, 0, 0.4), ORDER_VALUE); }
    const D = DEPTHS[d3];
    const acts = [{k:'fold'}];
    if (B3.acts.includes('call')) acts.push({k:'call', size:`${cost}bb`});
    if (B3.acts.includes('4b')) acts.push({k:'4b', size:`${size4}bb`});
    if (B3.acts.includes('jam')) acts.push({k:'jam', size:`${r1(eff)}bb`});
    const ks = acts.map(a => a.k);
    const V3_TIP = {
      '100':`Micro 3-bets are value-heavy. 4-bet to ${size4}bb with QQ+/AK (plus a few wheel aces), flat pairs and suited broadways (need ~${odds}%), fold the rest.`,
      '50':`4-bet small with QQ+/AK, jam JJ–TT and AQ, flat pairs and suited broadways.`,
      '30':'Mostly jam or fold. Flat only a few pairs and suited hands.'};
    return {title:`${H} open vs ${V} 3-bet, ${r1(eff)}bb`, short:`${H} vs ${V} 3-bet · ${r1(eff)}bb`, kind:'vs 3-bet', table:t, chart:{kind:'v3', d:d3, hero:H, vill:V},
      situation:`You open the ${H} to ${z}bb and the ${V} 3-bets to ${y}bb. ${r1(eff)}bb effective.`,
      lesson:`${D.label} chart: ${shareTxt(B3.strat, ks)}. ${V3_TIP[d3]}${popNote}${mm < 0.97 ? ' Bigger 3-bet or stage pressure: weakest continues cut.' : ''}`,
      actions:acts, strat:finalize(B3.strat, ks), restricted:true};
  }
  let strat, keys, lesson;
  if (eff <= 16.5){
    // at 10-15bb you only raise hands that are happy to go all-in, so every one of them jams over a 3-bet
    strat = layered(ORDER_PUSH, [{a:'jam', to:110}], 1.5, elig);
    keys = ['jam','fold'];
    lesson = `Jam every hand you opened. No room to flat.`;
  } else if (eff >= 55){
    strat = valueThenCall([{a:'4b', to:9 * m}], (heroIP ? 50 : 36) * m, 3, elig);
    override(strat, ['AA','KK','QQ','AKs'], '4b', 1);
    override(strat, ['AKo'], '4b', 0.7);
    override(strat, ['A5s','A4s'], '4b', 0.3);
    keys = ['4b','call','fold'];
    lesson = `4-bet to ${size4}bb for value plus a few wheel aces; don't jam. ${heroIP ? 'Call plenty in position' : 'Call less out of position'} (need ~${odds}%).`;
  } else if (eff >= 30){
    strat = valueThenCall([{a:'4b', to:5 * m}, {a:'jam', to:17 * m}], (heroIP ? 46 : 34) * m, 3, elig);
    override(strat, ['A5s','A4s'], '4b', 0.3);
    keys = ['jam','4b','call','fold'];
    lesson = `Best hands 4-bet small; TT–JJ and AQ jam. ${heroIP ? 'Flat suited hands and pairs in position.' : 'Flat less out of position.'}`;
  } else {
    if (eff < 24){
      strat = layered(ORDER_PUSH, [{a:'jam', to:48 * m}], 3, elig);
      keys = ['jam','fold'];
      lesson = `Jam or fold: jam about ${Math.round(48 * m)}% of your opens.`;
    } else {
      strat = valueThenCall([{a:'jam', to:42 * m}], 47 * m, 3, elig, ORDER_PUSH);
      keys = ['jam','call','fold'];
      lesson = `Mostly jam or fold: continue with about ${Math.round(42 * m)}% of your opens.`;
    }
  }
  const actions = [{k:'fold'}];
  if (keys.includes('call')) actions.push({k:'call', size:`${cost}bb`});
  if (keys.includes('4b')) actions.push({k:'4b', size:`${size4}bb`});
  if (keys.includes('jam')) actions.push({k:'jam', size:`${r1(eff)}bb`});
  return {title:`${H} open vs ${V} 3-bet, ${r1(eff)}bb`, short:`${H} vs ${V} 3-bet · ${r1(eff)}bb`, kind:'vs 3-bet', table:t,
    situation:`You open the ${H} to ${z}bb and the ${V} 3-bets to ${y}bb. ${r1(eff)}bb effective.`,
    lesson:lesson + popNote, actions, strat:finalize(strat, keys), restricted:true};
}

const JAM_RANGE = {UTG:12, UTG1:13, UTG2:14, HJ:17, CO:23, BU:31, SB:45};
function spJam(sp, rp){
  const H = sp.hero, V = sp.vill, S = sp.stack;
  const J = sp.jam || sp.vstack || S;
  const eff = Math.min(S, J);
  const t = spotTable(sp);
  t.seats[V].stack = J; t.seats[V].bet = J; t.seats[V].tag = 'all-in';
  const callers = between(V, H).slice(0, sp.callers || 0);
  callers.forEach(p => { t.seats[p].bet = Math.min(J, t.seats[p].stack); t.seats[p].tag = 'call'; });
  const c = callers.length;
  setStatus(t, H, (i, hi, pos) => i < hi && pos !== V && !callers.includes(pos));
  const pot = potOf(t) - Math.max(0, J - eff) * (1 + c);
  const cost = r1(eff - posted(H));
  const req = cost / (pot + cost);
  const jr = clamp(JAM_RANGE[V] * Math.pow(10 / J, 0.6), 3, 70);
  const behind = 7 - pIdx(H);
  const covered = S <= J;
  const d = depthFor(eff);
  // heads-up call vs a jam up to 16.5bb: solved push/fold equilibrium
  if (!c && eff >= 3 && eff <= 16.5 && typeof NASH_PF !== 'undefined'){
    const strat = nashStrat('call', `${H}>${V}`, eff, 'call');
    if (strat){
      const tt = (covered ? rp : rp * 0.4) * 1.2;
      if (tt > 0.05) tighten(strat, ['call'], tt, ORDER_VALUE);
      const share = Math.round(rangeShare(strat, ['call']) * 100);
      return {title:`${H} vs ${V} jam, ${r1(J)}bb`, short:`${H} vs ${V} jam · ${r1(J)}bb`, kind:'vs jam', table:t, chart:{kind:'nash'},
        situation:`The ${V} goes all-in for ${r1(J)}bb and it's on you in the ${H}${S < J ? ` — you have ${r1(S)}bb, so you're covered` : ''}.`,
        lesson:`Call about ${share}%. Need ~${Math.round(req * 100)}% (${cost}bb to win ${fmt(pot)}bb). ${NASH_NOTE}` +
          (H === 'SB' ? ' BB still to act: that is already in the solution.' : '') +
          (covered && rp > 0.05 ? ' You are covered: busting costs extra now, so the weakest calls are cut.' : ''),
        actions:[{k:'fold'},{k:'call', size:`${cost}bb`}], strat:finalize(strat, ['call','fold'])};
    }
  }
  const B = !c && (d === '8' || d === '15') ? bookStrat('cj', d, H, V) : null;
  if (B){
    const D = DEPTHS[d];
    const tt = (covered ? rp : rp * 0.4) * 1.2;
    if (tt > 0.05) tighten(B.strat, ['call'], tt, ORDER_VALUE);
    const share = Math.round(rangeShare(B.strat, ['call']) * 100);
    return {title:`${H} vs ${V} jam, ${r1(J)}bb`, short:`${H} vs ${V} jam · ${r1(J)}bb`, kind:'vs jam', table:t, chart:{kind:'cj', d, hero:H, vill:V},
      situation:`The ${V} goes all-in for ${r1(J)}bb and it's on you in the ${H}${S < J ? ` — you have ${r1(S)}bb, so you're covered` : ''}.`,
      lesson:`${D.label} chart: call about ${share}%. Need ~${Math.round(req * 100)}% (${cost}bb to win ${fmt(pot)}bb). The pool jams tight, so call tighter than a calculator; wider vs maniacs.` +
        (H === 'SB' ? ' BB still to act: tighten.' : '') +
        (covered && rp > 0.05 ? ' You are covered: busting costs extra now.' : ''),
      actions:[{k:'fold'},{k:'call', size:`${cost}bb`}], strat:finalize(B.strat, ['call','fold'])};
  }
  let pct = jr * clamp(2.35 - 2.6 * req, 0.2, 1.6) * Math.pow(0.82, behind) * Math.pow(0.55, c);
  pct *= 1 - (covered ? rp : rp * 0.4) * 1.6;
  pct = clamp(pct, 1.5, 90);
  const strat = layered(ORDER_VALUE, [{a:'call', to:pct}], 1.8);
  return {title:`${H} vs ${V} jam, ${r1(J)}bb`, short:`${H} vs ${V} jam · ${r1(J)}bb`, kind:'vs jam', table:t,
    situation:`The ${V} goes all-in for ${r1(J)}bb${c ? `, the ${callers.join(' and ')} call${c > 1 ? '' : 's'},` : ''} and it's on you in the ${H}${S < J ? ` — you have ${r1(S)}bb, so you're covered` : ''}.`,
    lesson:`Need ~${Math.round(req * 100)}% (${cost}bb to win ${fmt(pot)}bb). ${V} jams ~top ${Math.round(jr)}%; call about ${Math.round(pct)}%.` +
      (behind ? ` ${behind} still to act: tighten.` : '') +
      (c ? ' Caller in between: premiums only.' : '') +
      (covered && rp > 0.05 ? ' You are covered: busting costs extra now.' : ''),
    actions:[{k:'fold'},{k:'call', size:`${cost}bb`}], strat:finalize(strat, ['call','fold'])};
}

const REJAM_W = {UTG1:.85, UTG2:.9, HJ:.95, CO:1, BU:1.15, SB:1.2, BB:1.25};
function spOpenJam(sp, rp){
  const H = sp.hero, V = sp.vill, S = sp.stack, z = sp.open || 2.2;
  const J = sp.jam || sp.vstack || S;
  const eff = Math.min(S, J);
  const vi = pIdx(V);
  const t = spotTable(sp);
  t.seats[H].bet = z; t.seats[H].tag = 'raise';
  t.seats[V].stack = J; t.seats[V].bet = J; t.seats[V].tag = 'all-in';
  setStatus(t, H, (i, hi, pos) => pos !== V && i < vi);
  const dead = 1 + (H !== 'SB' && V !== 'SB' ? 0.5 : 0) + (H !== 'BB' && V !== 'BB' ? 1 : 0);
  const cost = r1(eff - z);
  const req = cost / (2 * eff + dead);
  let frac = clamp((1.5 - 2.4 * req) * REJAM_W[V] * (0.85 + 0.05 * pIdx(H)) * Math.pow(0.9, 7 - vi), 0.12, 1);
  frac *= 1 - (S <= J ? rp : rp * 0.4) * 1.4;
  const strat = layered(ORDER_VALUE, [{a:'call', to:frac * 100}], 3, openRangeMap(H, S));
  return {title:`${H} open vs ${V} jam, ${r1(J)}bb`, short:`${H} vs ${V} re-jam · ${r1(J)}bb`, kind:'vs re-jam', table:t,
    situation:`You open the ${H} to ${z}bb and the ${V} moves all-in for ${r1(J)}bb.`,
    lesson:`Need ~${Math.round(req * 100)}% (${cost}bb to win ${fmt(z + eff + dead)}bb). Continue with about ${Math.round(frac * 100)}% of your opens.`,
    actions:[{k:'fold'},{k:'call', size:`${cost}bb`}], strat:finalize(strat, ['call','fold']), restricted:true};
}

function solveSpot(sp){
  const rp = rpOf(sp);
  let b = ({rfi:spRFI, limp:spLimp, open:spOpen, jam:spJam, '3b':sp3B, ojam:spOpenJam})[sp.scen](sp, Math.max(0, rp));
  if (rp < -0.02 && b.strat){ const keys = b.actions.map(a => a.k); loosen(b.strat, keys, Math.min(0.6, -rp * 1.6)); b.strat = finalize(b.strat, keys); b = Object.assign({}, b, {lesson:`${b.lesson} Bounty you cover: continue wider.`}); }
  // exact all-in maths when a tournament context (ICM payouts and/or bounties) is set
  const tctx = typeof stageCtx === 'function' ? stageCtx(sp) : sp.ctx;
  const m = tctx ? applyTourney(b, tctx === sp.ctx ? sp : Object.assign({}, sp, {ctx:tctx})) : null;
  if (m) b = m;
  // villain profile: the math path already used it for the villain's range
  else if (sp.prof) b = applyProfile(b, sp);
  if (sp.prof && b.table && !(b.table.prof)) b.table = Object.assign({}, b.table, {prof:{type:sp.prof, seats:profSeats(b, sp)}});
  if (sp.prof && PROFILES[sp.prof]) b = Object.assign({}, b, {situation:`${b.situation} ${sp.scen === 'rfi' ? 'Players behind' : 'Villain'}: ${PROFILES[sp.prof].label.toLowerCase()}.`});
  if (tctx && b.math) b = Object.assign({}, b, {tctx, situation:`${b.situation} ${ctxText(tctx, sp)}`});
  // chip-EV spots with no bounty, profile or tournament context: grade with the RYE free ranges when loaded
  if (!tctx && !sp.prof && Math.abs(rp) < 0.02 && typeof rfOverlay === 'function') b = rfOverlay(sp, b);
  if (sp.note) b = Object.assign({}, b, {situation:`${sp.note} ${b.situation}`});
  return b;
}

/* extra quiz spot types, built from the same engine */
Object.assign(TEMPLATES, {
  g_rfi:{name:'First in', build:solveSpot,
    gen:r => ({scen:'rfi', hero:pick(r, POS.slice(0, 7)), stack:pick(r, [8,11,13,16,19,23,27,33,45,70])})},
  g_limp:{name:'Facing a limp', build:solveSpot,
    gen:r => { const hero = pick(r, ['HJ','CO','BU','SB','BB']); const vill = pick(r, beforePos(hero)); const room = 1 + between(vill, hero).length;
      return {scen:'limp', hero, vill, limpers:Math.min(room, pick(r, [1,1,1,2])), stack:pick(r, [10,12,14,18,22,30,40])}; }},
  g_bb:{name:'Big blind vs any open', build:solveSpot,
    gen:r => { const vill = pick(r, ['UTG','UTG1','UTG2','HJ','CO','BU','SB']);
      return {scen:'open', hero:'BB', vill, open:vill === 'SB' ? pick(r, [2.5,3]) : pick(r, [2,2,2.2,2.5,3]), callers:vill === 'SB' ? 0 : pick(r, [0,0,0,1]), stack:pick(r, [10,14,18,24,32,45,60])}; }},
  g_sb:{name:'Small blind vs open', build:solveSpot,
    gen:r => ({scen:'open', hero:'SB', vill:pick(r, ['UTG2','HJ','CO','BU']), open:pick(r, [2,2.2,2.5]), stack:pick(r, [12,18,24,32,45,60])})},
  g_cold:{name:'In position vs open', build:solveSpot,
    gen:r => { const vill = pick(r, ['UTG','UTG1','UTG2','HJ','CO']); const hero = pick(r, afterPos(vill).filter(p => p !== 'SB' && p !== 'BB'));
      return {scen:'open', hero, vill, open:pick(r, [2,2.2,2.5]), callers:between(vill, hero).length ? pick(r, [0,0,1]) : 0, stack:pick(r, [12,18,24,32,45,60])}; }},
  g_3b:{name:'Open, then 3-bet', build:solveSpot,
    gen:r => { const hero = pick(r, ['UTG','UTG1','UTG2','HJ','CO','BU','SB']);
      return {scen:'3b', hero, vill:pick(r, afterPos(hero)), open:hero === 'SB' ? 3 : pick(r, [2,2.2,2.3]), stack:pick(r, [26,32,40,50,60,80])}; }},
  g_ojam:{name:'Open, then re-jammed', build:solveSpot,
    gen:r => { const hero = pick(r, ['UTG','UTG1','UTG2','HJ','CO','BU']);
      return {scen:'ojam', hero, vill:pick(r, afterPos(hero)), open:pick(r, [2,2.2]), stack:pick(r, [20,25,30,40]), jam:pick(r, [10,12,15,18,22])}; }},
  g_jam:{name:'Facing an all-in', build:solveSpot,
    gen:r => { const vill = pick(r, ['UTG','UTG1','UTG2','HJ','CO','BU','SB']);
      return {scen:'jam', hero:pick(r, afterPos(vill)), vill, stack:pick(r, [10,15,20,30]), jam:pick(r, [6,8,10,12,15])}; }}
});

