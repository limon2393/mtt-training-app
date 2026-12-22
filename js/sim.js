/* ================= TOURNAMENT SIMULATOR =================
   Rounds of 50+ hands in one tournament situation you set up:
   stage, field size and players left, format (NLH / PKO / Mystery bounty),
   stack sizes and the kind of field. Every hand is dealt into a realistic spot,
   preflop through river, and graded with the stage, stack and bounty adjustments:
     - risk premium by stage and players left, scaled by your stack against the
       average (medium stacks feel ICM most; short stacks and big stacks least)
       and by who covers whom;
     - bounties you can win lower the equity you need (negative risk premium);
       mystery bounties only count once they are live (in the money);
     - exact ICM / bounty maths for all-ins where the stage has a payout model;
     - villain types drawn from the field you picked. */

const SIM_STAGES = {
  early: {label:'Early / middle', eng:'mid',    avg:45, tip:'Chip EV with a light ante game: open wide late, defend your big blind, punish limpers.'},
  late:  {label:'Near bubble',     eng:'late',   avg:30, tip:'Pressure is building. Medium stacks (about 15–35bb) should avoid marginal all-ins against stacks that cover them; big stacks start attacking.'},
  bubble:{label:'Bubble',          eng:'bubble', avg:27, tip:'The biggest ICM spot before the final table. Call all-ins far tighter than the pot odds say (10-20bb vs a jam: about QQ+ in a medium field, JJ+ small field, KK+ huge field). But re-jam wide over big stacks that open wide: they can only call a small part. Big stacks open and isolate relentlessly.'},
  itm:   {label:'In the money',    eng:'itm',    avg:30, tip:'Just after the bubble the pressure drops: re-steal and gamble more with short stacks, many players loosen up to build a stack.'},
  day2:  {label:'Day 2 (deep ITM)',eng:'day2',   avg:35, tip:'Pay jumps grow toward the final table. Medium stacks tighten again from about two tables out; big stacks pressure them.'},
  ft:    {label:'Final table',     eng:'ft',     avg:30, tip:'Pressure is highest for the middle stacks. The chip leader and the shortest stack play freer; target the stacks that fear busting.'}
};
const SIM_TYPES = {
  nlh:{label:'Normal NLH', tip:''},
  pko:{label:'Bounty (PKO)', tip:'PKO: when you cover someone, their bounty lowers the equity you need, so call, isolate and jam wider. When you are covered, play close to normal.'},
  mystery:{label:'Mystery bounty', tip:'Mystery bounty: bounties only go live in the money. Value each knockout at the average remaining bounty; once the big ones are gone, tighten back to normal.'}
};
const SIM_STACKS = [
  {id:'5-10', lo:5, hi:10}, {id:'10-15', lo:10, hi:15}, {id:'15-20', lo:15, hi:20},
  {id:'20-30', lo:20, hi:30}, {id:'30-50', lo:30, hi:50}, {id:'50+', lo:50, hi:100}
];
const SIM_FIELDS = {
  micro:{label:'Micro pool (mixed)', mix:{'':0.45, fish:0.25, reg:0.15, nit:0.1, maniac:0.05}},
  soft: {label:'Soft (many recreationals)', mix:{'':0.3, fish:0.45, maniac:0.1, nit:0.1, reg:0.05}},
  tough:{label:'Tough (mostly regs)', mix:{'':0.35, reg:0.5, nit:0.1, fish:0.05}}
};
const SIM_POOL_TIP = 'Pool habits to exploit: the micro field c-bets too often and rarely check-raises, under-bluffs big river bets, and folds its big blind too much. Steal wide, check-raise more, fold more to big river bets.';
const SIM_DEFAULT = {stage:'late', entrants:1000, left:null, type:'nlh', stacks:['mix'], field:'micro', hands:50};
const SIM_KIND_LABEL = {rfi:'First in: open or jam', bbdef:'Big blind defence', sbdef:'Small blind vs open', ipdef:'In position vs open', vs3b:'Facing a 3-bet', calljam:'Calling an all-in', ojam:'Open, then re-jammed', limp:'Vs limpers', cbet:'Flop c-bet', vcbet:'Facing a flop c-bet', barrel:'Turn barrel', rcall:'River: facing a bet'};
const SIM_STREET = {cbet:'Flop', vcbet:'Flop', barrel:'Turn', rcall:'River'};

