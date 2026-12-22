/* ---------- live guide ---------- */
const SCENS = [
  {id:'rfi', label:'Everyone folds to me'},
  {id:'limp', label:'Someone limps'},
  {id:'open', label:'Someone raises'},
  {id:'jam', label:'Someone goes all-in'},
  {id:'3b', label:'I raised, got 3-bet'},
  {id:'ojam', label:'I raised, got jammed on'}
];
const G_DEFAULT = {stage:'mid', stack:25, avg:30, hero:'BU', scen:'rfi', vill:'CO', vstack:null, open:2.2, limpers:1, callers:0, threeb:null, jam:null, hand:'AQo', suits:null, prof:'', ctx:{icm:false, preset:'ftb', others:'', pko:false, buyin:10, bounty:5, startBB:40}};
let G = Object.assign({}, G_DEFAULT, store.guide || {});
const numOr = (v, d) => { const n = parseFloat(v); return Number.isFinite(n) && n > 0 ? n : d; };
const beforeScen = s => s === 'limp' || s === 'open' || s === 'jam';
function villOptions(){
  if (G.scen === 'rfi') return [];
  return beforeScen(G.scen) ? beforePos(G.hero) : afterPos(G.hero);
}
function fixG(){
  if (G.street === 'post') return;
  if (G.hero === 'UTG' && beforeScen(G.scen)) G.scen = 'rfi';
  if (G.hero === 'BB' && (G.scen === 'rfi' || G.scen === '3b' || G.scen === 'ojam')) G.scen = 'open';
  const opts = villOptions();
  if (opts.length && !opts.includes(G.vill)) G.vill = beforeScen(G.scen) ? opts[Math.max(0, opts.length - 2)] : opts[opts.length - 1];
  if (G.scen !== 'rfi'){
    const room = between(G.vill, G.hero).length;
    G.callers = Math.min(G.callers || 0, room, 2);
    G.limpers = clamp(G.limpers || 1, 1, Math.min(3, room + 1));
  }
}
function gSpot(){
  const avg = numOr(G.avg, 30);
  const sp = {stage:G.stage, stack:numOr(G.stack, 25), avg, hero:G.hero, scen:G.scen};
  const allIn = G.scen === 'jam' || G.scen === 'ojam';
  if (G.scen !== 'rfi'){ sp.vill = G.vill; sp.vstack = allIn ? numOr(G.jam, avg) : numOr(G.vstack, avg); }
  if (G.scen === 'limp') sp.limpers = G.limpers;
  if (G.scen === 'open'){ sp.open = numOr(G.open, 2.2); sp.callers = G.callers; }
  if (G.scen === 'jam'){ sp.jam = sp.vstack; sp.callers = G.callers; }
  if (G.scen === '3b'){ sp.open = numOr(G.open, 2.2); if (numOr(G.threeb, 0)) sp.threeb = numOr(G.threeb, 0); }
  if (G.scen === 'ojam'){ sp.open = numOr(G.open, 2.2); sp.jam = sp.vstack; }
  if (G.prof) sp.prof = G.prof;
  const c = G.ctx || {};
  if (c.icm || c.pko){
    sp.ctx = {icm:!!c.icm, preset:c.preset || 'ftb', pko:!!c.pko, buyin:numOr(c.buyin, 10), bounty:numOr(c.bounty, 5), startBB:numOr(c.startBB, 40),
      others:String(c.others || '').split(/[,\s]+/).map(Number).filter(v => v > 0)};
  }
  let routed = '';
  const eff = Math.min(sp.stack, sp.vstack || sp.stack);
  if (sp.scen === 'open' && sp.open >= 0.75 * eff){
    sp.scen = 'jam'; sp.jam = Math.min(sp.open, sp.vstack);
    routed = `${sp.open}bb is most of the stack: treated as an all-in.`;
  }
  if (sp.scen === '3b' && sp.threeb && sp.threeb >= 0.75 * eff){
    sp.scen = 'ojam'; sp.jam = Math.min(sp.threeb, sp.vstack);
    routed = `${sp.threeb}bb is most of the stack: treated as a re-jam.`;
  }
  return {sp, routed};
}
function parseHand(str){
  const t = String(str).trim().toUpperCase().replace(/10/g, 'T').replace(/[^AKQJT2-9SHDCO]/g, '');
  let m = t.match(/^([AKQJT2-9])([SHDC])([AKQJT2-9])([SHDC])$/);
  if (m){
    let c1 = [m[1], m[2].toLowerCase()], c2 = [m[3], m[4].toLowerCase()];
    if (c1[0] === c2[0] && c1[1] === c2[1]) return null;
    if (RANKS.indexOf(c1[0]) > RANKS.indexOf(c2[0])) [c1, c2] = [c2, c1];
    const hand = c1[0] === c2[0] ? c1[0] + c2[0] : c1[0] + c2[0] + (c1[1] === c2[1] ? 's' : 'o');
    return {hand, suits:[c1[1], c2[1]]};
  }
  m = t.match(/^([AKQJT2-9])([AKQJT2-9])([SO])?$/);
  if (!m) return null;
  let [, a, b, x] = m;
  if (RANKS.indexOf(a) > RANKS.indexOf(b)) [a, b] = [b, a];
  if (a === b) return x ? null : {hand:a + b};
  return {hand:a + b + (x ? x.toLowerCase() : 'o'), guessed:!x};
}
const showSuits = () => G.suits || (handType(G.hand) === 's' ? ['h','h'] : ['s','h']);