const paidOf = n => Math.max(2, Math.round(n * 0.15));
function simBand(cfg){
  const N = cfg.entrants, P = paidOf(N);
  return ({early:[Math.min(N, Math.ceil(P * 1.6)), N], late:[P + 4, Math.max(P + 5, Math.round(P * 1.6))], bubble:[P + 1, P + 5],
    itm:[Math.min(P, Math.max(20, Math.round(P * 0.5))), P], day2:[Math.min(19, P), Math.max(19, Math.round(P * 0.5))], ft:[2, 10]})[cfg.stage];
}
function simDefaultLeft(cfg){
  const N = cfg.entrants, P = paidOf(N);
  return ({early:Math.round(N * 0.6), late:Math.round(P * 1.2) + 2, bubble:P + 2, itm:Math.round(P * 0.85), day2:Math.max(19, Math.round(P * 0.3)), ft:9})[cfg.stage];
}
function simFix(cfg){
  cfg.entrants = clamp(Math.round(+cfg.entrants || 1000), 20, 100000);
  const [lo, hi] = simBand(cfg);
  if (!(cfg.left >= lo && cfg.left <= hi)) cfg.left = clamp(simDefaultLeft(cfg), lo, hi);
  if (!cfg.stacks || !cfg.stacks.length) cfg.stacks = ['mix'];
  cfg.hands = Math.max(50, +cfg.hands || 50);
  return cfg;
}
function simCfg(){ return simFix(Object.assign({}, SIM_DEFAULT, store.simCfg || {})); }

/* ---- stage pressure ---- */
function simBaseRP(cfg){
  const P = paidOf(cfg.entrants), L = cfg.left;
  switch (cfg.stage){
    case 'early': return 0.02;
    case 'late': return 0.06 + 0.12 * clamp(1 - (L - P) / Math.max(1, P * 0.6), 0, 1);
    case 'bubble': return 0.28;
    case 'itm': return 0.06 + 0.05 * clamp((1 - L / P) * 2, 0, 1);
    case 'day2': return 0.1 + 0.1 * clamp(1 - (L - 10) / Math.max(1, P * 0.5 - 10), 0, 1);
    case 'ft': return ({10:0.26, 9:0.24, 8:0.23, 7:0.22, 6:0.2, 5:0.19, 4:0.17, 3:0.15, 2:0.06})[L] || 0.22;
  }
  return 0.03;
}
// medium stacks feel ICM most; short stacks and big stacks least
function simStackFactor(stage, s){
  if (stage === 'early') return 1;
  if (s < 0.4) return stage === 'ft' ? 0.6 : 0.5;
  if (s < 0.75) return 1;
  if (s < 1.6) return 1.25;
  return stage === 'ft' ? 0.55 : 0.5;
}
const simBountyLive = cfg => cfg.type === 'pko' || (cfg.type === 'mystery' && ['itm','day2','ft'].includes(cfg.stage));

/* ---- spot kinds ---- */
function simWeights(S, cfg){
  const w = S <= 10 ? {rfi:35, calljam:30, bbdef:20, sbdef:8, limp:7}
    : S <= 15 ? {rfi:26, calljam:18, bbdef:14, sbdef:6, ipdef:7, limp:7, cbet:11, vcbet:11}
    : S <= 20 ? {rfi:21, calljam:11, ojam:7, bbdef:13, sbdef:5, ipdef:7, limp:5, cbet:11, vcbet:11, barrel:4, rcall:5}
    : S <= 30 ? {rfi:17, calljam:6, ojam:7, bbdef:11, sbdef:5, ipdef:7, vs3b:6, limp:5, cbet:11, vcbet:11, barrel:7, rcall:7}
    : {rfi:15, ojam:3, bbdef:11, sbdef:5, ipdef:8, vs3b:9, limp:5, cbet:13, vcbet:13, barrel:9, rcall:9};
  if (cfg.stage === 'bubble' || cfg.stage === 'ft'){ w.calljam = (w.calljam || 4) + 4; w.rfi += 3; }
  return w;
}
function wpick(r, w){ let t = 0; for (const k in w) t += w[k]; let x = r() * t; for (const k in w){ x -= w[k]; if (x <= 0) return k; } return Object.keys(w)[0]; }
function simStack(cfg, r){
  let ids = cfg.stacks;
  if (ids.includes('mix')) ids = ({early:['20-30','30-50','30-50','50+','50+','15-20'], late:['10-15','15-20','20-30','20-30','30-50','5-10'], bubble:['5-10','10-15','15-20','20-30','30-50'],
    itm:['5-10','10-15','15-20','20-30','30-50'], day2:['10-15','15-20','20-30','30-50','30-50','50+'], ft:['5-10','10-15','15-20','20-30','30-50','50+']})[cfg.stage];
  const B = SIM_STACKS.find(x => x.id === pick(r, ids)) || SIM_STACKS[3];
  return Math.round((B.lo + r() * (B.hi - B.lo)) * 2) / 2;
}
const vsOpenSize = (S, V, r) => { const D = DEPTHS[depthFor(Math.max(S, 5))] || DEPTHS['30']; return V === 'SB' ? D.sbOpen : pick(r, [D.open, D.open, D.open + 0.2]); };
function simKindParams(kind, S, r){
  const late = ['UTG','UTG1','UTG2','HJ','CO','BU'];
  const cover = () => r1(S * pick(r, [0.35, 0.6, 0.85, 1.2, 1.6, 2.4]));
  switch (kind){
    case 'rfi': return {tid:'g_rfi', scen:'rfi', hero:pick(r, ['UTG','UTG1','UTG2','HJ','CO','CO','BU','BU','SB']), stack:S};
    case 'bbdef': { const vill = pick(r, ['UTG','UTG1','UTG2','HJ','CO','BU','BU','SB','SB']); return {tid:'g_bb', scen:'open', hero:'BB', vill, open:vsOpenSize(S, vill, r), stack:S, vstack:cover()}; }
    case 'sbdef': { const vill = pick(r, ['UTG2','HJ','CO','BU','BU']); return {tid:'g_sb', scen:'open', hero:'SB', vill, open:vsOpenSize(S, vill, r), stack:S, vstack:cover()}; }
    case 'ipdef': { const vill = pick(r, ['UTG','UTG1','UTG2','HJ','CO']); const hero = pick(r, afterPos(vill).filter(p => p !== 'SB' && p !== 'BB')); return {tid:'g_cold', scen:'open', hero, vill, open:vsOpenSize(S, vill, r), stack:S, vstack:cover()}; }
    case 'vs3b': { const hero = pick(r, ['UTG','UTG1','UTG2','HJ','CO','BU','BU','SB']); return {tid:'g_3b', scen:'3b', hero, vill:pick(r, afterPos(hero)), open:hero === 'SB' ? 3 : (DEPTHS[depthFor(S)] || DEPTHS['30']).open, stack:S, vstack:cover()}; }
    case 'calljam': { const vill = pick(r, ['UTG','UTG2','HJ','CO','BU','BU','SB','SB']); const hero = vill === 'SB' ? 'BB' : pick(r, ['BB','BB','BB','SB', ...afterPos(vill).filter(p => p !== 'SB' && p !== 'BB')].filter(p => pIdx(p) > pIdx(vill)));
      return {tid:'g_jam', scen:'jam', hero, vill, stack:S, jam:Math.max(4, r1(Math.min(25, S * pick(r, [0.4, 0.6, 0.8, 1, 1.3, 1.8]))))}; }
    case 'ojam': { const hero = pick(r, late); const vill = pick(r, afterPos(hero)); return {tid:'g_ojam', scen:'ojam', hero, vill, open:2.2, stack:S, jam:Math.max(7, r1(Math.min(25, S * pick(r, [0.4, 0.6, 0.8, 1.1]))))}; }
    case 'limp': { const hero = pick(r, ['HJ','CO','BU','BU','SB','BB']); const vill = pick(r, beforePos(hero)); const room = 1 + between(vill, hero).length;
      return {tid:'g_limp', scen:'limp', hero, vill, limpers:Math.min(room, pick(r, [1,1,1,2])), stack:S}; }
    default: { // postflop
      const p = {tid:'p_' + kind, ...genPost(kind)(r)};
      if (kind === 'vcbet' && r() < 0.55){ p.pt = 'srp'; p.cal = 'BB'; p.agg = pick(r, ['UTG','HJ','CO','BU','BU','SB']); }
      p.stack = Math.max(S, kind === 'barrel' || kind === 'rcall' ? 20 : 12);
      return p;
    }
  }
}
function simProfile(cfg, r){ const m = (SIM_FIELDS[cfg.field] || SIM_FIELDS.micro).mix; const k = wpick(r, m); return k || null; }