function chipRow(key, opts, cur, disabled = () => false){
  return opts.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o];
    return `<button data-g="${key}" data-v="${v}" aria-pressed="${String(cur) === String(v)}" ${disabled(v) ? 'disabled' : ''}>${l}</button>`; }).join('');
}
function numField(key, label, value, placeholder, step){
  return `<div class="fld"><label for="gf_${key}">${label}</label><div class="num">
    <button data-step="${key}:-${step}" aria-label="Less">−</button>
    <input id="gf_${key}" data-num="${key}" type="number" inputmode="decimal" min="0.5" step="${step}" value="${value ?? ''}" placeholder="${placeholder}">
    <span>bb</span><button data-step="${key}:${step}" aria-label="More">+</button></div></div>`;
}
function renderProf(){
  $('gProf').innerHTML = chipRow('prof', [['', 'Unknown'], ...PROF_IDS.map(k => [k, `${PROFILES[k].icon} ${PROFILES[k].label}`])], G.prof || '');
  $('gProfHint').textContent = G.prof ? PROFILES[G.prof].blurb : 'Pick one when you have a read on the player.';
}
function renderTour(){
  const el = $('gTour');
  if (G.street === 'post'){ el.innerHTML = ''; return; }
  const c = G.ctx;
  let h = `<div class="tour"><div class="fld"><span class="fl">Tournament maths</span><div class="chips">
    <button data-t="icm" aria-pressed="${!!c.icm}">ICM payouts</button><button data-t="pko" aria-pressed="${!!c.pko}">Bounty (PKO)</button></div>
    <p class="hint">Solves all-in calls, re-jams and jams up to 12bb exactly.</p></div>`;
  if (c.icm) h += `<div class="fld"><label class="fl" for="tPreset">Payout situation</label><select id="tPreset">${Object.entries(PAY_PRESETS).map(([k, v]) => `<option value="${k}" ${c.preset === k ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select></div>
    <div class="fld"><label class="fl" for="tOthers">Other players' stacks (bb)</label><input type="text" id="tOthers" value="${esc(c.others || '')}" placeholder="e.g. 40, 22, 15 — blank = average"></div>`;
  if (c.pko) h += `<div class="row3"><label class="mini">Buy-in $<input type="text" inputmode="decimal" data-tn="buyin" value="${esc(c.buyin)}"></label><label class="mini">Their bounty $<input type="text" inputmode="decimal" data-tn="bounty" value="${esc(c.bounty)}"></label><label class="mini">Start stack (bb)<input type="text" inputmode="decimal" data-tn="startBB" value="${esc(c.startBB)}"></label></div>
    <p class="hint">Start stack in today's big blinds: starting chips ÷ current big blind. You win half the shown bounty when you cover them.</p>`;
  el.innerHTML = h + '</div>';
}
function renderGInputs(){
  fixG();
  G.ctx = Object.assign({}, G_DEFAULT.ctx, G.ctx || {});
  renderProf(); renderTour();
  document.body.dataset.street = G.street;
  $('gStreet').innerHTML = chipRow('street', [['pre','Preflop'],['post','Postflop']], G.street);
  if (G.street === 'post'){
    $('gStage').innerHTML = chipRow('stage', Object.entries(STAGES).map(([k, v]) => [k, v.label]), G.stage);
    $('gHero').innerHTML = chipRow('hero', POS, G.hero);
    $('gf_stack').value = G.stack ?? ''; $('gf_avg').value = G.avg ?? '';
    renderGPost(); return;
  }
  $('gStage').innerHTML = chipRow('stage', Object.entries(STAGES).map(([k, v]) => [k, v.label]), G.stage);
  $('gHero').innerHTML = chipRow('hero', POS, G.hero);
  $('gScen').innerHTML = chipRow('scen', SCENS.map(s => [s.id, s.label]), G.scen, v =>
    (G.hero === 'UTG' && beforeScen(v)) || (G.hero === 'BB' && (v === 'rfi' || v === '3b' || v === 'ojam')));
  $('gf_stack').value = G.stack ?? ''; $('gf_avg').value = G.avg ?? '';
  const sub = $('gSub');
  if (G.scen === 'rfi'){ sub.style.display = 'none'; sub.innerHTML = ''; return; }
  sub.style.display = '';
  const opts = villOptions();
  const avg = numOr(G.avg, 30);
  const whoLabel = {limp:'Who limped first', open:'Who raised', jam:'Who went all-in', '3b':'Who 3-bet you', ojam:'Who jammed'}[G.scen];
  let h = `<div class="fld"><span class="fl">${whoLabel}</span><div class="chips pos">${chipRow('vill', opts, G.vill)}</div></div>`;
  const room = between(G.vill, G.hero).length;
  if (G.scen === 'limp'){
    h += `<div class="fld"><span class="fl">How many limpers</span><div class="chips">${chipRow('limpers', [1,2,3], G.limpers, v => v > room + 1)}</div></div>`;
    h += numField('vstack', 'Limper stack', G.vstack, avg, 1);
  }
  if (G.scen === 'open' || G.scen === '3b' || G.scen === 'ojam'){
    const label = G.scen === 'open' ? 'Raise size' : 'Your open size';
    h += `<div class="fld"><span class="fl">${label}</span><div class="chips">${chipRow('open', [2, 2.2, 2.5, 3, 4], G.open)}</div></div>`;
    h += `<div class="row2">${numField('open', 'Custom size', G.open, 2.2, 0.1)}`;
    if (G.scen === '3b'){
      const ideal = r1((G.vill === 'SB' || G.vill === 'BB' ? 4.2 : 3) * numOr(G.open, 2.2));
      h += numField('threeb', '3-bet to', G.threeb, ideal, 0.5) + '</div>';
      h += numField('vstack', '3-bettor stack', G.vstack, avg, 1);
    } else if (G.scen === 'ojam'){
      h += numField('jam', 'All-in amount', G.jam, avg, 1) + '</div>';
    } else {
      h += numField('vstack', 'Raiser stack', G.vstack, avg, 1) + '</div>';
    }
  }
  if (G.scen === 'jam') h += numField('jam', 'All-in amount', G.jam, avg, 1);
  if ((G.scen === 'open' || G.scen === 'jam') && room){
    h += `<div class="fld"><span class="fl">Callers before you</span><div class="chips">${chipRow('callers', [0,1,2], G.callers, v => v > room)}</div></div>`;
  }
  h += `<p class="hint">Blank stacks use the average.</p>`;
  sub.innerHTML = h;
}

function setG(key, val){
  const numKeys = ['limpers','callers'];
  G[key] = numKeys.includes(key) || key === 'open' || key === 'pbet' ? +val : val;
  if (key === 'open') { const f = $('gf_open'); if (f) f.value = val; }
  renderGInputs(); gCompute();
}
function stepG(key, delta){
  const dflt = {stack:25, avg:30, vstack:numOr(G.avg, 30), jam:numOr(G.avg, 30), open:2.2, threeb:r1(3.5 * numOr(G.open, 2.2))}[key];
  const min = key === 'open' ? 1.5 : 1;
  G[key] = r1(Math.max(min, numOr(G[key], dflt) + delta));
  const f = $('gf_' + key); if (f) f.value = G[key];
  if (key === 'open') renderGInputs();
  gCompute();
}

function gCompute(){
  if (G.street === 'post') return gComputePost();
  store.guide = G; save();
  const rec = $('gRec'), why = $('gWhy'), sticky = $('gSticky');
  let msg = null;
  if (!numOr(G.stack, 0)) msg = 'Enter your stack in big blinds to see advice.';
  else if (G.scen === 'rfi' && G.hero === 'BB') msg = 'Everyone folded to your big blind — you win the pot.';
  else if (G.scen !== 'rfi' && !villOptions().length) msg = G.hero === 'UTG' ? 'Nobody acts before UTG. Pick "Everyone folds to me" or another seat.' : 'Nobody acts after the big blind. Pick another action.';
  const hp = parseHand(G.hand);
  if (msg){
    rec.innerHTML = `<p class="rec-empty">${esc(msg)}</p>`;
    $('gMx').innerHTML = ''; $('gSum').innerHTML = ''; why.innerHTML = ''; sticky.innerHTML = ''; return;
  }
  const {sp, routed} = gSpot();
  const b = solveSpot(sp);
  const keys = b.actions.map(a => a.k);
  const act = k => b.actions.find(a => a.k === k) || {k};
  const lbl = k => act(k).label || ACT[k].label;

  // recommendation
  let recHTML = `<p class="story" style="margin-top:0">${esc(b.situation)}</p>`;
  const cards = cardHTML(G.hand[0], showSuits()[0]) + cardHTML(G.hand[1], showSuits()[1]);
  const e = b.strat[G.hand];
  let stickyTxt = '', vc = 'var(--line)';
  if (!e || !e.f){
    recHTML += `<div class="rec" style="margin-top:14px"><div class="handbox">${cards}</div><div>
      <div class="verdict" style="color:var(--a-fold)">Fold</div>
      <p class="tip">Not in your ${esc(G.hero)} opening range here.</p></div></div>`;
    stickyTxt = 'Fold'; vc = 'var(--a-fold)';
  } else {
    const f = e.f;
    const order = keys.filter(k => f[k] > 0).sort((x, y) => f[y] - f[x]);
    const top = order[0], tf = f[top];
    const size = act(top).size ? `<small>${esc(act(top).size)}</small>` : '';
    let head, tip;
    if (tf >= 0.95){ head = `${esc(lbl(top))} ${size}`; tip = ''; }
    else {
      const second = order[1];
      head = tf >= 0.65 ? `Mostly ${esc(lbl(top))} ${size}` : `${esc(lbl(top))} or ${esc(lbl(second))}`;
      const secs = Math.round(tf * 60);
      tip = `Close. Mix by clock seconds: 0–${secs - 1} ${lbl(top).toLowerCase()}, else ${lbl(second).toLowerCase()}.`;
    }
    const bar = ACT_ORDER.filter(k => f[k] > 0 && keys.includes(k)).map(k => `<i style="width:${f[k] * 100}%;background:${ACT[k].color}"></i>`).join('');
    const legend = order.map(k => `<span style="--c:${ACT[k].color}">${esc(lbl(k))}${act(k).size ? ' ' + esc(act(k).size) : ''} ${Math.round(f[k] * 100)}%</span>`).join('');
    recHTML += `<div class="rec" style="margin-top:14px"><div class="handbox">${cards}</div><div style="min-width:0">
      <div class="verdict" style="color:${ACT[top].color}">${head}</div>
      <div class="mixbar" aria-hidden="true">${bar}</div><div class="mixlbl">${legend}</div>
      ${tip ? `<p class="tip">${esc(tip)}</p>` : ''}</div></div>`;
    stickyTxt = tf >= 0.95 ? `${lbl(top)}${act(top).size ? ' ' + act(top).size : ''}` : `${tf >= 0.65 ? 'Mostly ' : 'Mix: '}${lbl(top)} ${Math.round(tf * 100)}%`;
    vc = ACT[top].color;
  }
  rec.innerHTML = recHTML;
  sticky.style.setProperty('--vc', vc);
  sticky.innerHTML = `<span class="sb-h">${esc(G.hand)}</span><span class="sb-a">${esc(stickyTxt)}</span><button class="btn ghost" id="gTop">Edit spot</button>`;
  $('gTop').onclick = () => window.scrollTo({top:0, behavior:'smooth'});

  // grid
  let cells = '';
  for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++){
    const h = handAt(i, j); const x = b.strat[h]; const off = !x.f;
    const tipTxt = off ? `${h}: not in range` : `${h}: ` + keys.filter(k => x.f[k] > 0).map(k => `${lbl(k)} ${Math.round(x.f[k] * 100)}%`).join(', ');
    cells += `<button class="cell${off ? ' off' : ''}${h === G.hand ? ' me' : ''}" data-h="${h}" title="${tipTxt}" aria-label="${tipTxt}" aria-pressed="${h === G.hand}" style="${off ? '' : 'background:' + cellBg(x.f)}">${h}</button>`;
  }
  $('gMx').innerHTML = cells;
  const sum = {}; keys.forEach(k => sum[k] = 0);
  for (const h in b.strat){ const x = b.strat[h]; if (!x.f) continue; for (const k of keys) sum[k] += combos(h) * x.w * x.f[k]; }
  $('gSum').innerHTML = [...keys].sort((x, y) => ACT_ORDER.indexOf(x) - ACT_ORDER.indexOf(y))
    .map(k => `<div class="sum" style="--ac:${ACT[k].color}"><b>${esc(lbl(k))}</b><span>${Math.round(sum[k] / 1326 * 100)}%</span></div>`).join('');
  $('gLegend').textContent = `${b.restricted ? 'Grey = not in your opening range. ' : ''}Tap a hand to pick it.`;

  // explanation
  const S0 = numOr(G.stack, 25), A0 = numOr(G.avg, 30), ratio = S0 / A0;
  const pctA = Math.round(ratio * 100);
  const stackNote = ratio < 0.6 ? `Short (${pctA}% of avg): get it in with good spots.`
    : ratio < 0.85 ? `Below avg (${pctA}%): prefer raise, jam or fold over loose flats.`
    : ratio <= 1.3 ? ''
    : ratio <= 1.8 ? `Above avg (${pctA}%): pressure stacks you cover.`
    : `Big stack (${pctA}%): pressure medium stacks.`;
  why.innerHTML = `<h3 style="margin:0 0 10px">Why</h3><p>${esc(b.lesson)}</p>` +
    (b.handNote ? `<p><b>${esc(b.handNote({hand:G.hand}))}</b></p>` : '') +
    (routed ? `<p class="warn">${esc(routed)}</p>` : '') +
    (typeof spotTipsHtml === 'function' ? spotTipsHtml(sp) : '') +
    `<p class="muted">${esc(STAGES[G.stage].note)}${stackNote ? ' ' + esc(stackNote) : ''}</p>` +
    `<p class="muted" style="font-size:13px">Source: ${b.math ? 'exact all-in maths (equity table' + ((b.tctx || sp.ctx || {}).icm ? ' + ICM' : '') + ((b.tctx || sp.ctx || {}).pko ? ' + bounty' : '') + ') against an estimated range' : b.chart && b.chart.kind === 'course' ? 'course charts' : b.chart && b.chart.kind === 'nash' ? 'solved push/fold equilibrium (chip EV, BB ante)' : b.chart && b.chart.kind === 'solver' ? 'CFR postflop solver' : b.chart ? 'chart book' : 'equity model'}${G.prof ? ', adjusted for a ' + PROFILES[G.prof].label.toLowerCase() : ''}.${b.chart && (b.chart.kind === 'nash' || b.chart.kind === 'solver') ? '' : ' Not solver output.'}</p>`;
}