// one spot of the round: params + the tournament context
function simParams(cfg, r){
  const St = SIM_STAGES[cfg.stage], avg = St.avg;
  const S = simStack(cfg, r);
  const kind = wpick(r, simWeights(S, cfg));
  const p = simKindParams(kind, S, r);
  const post = p.scen === 'post';
  const heroS = p.stack;
  const vS = p.scen === 'jam' || p.scen === 'ojam' ? p.jam : p.vstack || (post ? r1(heroS * pick(r, [0.6, 1, 1.5])) : null);
  const heroCovers = vS != null && heroS >= vS, villCovers = vS != null && vS > heroS;
  let rp = simBaseRP(cfg) * simStackFactor(cfg.stage, heroS / avg) * (villCovers ? 1.15 : heroCovers ? 0.8 : 1);
  let ctx = null, bb = 0;
  const live = simBountyLive(cfg);
  if (live){
    const mult = cfg.type === 'mystery' ? pick(r, [0.5, 0.8, 1, 1.2, 1.6]) : pick(r, [0.5, 1, 1, 1.5, 2, 3]) * ({early:1, late:0.85, bubble:0.8, itm:0.75, day2:0.7, ft:0.7})[cfg.stage];
    bb = r1(avg * (cfg.type === 'mystery' ? 0.5 : 0.25) * mult);
    ctx = {pko:true, mystery:cfg.type === 'mystery', buyin:11, bounty:r1(bb * 11 / avg), startBB:avg};
    if (heroCovers) rp -= clamp(bb / (Math.min(heroS, vS) * 2.5), 0.03, 0.2);
    else if (villCovers) rp += 0.01;
  }
  // every stage past the early levels has a payout model sized to the field (exact ICM for all-ins)
  const preset = stagePreset(cfg.stage, cfg.entrants, cfg.left);
  if (preset){
    const P = PAY_PRESETS[preset];
    const others = Array.from({length:Math.max(0, P.n - 2)}, () => r1(avg * pick(r, [0.3, 0.5, 0.8, 1, 1.2, 1.6, 2.2])));
    ctx = Object.assign(ctx || {}, {icm:true, preset, others});
  }
  p.stage = St.eng; p.avg = avg; p.rp = Math.round(rp * 1000) / 1000;
  if (ctx) p.ctx = ctx;
  const prof = simProfile(cfg, r); if (prof) p.prof = prof;
  p.sim = kind;
  const P = paidOf(cfg.entrants);
  const bits = [`${St.label}: ${cfg.stage === 'ft' ? `${cfg.left} left` : `${cfg.left} of ${cfg.entrants} left, ${P} paid`}.`, `Average stack ${avg}bb.`];
  if (vS != null && !post) bits.push(heroCovers ? 'You cover them.' : 'They cover you.');
  if (live) bits.push(heroCovers ? `Their bounty ≈ ${bb}bb to you.` : cfg.type === 'mystery' ? 'Mystery bounties are live.' : 'Bounties in play.');
  else if (cfg.type === 'mystery') bits.push('Mystery bounties are not live yet (they start in the money).');
  p.note = bits.join(' ');
  p.chip = [St.label, cfg.stage === 'ft' ? `${cfg.left} left` : `${cfg.left}/${cfg.entrants} left`, cfg.type !== 'nlh' ? (live ? (heroCovers ? `bounty ≈${bb}bb` : SIM_TYPES[cfg.type].label) : 'bounties not live') : ''].filter(Boolean).join(' · ');
  return p;
}
function simDeal(cfg, r = rand){
  // early stage (chip EV): some postflop hands come from the solved library instead of the model
  if (cfg.stage === 'early' && SOLV.ready && r() < 0.18){
    const p = solvParams(r);
    if (p){ const St = SIM_STAGES[cfg.stage]; Object.assign(p, {stage:St.eng, sim:{cbet:'cbet', vcbet:'vcbet', barrel:'barrel', rcall:'rcall'}[p.dec], chip:`${St.label} · solver spot`}); return {params:p, answer:null, score:null, verdict:null}; }
  }
  for (let t = 0; t < 12; t++){
    try { const p = simParams(cfg, r); const q = dealFor(p, r, 0.2); if (q) return q; } catch (e) {}
  }
  return makeSpot('g_rfi');
}

/* ---- setup dialog ---- */
const SIM = {cfg:null, busy:false};
function openSimSetup(){
  SIM.cfg = simCfg();
  renderSimForm();
  openPop('simPop');
}
function simChips(name, opts, sel, multi){
  return `<div class="chips" data-sim="${name}"${multi ? ' data-multi="1"' : ''}>${opts.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${multi ? sel.includes(v) : sel === v}">${esc(l)}</button>`).join('')}</div>`;
}
function renderSimForm(){
  const c = SIM.cfg, P = paidOf(c.entrants), [lo, hi] = simBand(c);
  $('simForm').innerHTML = `
    <div class="fld"><span class="fl">Stage</span>${simChips('stage', Object.entries(SIM_STAGES).map(([k, v]) => [k, v.label]), c.stage)}</div>
    <div class="sim-row">
      <label class="fld"><span class="fl">Entrants</span><input id="simN" type="number" min="20" max="100000" step="1" value="${c.entrants}" inputmode="numeric"></label>
      <label class="fld"><span class="fl">Players left</span><input id="simLeft" type="number" min="${lo}" max="${hi}" step="1" value="${c.left}" inputmode="numeric"></label>
    </div>
    <p class="hint sim-band">${P} paid (15%). ${SIM_STAGES[c.stage].label}: ${lo}–${hi} players left.</p>
    <div class="fld"><span class="fl">Format (always No-Limit Hold'em)</span>${simChips('type', Object.entries(SIM_TYPES).map(([k, v]) => [k, v.label]), c.type)}</div>
    <div class="fld"><span class="fl">Your stack (pick one or more)</span>${simChips('stacks', [['mix', 'Realistic mix'], ...SIM_STACKS.map(s => [s.id, s.id + 'bb'])], c.stacks, true)}</div>
    <div class="fld"><span class="fl">Field</span>${simChips('field', Object.entries(SIM_FIELDS).map(([k, v]) => [k, v.label]), c.field)}</div>
    <div class="fld"><span class="fl">Hands per round</span>${simChips('hands', [['50', '50'], ['75', '75'], ['100', '100']], String(c.hands))}</div>
    ${c.type === 'mystery' && !simBountyLive(c) ? '<p class="hint sim-warn">Mystery bounties start in the money, so this stage plays as normal NLH. Pick In the money, Day 2 or Final table to train the bounty phase.</p>' : ''}
    ${c.stacks.length === 1 && c.stacks[0] === '5-10' ? '<p class="hint">5–10bb is push/fold: no postflop spots at this depth.</p>' : ''}`;
  $('simGo').textContent = `Deal ${c.hands} hands`;
  $('simInfo').textContent = '';
}
function initSim(){
  $('simForm').addEventListener('click', e => {
    const b = e.target.closest('[data-sim] button'); if (!b) return;
    const g = b.parentElement, name = g.dataset.sim, v = b.dataset.v, c = SIM.cfg;
    if (g.dataset.multi){
      if (v === 'mix') c.stacks = ['mix'];
      else { c.stacks = c.stacks.filter(x => x !== 'mix'); c.stacks = c.stacks.includes(v) ? c.stacks.filter(x => x !== v) : [...c.stacks, v]; if (!c.stacks.length) c.stacks = ['mix']; }
    } else c[name] = name === 'hands' ? +v : v;
    if (name === 'stage') c.left = null;
    simFix(c); renderSimForm();
  });
  $('simForm').addEventListener('change', e => {
    const c = SIM.cfg;
    if (e.target.id === 'simN'){ c.entrants = +e.target.value; c.left = null; }
    if (e.target.id === 'simLeft') c.left = +e.target.value;
    simFix(c); renderSimForm();
  });
  $('simGo').onclick = () => startSim(SIM.cfg);
}
async function startSim(cfg){
  if (SIM.busy) return;
  SIM.busy = true; store.simCfg = {...cfg}; save();
  const quiz = [], n = cfg.hands;
  $('simGo').disabled = true;
  if (cfg.stage === 'early' && !SOLV.ready){ $('simInfo').textContent = 'Loading solved spots…'; try { await solvPreload(5); } catch (e) {} }
  for (let i = 0; i < n; i++){
    quiz.push(simDeal(cfg));
    if (i % 5 === 4){ $('simInfo').textContent = `Dealing… ${i + 1}/${n}`; await new Promise(r => setTimeout(r, 0)); }
  }
  $('simGo').disabled = false; SIM.busy = false;
  closePops();
  S.simCfg = {...cfg};
  startQuizPack('sim', `Simulator: ${SIM_STAGES[cfg.stage].label}`, simDesc(cfg), quiz);
}
function simDesc(c){
  const st = c.stacks.includes('mix') ? 'realistic stack mix' : c.stacks.map(x => x + 'bb').join(', ');
  return `${SIM_TYPES[c.type].label} · ${c.stage === 'ft' ? `${c.left} left` : `${c.left}/${c.entrants} left, ${paidOf(c.entrants)} paid`} · ${st} · ${SIM_FIELDS[c.field].label.toLowerCase()} · ${c.hands} hands, preflop to river.`;
}

/* ---- end-of-round report ---- */
function simGroup(rows, keyFn){
  const g = {};
  for (const q of rows){ const k = keyFn(q); const x = g[k] || (g[k] = {n:0, sum:0, ok:0}); x.n++; x.sum += q.score; if (q.verdict === 'best' || q.verdict === 'good') x.ok++; }
  return Object.entries(g).map(([k, x]) => ({k, n:x.n, avg:Math.round(x.sum / x.n), acc:Math.round(x.ok / x.n * 100)}));
}
function saveSimRound(cfg, quiz){
  const done = quiz.filter(q => q.answer);
  if (!done.length) return null;
  const R = {at:Date.now(), cfg:{stage:cfg.stage, type:cfg.type, left:cfg.left, entrants:cfg.entrants, stacks:cfg.stacks, field:cfg.field},
    n:done.length, avg:Math.round(done.reduce((a, q) => a + q.score, 0) / done.length),
    acc:Math.round(done.filter(q => q.verdict === 'best' || q.verdict === 'good').length / done.length * 100)};
  store.simRounds = [R, ...(store.simRounds || [])].slice(0, 40);
  save();
  return R;
}
function renderSimReport(){
  const cfg = S.simCfg || simCfg(), quiz = S.quiz, done = quiz.filter(q => q.answer);
  if (!S.simSaved){ saveSimRound(cfg, quiz); S.simSaved = true; }
  const avg = done.length ? Math.round(done.reduce((a, q) => a + q.score, 0) / done.length) : 0;
  const c = {best:0, good:0, inaccuracy:0, mistake:0}; done.forEach(q => { c[q.verdict === 'timeout' ? 'mistake' : q.verdict]++; });
  const streets = simGroup(done, q => SIM_STREET[q.params.sim] || 'Preflop');
  const order = ['Preflop','Flop','Turn','River'];
  streets.sort((a, b) => order.indexOf(a.k) - order.indexOf(b.k));
  const kinds = simGroup(done, q => q.params.sim || 'other').sort((a, b) => a.avg - b.avg);
  const weakest = kinds.find(k => k.n >= 3 && k.avg < 75);
  const same = (store.simRounds || []).filter(x => x.cfg.stage === cfg.stage && x.cfg.type === cfg.type).slice(0, 10).reverse();
  const tips = [SIM_STAGES[cfg.stage].tip, SIM_TYPES[cfg.type].tip, cfg.field !== 'tough' ? SIM_POOL_TIP : ''].filter(Boolean);
  const rows = quiz.map((q, i) => {
    if (!q.answer) return '';
    const b = built(q.params); const f = spotF(b, q.params);
    const bestK = Object.keys(f).sort((x, y) => f[y] - f[x])[0];
    const V = VERDICT[q.verdict];
    return `<tr class="clk" tabindex="0" data-i="${i}"><td>${i + 1}</td><td>${esc(SIM_KIND_LABEL[q.params.sim] || b.short)}</td><td>${miniCards(q.params)}</td>
      <td>${q.answer === 'timeout' ? 'No answer' : actLabel(b, q.answer)}</td><td>${actLabel(b, bestK)} ${Math.round(f[bestK] * 100)}%</td>
      <td><span class="pill" style="--vc:${V.color}">${V.label}</span></td><td><b>${q.score}</b></td></tr>`;
  }).join('');
  const bar = x => `<div class="sim-bar"><span>${esc(x.k)}</span><div class="track"><div class="fill" style="width:${x.avg}%;background:${ringColor(x.avg, 9)}"></div></div><b>${x.avg}</b><small>${x.n} hands</small></div>`;
  $('results').innerHTML = `
    <div class="res-top">
      <div class="ring" style="margin:0;width:140px;height:140px">${ringSVG(avg, ringColor(avg, done.length))}<div class="in"><div class="big" style="font-size:44px">${avg}</div><div class="sm">avg score</div></div></div>
      <div><h3>Round complete: ${esc(SIM_STAGES[cfg.stage].label)}</h3><p class="hint">${esc(simDesc(cfg))}</p>
        <p style="margin-top:8px">${c.best} best, ${c.good} good, ${c.inaccuracy} inaccuracies, ${c.mistake} mistakes. Misses went to your leak queue.</p>
        ${weakest ? `<p style="margin-top:6px">Weakest spot this round: <b>${esc(SIM_KIND_LABEL[weakest.k] || weakest.k)}</b> (avg ${weakest.avg}).</p>` : ''}</div>
    </div>
    <div class="sim-grid">
      <div><p class="kicker">By street</p>${streets.map(bar).join('')}</div>
      <div><p class="kicker">By spot</p>${kinds.map(k => bar({...k, k:SIM_KIND_LABEL[k.k] || k.k})).join('')}</div>
    </div>
    ${same.length > 1 ? `<p class="hint sim-trend">Your last ${same.length} rounds at this stage and format: ${same.map(x => `<b>${x.avg}</b>`).join(' → ')}</p>` : ''}
    <div class="sim-tips"><p class="kicker">Keep in mind at this stage</p>${tips.map(t => `<p>${esc(t)}</p>`).join('')}
      ${typeof courseTipsHtml === 'function' ? courseTipsHtml(new Set([...(cfg.stage === 'bubble' || cfg.stage === 'late' ? ['bub','resteal','jamcall'] : cfg.stage === 'ft' ? ['ft','jamcall'] : cfg.stage === 'early' ? ['rfi','vsopen','bb'] : ['push','jamcall']), ...(cfg.type !== 'nlh' ? ['pko'] : []), ...(weakest && SIM_STREET[weakest.k] ? ['cbet','vcbet','river'] : [])]), 3) : ''}</div>
    <div class="res-wrap"><table class="res-table"><thead><tr><th>#</th><th>Spot</th><th>Hand</th><th>You</th><th>Top play</th><th>Result</th><th>Score</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="res-actions">
      <button class="btn primary" id="simAgain">Deal another ${cfg.hands}</button>
      <button class="btn ghost" id="simChange">Change setup</button>
      ${c.best < done.length ? '<button class="btn ghost" id="missBtn">Review first miss</button>' : ''}
    </div>`;
  $('results').querySelectorAll('tr.clk').forEach(tr => {
    tr.onclick = () => review(+tr.dataset.i);
    tr.onkeydown = e => { if (e.key === 'Enter'){ e.stopPropagation(); review(+tr.dataset.i); } };
  });
  $('simAgain').onclick = () => startSim(cfg);
  $('simChange').onclick = () => openSimSetup();
  const mb = $('missBtn'); if (mb) mb.onclick = () => review(S.quiz.findIndex(q => q.answer && q.verdict !== 'best'));
}