/* ---------- live guide: postflop ---------- */
Object.assign(G_DEFAULT, {street:'pre', pt:'srp', dec:'cbet', pvill:'BB', pbet:33, flopSize:'small', hole:[null, null], board:[null, null, null, null, null], slot:'h0'});
G = Object.assign({}, G_DEFAULT, G);
const PDECS = [['cbet','C-bet (I raised preflop)'],['vcbet','Facing a c-bet'],['barrel','Turn barrel (I bet the flop)'],['rcall','Facing a river bet']];
function postRoles(v = G.pvill){ const heroAgg = DECS[G.dec].heroAgg; return {heroAgg, agg:heroAgg ? G.hero : v, cal:heroAgg ? v : G.hero}; }
function pvillOptions(){
  const {heroAgg} = postRoles();
  const after = (G.pt === 'srp') === heroAgg;
  return (after ? afterPos(G.hero) : beforePos(G.hero)).filter(v => postValid({pt:G.pt, ...postRoles(v)}));
}
function fixPost(){
  const o = pvillOptions();
  if (o.length && !o.includes(G.pvill)) G.pvill = o.includes('BB') ? 'BB' : o.includes('BU') ? 'BU' : o[o.length - 1];
  if (!Array.isArray(G.hole) || G.hole.length !== 2) G.hole = [null, null];
  if (!Array.isArray(G.board) || G.board.length !== 5) G.board = [null, null, null, null, null];
}
const needBoard = () => DECS[G.dec].n;
const slotIds = () => ['h0','h1', ...Array.from({length:needBoard()}, (_, i) => 'b' + i)];
const slotGet = k => k[0] === 'h' ? G.hole[+k[1]] : G.board[+k[1]];
const slotSet = (k, v) => { if (k[0] === 'h') G.hole[+k[1]] = v; else G.board[+k[1]] = v; };
function usedCards(){ return slotIds().map(slotGet).filter(v => v !== null && v !== undefined); }
const SUIT_BG = {s:'#555B66', h:'#C93838', d:'#1E6FD0', c:'#2E9A4E'};
function slotHTML(k, label){
  const v = slotGet(k); const on = G.slot === k;
  if (v === null || v === undefined) return `<button class="slot empty${on ? ' on' : ''}" data-slot="${k}" aria-label="${label}, empty${on ? ', selected' : ''}">${label}</button>`;
  return `<button class="slot${on ? ' on' : ''}" data-slot="${k}" style="background:${SUIT_BG[SU[v & 3]]}" aria-label="${label}: ${cardStr(v)}${on ? ', selected' : ''}">${RK[v >> 2]}<small>${SUIT_SYM[SU[v & 3]]}</small></button>`;
}
function renderCards(){
  const n = needBoard();
  const names = ['Flop','Flop','Flop','Turn','River'];
  $('gSlots').innerHTML = `<div class="slotgrp"><span class="fl">Your cards</span><div class="cardslots">${slotHTML('h0','?')}${slotHTML('h1','?')}</div></div>
    <div class="slotgrp"><span class="fl">Board</span><div class="cardslots">${Array.from({length:n}, (_, i) => (i === 3 || i === 4 ? '<i class="gap"></i>' : '') + slotHTML('b' + i, names[i][0])).join('')}</div></div>`;
  const used = new Set(usedCards());
  let h = '';
  for (const su of SU) for (let r = 12; r >= 0; r--){
    const id = r * 4 + SU.indexOf(su);
    h += `<button class="pc" data-card="${id}" style="background:${SUIT_BG[su]}" ${used.has(id) ? 'disabled' : ''} aria-label="${cardStr(id)}">${RK[r]}<small>${SUIT_SYM[su]}</small></button>`;
  }
  $('gPicker').innerHTML = h;
}
function nextSlot(){
  const ids = slotIds(); const i = ids.indexOf(G.slot);
  for (let k = 1; k <= ids.length; k++){ const s = ids[(i + k) % ids.length]; if (slotGet(s) === null || slotGet(s) === undefined) return s; }
  return G.slot;
}
function renderGPost(){
  fixPost();
  const opts = pvillOptions();
  const {heroAgg} = postRoles();
  const who = G.pt === 'srp' ? (heroAgg ? 'Who called your raise' : 'Who raised preflop') : (heroAgg ? 'Who called your 3-bet' : 'Who 3-bet you');
  let h = `<div class="fld"><span class="fl">Pot type</span><div class="chips">${chipRow('pt', [['srp','Single-raised pot'],['3bp','3-bet pot']], G.pt)}</div></div>`;
  h += `<div class="fld"><span class="fl">Decision</span><div class="chips">${chipRow('dec', PDECS, G.dec)}</div></div>`;
  h += `<div class="sub">`;
  h += opts.length ? `<div class="fld"><span class="fl">${who}</span><div class="chips pos">${chipRow('pvill', opts, G.pvill)}</div></div>`
    : `<p class="warn">No valid opponent seat for a ${G.hero} ${G.pt === 'srp' ? 'single-raised pot' : '3-bet pot'} in this role. Change your position or the decision.</p>`;
  if (G.dec === 'vcbet') h += `<div class="fld"><span class="fl">Their bet (% of pot)</span><div class="chips">${chipRow('pbet', [25,33,50,66,75,100,125], G.pbet)}</div></div>`;
  if (G.dec === 'rcall') h += `<div class="fld"><span class="fl">Their river bet (% of pot)</span><div class="chips">${chipRow('pbet', [33,50,75,100,125,150], G.pbet)}</div><p class="hint">Assumes small flop bet, 75% turn, you called both.</p></div>`;
  if (G.dec === 'barrel') h += `<div class="fld"><span class="fl">Your flop bet</span><div class="chips">${chipRow('flopSize', [['small','Small (33%)'],['big','Big (75%)']], G.flopSize)}</div></div>`;
  h += `</div>`;
  h += `<div id="gSlots" class="slotsrow"></div>
    <div class="fld"><label for="gCardsTxt">Or type the cards</label><input id="gCardsTxt" class="cardtxt" placeholder="AhKd  Ks7d2c 9h" autocomplete="off" spellcheck="false"><p class="hint" id="gCardsHint">Your cards, then the board.</p></div>
    <div class="picker" id="gPicker"></div>
    <button class="btn ghost" id="gClear" style="align-self:flex-start">Clear cards</button>`;
  $('gPost').innerHTML = h;
  renderCards();
  syncCardsTxt();
}
function syncCardsTxt(){
  const f = $('gCardsTxt'); if (!f || document.activeElement === f) return;
  const hs = G.hole.filter(v => v != null).map(cardStr).join('');
  const bs = G.board.slice(0, needBoard()).filter(v => v != null).map(cardStr);
  f.value = [hs, bs.slice(0, 3).join(''), ...bs.slice(3)].filter(Boolean).join(' ');
}
function parseCardsTxt(str){
  const t = String(str).replace(/10/g, 'T').replace(/[^AaKkQqJjTt2-9SsHhDdCc]/g, '');
  const out = []; const re = /([AKQJT2-9])([shdc])/gi; let m;
  while ((m = re.exec(t))) out.push(cardId(m[1] + m[2]));
  return out;
}
function gComputePost(){
  store.guide = G; save();
  const rec = $('gRec'), why = $('gWhy'), sticky = $('gSticky');
  const empty = msg => { rec.innerHTML = `<p class="rec-empty">${esc(msg)}</p>`; $('gMx').innerHTML = ''; $('gSum').innerHTML = ''; $('gLegend').textContent = ''; why.innerHTML = ''; sticky.innerHTML = ''; };
  if (!numOr(G.stack, 0)) return empty('Enter your stack in big blinds to see advice.');
  if (!pvillOptions().length) return empty('Pick a position and opponent that fit this pot type and decision.');
  const n = needBoard();
  const hole = G.hole, board = G.board.slice(0, n);
  if (hole.some(v => v == null) || board.some(v => v == null)){
    const street = n === 3 ? 'the flop' : n === 4 ? 'the flop and turn' : 'the full board';
    return empty(`Enter your two cards and ${street} to see advice.`);
  }
  const all = hole.concat(board);
  if (new Set(all).size !== all.length) return empty('The same card is entered twice. Fix the cards to continue.');
  const {agg, cal} = postRoles();
  const sp = {scen:'post', dec:G.dec, pt:G.pt, agg, cal, stack:numOr(G.stack, 25), avg:numOr(G.avg, 30), stage:G.stage, board, bet:+G.pbet || 33, flopSize:G.flopSize};
  if (G.prof) sp.prof = G.prof;
  let b;
  try { b = solvePost(sp); } catch (e){ return empty('Could not work out this spot. Check the inputs.'); }
  if (b.invalid) return empty(b.invalid);
  const keys = b.keys;
  const act = k => b.actions.find(a => a.k === k) || {k};
  const lbl = k => act(k).label || ACT[k].label;
  const C = COMBOS[comboOf(hole[0], hole[1])];
  const cf = b.comboF.get(C.key);
  const cardsH = cardHTML(RK[C.hi >> 2], SU[C.hi & 3]) + cardHTML(RK[C.lo >> 2], SU[C.lo & 3]);
  const boardH = board.map(c => `<span class="mc" style="background:${SUIT_BG[SU[c & 3]]}">${cardTxt(c)}</span>`).join('');
  const desc = describeHand(hole, board);
  let recHTML = `<p class="story" style="margin-top:0">${esc(b.situation)}</p>`;
  let stickyTxt, vc;
  if (!cf || !cf.f){
    recHTML += `<div class="rec" style="margin-top:14px"><div class="handbox">${cardsH}</div><div style="min-width:0">
      <div class="boardrow">${boardH}</div><p class="handdesc">You have ${esc(desc)}.</p>
      <div class="verdict" style="color:var(--muted);font-size:30px">Off the usual line</div>
      <p class="tip">${esc(C.cls)} rarely gets here, so there's no modelled answer.</p></div></div>`;
    stickyTxt = 'No modelled line'; vc = 'var(--muted)';
  } else {
    const f = cf.f;
    const order = keys.filter(k => f[k] > 0).sort((x, y) => f[y] - f[x]);
    const top = order[0], tf = f[top];
    const size = act(top).size ? `<small>${esc(act(top).size)}</small>` : '';
    let head, tip;
    if (tf >= 0.95){ head = `${esc(lbl(top))} ${size}`; tip = ''; }
    else {
      const second = order[1];
      head = tf >= 0.65 ? `Mostly ${esc(lbl(top))} ${size}` : `${esc(lbl(top))} or ${esc(lbl(second))}`;
      const secs = Math.round(tf * 60);
      tip = `Close. Mix by clock seconds: 0–${secs - 1} ${lbl(top).toLowerCase()}, else ${lbl(second).toLowerCase()}.`;
    }
    const bar = ACT_ORDER.filter(k => f[k] > 0 && keys.includes(k)).map(k => `<i style="width:${f[k] * 100}%;background:${ACT[k].color}"></i>`).join('');
    const legend = order.map(k => `<span style="--c:${ACT[k].color}">${esc(lbl(k))}${act(k).size ? ' ' + esc(act(k).size) : ''} ${Math.round(f[k] * 100)}%</span>`).join('');
    recHTML += `<div class="rec" style="margin-top:14px"><div class="handbox">${cardsH}</div><div style="min-width:0">
      <div class="boardrow">${boardH}</div><p class="handdesc">You have ${esc(desc)}. Equity vs their range ≈ ${Math.round(cf.eq * 100)}%.</p>
      <div class="verdict" style="color:${ACT[top].color}">${head}</div>
      <div class="mixbar" aria-hidden="true">${bar}</div><div class="mixlbl">${legend}</div>
      ${tip ? `<p class="tip">${esc(tip)}</p>` : ''}${cf.inRange ? '' : `<p class="warn" style="margin-top:8px">Unusual line for ${esc(C.cls)}: rough answer.</p>`}</div></div>`;
    stickyTxt = tf >= 0.95 ? `${lbl(top)}${act(top).size ? ' ' + act(top).size : ''}` : `${tf >= 0.65 ? 'Mostly ' : 'Mix: '}${lbl(top)} ${Math.round(tf * 100)}%`;
    vc = ACT[top].color;
  }
  rec.innerHTML = recHTML;
  sticky.style.setProperty('--vc', vc);
  sticky.innerHTML = `<span class="sb-h">${cardTxt(C.hi)}${cardTxt(C.lo)}</span><span class="sb-a">${esc(stickyTxt)}</span><button class="btn ghost" id="gTop">Edit spot</button>`;
  $('gTop').onclick = () => window.scrollTo({top:0, behavior:'smooth'});
  let cells = '';
  for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++){
    const h = handAt(i, j); const x = b.strat[h]; const off = !x.f;
    const tipTxt = off ? `${h}: not in range here` : `${h}: ` + keys.filter(k => x.f[k] > 0).map(k => `${lbl(k)} ${Math.round(x.f[k] * 100)}%`).join(', ');
    cells += `<button class="cell${off ? ' off' : ''}${h === C.cls ? ' me' : ''}" data-h="${h}" title="${tipTxt}" aria-label="${tipTxt}" style="${off ? '' : 'background:' + cellBg(x.f)}">${h}</button>`;
  }
  $('gMx').innerHTML = cells;
  const sum = {}; keys.forEach(k => sum[k] = 0);
  for (const h in b.strat){ const x = b.strat[h]; if (!x.f) continue; for (const k of keys) sum[k] += combos(h) * x.w * x.f[k]; }
  $('gSum').innerHTML = [...keys].sort((x, y) => ACT_ORDER.indexOf(x) - ACT_ORDER.indexOf(y))
    .map(k => `<div class="sum" style="--ac:${ACT[k].color}"><b>${esc(lbl(k))}</b><span>${Math.round(sum[k] / b.sumDen * 100)}%</span></div>`).join('');
  $('gLegend').textContent = 'Grey = out of range or blocked. Tap a hand to pick it.';
  why.innerHTML = `<h3 style="margin:0 0 10px">Why</h3><p>${esc(b.lesson)}</p>` +
    (typeof spotTipsHtml === 'function' ? spotTipsHtml(sp) : '') +
    `<p class="muted">${esc(STAGES[G.stage].note)}</p>` +
    `<p class="muted" style="font-size:13px">Source: range equity model. Not solver output.</p>`;
}
function initGuidePost(){
  const gin = $('gIn');
  gin.addEventListener('click', ev => {
    const sl = ev.target.closest('[data-slot]');
    if (sl){
      const k = sl.dataset.slot;
      if (G.slot === k && slotGet(k) != null) slotSet(k, null);
      G.slot = k; renderCards(); syncCardsTxt(); gCompute(); return;
    }
    const pc = ev.target.closest('[data-card]');
    if (pc && !pc.disabled){
      const id = +pc.dataset.card;
      if (!slotIds().includes(G.slot)) G.slot = 'h0';
      slotSet(G.slot, id);
      G.slot = nextSlot();
      renderCards(); syncCardsTxt(); gCompute(); return;
    }
    if (ev.target.closest('#gClear')){ G.hole = [null, null]; G.board = [null, null, null, null, null]; G.slot = 'h0'; renderCards(); syncCardsTxt(); gCompute(); }
  });
  gin.addEventListener('input', ev => {
    if (ev.target.id !== 'gCardsTxt') return;
    const cs = parseCardsTxt(ev.target.value);
    const n = needBoard();
    G.hole = [cs[0] ?? null, cs[1] ?? null];
    G.board = [0, 1, 2, 3, 4].map(i => i < n ? cs[2 + i] ?? null : G.board[i]);
    const dup = new Set(cs).size !== cs.length;
    $('gCardsHint').textContent = dup ? 'A card appears twice.' : cs.length > 2 + n ? `Only ${n} board cards are needed for this decision.` : 'Your two cards first, then the board. Tap a slot, then a card below.';
    G.slot = nextSlot();
    renderCards(); gCompute();
  });
  $('gMx').addEventListener('click', ev => {
    if (G.street !== 'post') return;
    const c = ev.target.closest('.cell'); if (!c) return;
    const h = c.dataset.h;
    const dead = new Set(G.board.slice(0, needBoard()).filter(v => v != null));
    const cur = G.hole[0] != null && G.hole[1] != null ? COMBOS[comboOf(G.hole[0], G.hole[1])] : null;
    if (cur && cur.cls === h) return;
    const opts = COMBOS.filter(C => C.cls === h && !dead.has(C.a) && !dead.has(C.b));
    if (!opts.length) return;
    // prefer a combo the range actually holds
    const C = opts[0];
    G.hole = [C.hi, C.lo];
    renderCards(); syncCardsTxt(); gCompute();
  });
}

function setMode(m){
  if (typeof can === 'function' && ((m === 'learn' && !can('learn')) || (m === 'rye' && !can('rye')))) m = 'home';
  store.mode = m; save();
  document.body.dataset.mode = m;
  navUpdate(m);
  if (m !== 'trainer') stopTimer();
  if (m === 'guide'){ renderGInputs(); gCompute(); }
  else if (m === 'charts') renderCharts();
  else if (m === 'review'){ renderReview(); if (typeof COACH !== 'undefined' && COACH.perm === 'granted') scanFolder(false); }
  else if (m === 'learn') renderLearn();
  else if (m === 'rye') renderRye();
  else if (m === 'home') renderHome();
  else if (m === 'settings') renderSettings();
  else if (S.view === 'table' && cur() && !cur().answer) startTimer();
  window.scrollTo({top:0});
}
function initGuide(){
  $('tabTrainer').onclick = () => setMode('trainer');
  $('tabGuide').onclick = () => setMode('guide');
  $('tabCharts').onclick = () => setMode('charts');
  const gin = $('gIn');
  gin.addEventListener('click', ev => {
    const st = ev.target.closest('[data-step]');
    if (st){ const [k, d] = st.dataset.step.split(':'); stepG(k, +d); return; }
    const c = ev.target.closest('button[data-g]');
    if (c && !c.disabled) setG(c.dataset.g, c.dataset.v);
  });
  gin.addEventListener('input', ev => {
    const k = ev.target.dataset && ev.target.dataset.num; if (!k) return;
    G[k] = ev.target.value === '' ? null : ev.target.value;
    if (k === 'open'){ document.querySelectorAll('#gSub button[data-g="open"]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.v === +G.open))); }
    gCompute();
  });
  gin.addEventListener('change', ev => {
    if (ev.target.dataset && ev.target.dataset.num === 'open') renderGInputs();
    if (ev.target.id === 'tPreset'){ G.ctx.preset = ev.target.value; gCompute(); }
  });
  gin.addEventListener('click', ev => { const t = ev.target.closest('[data-t]'); if (!t) return; G.ctx[t.dataset.t] = !G.ctx[t.dataset.t]; renderTour(); gCompute(); });
  gin.addEventListener('input', ev => {
    if (ev.target.id === 'tOthers'){ G.ctx.others = ev.target.value; gCompute(); }
    const tn = ev.target.dataset && ev.target.dataset.tn; if (tn){ G.ctx[tn] = ev.target.value; gCompute(); }
  });
  const hin = $('gHand');
  hin.value = G.hand;
  hin.addEventListener('input', () => {
    const p = parseHand(hin.value);
    if (!p){ $('gHandHint').textContent = hin.value.trim() ? 'Use AKs, QJo, 77 or AhKd.' : 'Or tap the chart.'; return; }
    G.hand = p.hand; G.suits = p.suits || null;
    $('gHandHint').textContent = p.guessed ? 'Read as offsuit — add s for suited.' : 'Or tap the chart.';
    gCompute();
  });
  hin.addEventListener('focus', () => hin.select());
  $('gMx').addEventListener('click', ev => {
    if (G.street === 'post') return;
    const c = ev.target.closest('.cell'); if (!c) return;
    G.hand = c.dataset.h; G.suits = null; hin.value = G.hand; $('gHandHint').textContent = 'Or tap the chart.';
    gCompute();
  });
}

