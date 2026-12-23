/* ---------- charts ---------- */
const C_SPOTS = [
  {id:'rfi', label:'Open (first in)'},
  {id:'bb', label:'Big blind vs open', kind:'vs', hero:'BB', opps:['EP','MP','CO','BU','SB']},
  {id:'sb', label:'Small blind vs open', kind:'vs', hero:'SB', opps:['EP','MP','CO','BU']},
  {id:'ip', label:'In position vs open', kind:'vs', hero:'IP', opps:['EP','MP','CO']},
  {id:'f3', label:'Open, then 3-bet', kind:'f3', f3:true},
  {id:'cjbb', label:'Big blind vs all-in', kind:'cj', hero:'BB', opps:['EP','MP','CO','BU','SB'], short:true},
  {id:'cjsb', label:'Small blind vs button all-in', kind:'cj', hero:'SB', opps:['BU'], short:true}
];
let CH = Object.assign({d:'100', spot:'rfi', pos:'CO', opp:'BU', v3:'BB'}, store.charts || {});
const cSpot = () => C_SPOTS.find(x => x.id === CH.spot) || C_SPOTS[0];
function fixCH(){
  if (!DEPTHS[CH.d]) CH.d = '100';
  let sp = cSpot();
  if (sp.short && !BOOK[CH.d].cj){ CH.spot = 'bb'; sp = cSpot(); }
  if (sp.f3 && CH.d === '8'){ CH.spot = 'rfi'; sp = cSpot(); }
  if (sp.id === 'rfi'){ if (!POS.slice(0, 7).includes(CH.pos)) CH.pos = 'CO'; }
  else if (sp.f3){
    if (!POS.slice(0, 7).includes(CH.pos)) CH.pos = 'CO';
    const vs = afterPos(CH.pos); if (!vs.includes(CH.v3)) CH.v3 = vs.includes('BB') ? 'BB' : vs[vs.length - 1];
  }
  else if (!sp.opps.includes(CH.opp)) CH.opp = sp.opps[sp.opps.length - 1];
}
// open, then get 3-bet: typical 3-bet size as a multiple of your open (in position, from the blinds)
const F3_X = {'100':[3.5,4.5], '50':[3.2,4.2], '30':[2.8,3.6], '20':[2.3,2.8], '15':[2.5,3]};
function f3Sample(d, hero, vill, stack){
  const D = DEPTHS[d], z = hero === 'SB' ? D.sbOpen : D.open;
  const blind = vill === 'SB' || vill === 'BB';
  let x = (F3_X[d] || F3_X['30'])[blind ? 1 : 0];
  if (hero === 'SB') x = Math.min(x, 3.6);
  return {scen:'3b', hero, vill, stack:stack || D.stack, open:z, threeb:r1(z * x)};
}
// a representative spot for the current selection, built by the same engine the quiz uses
function chartSample(){
  const D = DEPTHS[CH.d], sp = cSpot();
  if (sp.id === 'rfi') return {scen:'rfi', hero:CH.pos, stack:D.stack};
  if (sp.f3) return f3Sample(CH.d, CH.pos, CH.v3);
  const seats = GRP_SEATS[CH.opp]; const vill = seats[seats.length - 1];
  let hero = sp.hero;
  if (hero === 'IP') hero = afterPos(vill).filter(p => p !== 'SB' && p !== 'BB')[0];
  if (sp.kind === 'vs') return {scen:'open', hero, vill, stack:D.stack, open:vill === 'SB' ? D.sbOpen : D.open};
  return {scen:'jam', hero, vill, stack:D.stack, jam:D.stack};
}
function drillParams(r){
  if (courseOn() && COURSE[CH.d]){
    const D = DEPTHS[CH.d], ch = COURSE[CH.d][`${CH.chero}>${CH.cvill}`];
    const cond = ch && (ch.labels.lgreen || ch.labels.lime || ch.labels.pink);
    const open = CH.cvill === 'SB' ? (cond ? pick(r, [2, 2.5, D.sbOpen]) : D.sbOpen) : (cond ? pick(r, [2, D.open]) : D.open);
    return {scen:'open', hero:CH.chero, vill:CH.cvill, stack:pick(r, D.drill), open};
  }
  const D = DEPTHS[CH.d], sp = cSpot(); const stack = pick(r, D.drill);
  if (sp.id === 'rfi') return {scen:'rfi', hero:CH.pos, stack};
  if (sp.f3) return f3Sample(CH.d, CH.pos, CH.v3, stack);
  const vill = pick(r, GRP_SEATS[CH.opp]);
  let hero = sp.hero;
  if (hero === 'IP') hero = pick(r, afterPos(vill).filter(p => p !== 'SB' && p !== 'BB'));
  if (sp.kind === 'vs') return {scen:'open', hero, vill, stack, open:vill === 'SB' ? D.sbOpen : D.open};
  return {scen:'jam', hero, vill, stack, jam:stack};
}
function chartTitle(){
  if (courseOn() && COURSE[CH.d]) return `Course: ${CSEAT(CH.d, CH.chero)} vs ${CSEAT(CH.d, CH.cvill)} open, ${DEPTHS[CH.d].label}`;
  const D = DEPTHS[CH.d], sp = cSpot();
  if (sp.id === 'rfi') return `${CH.pos} open, ${D.label}`;
  if (sp.f3) return `${CH.pos} open vs ${CH.v3} 3-bet, ${D.label}`;
  const who = {bb:'Big blind', sb:'Small blind', ip:'In position'}[sp.id];
  if (sp.kind === 'vs') return `${who || 'Hero'} vs ${GRP_LABEL[CH.opp]} open, ${D.label}`;
  return `${sp.hero === 'BB' ? 'Big blind' : 'Small blind'} vs ${GRP_LABEL[CH.opp]} all-in, ${D.label}`;
}
function chartSituation(b){
  const D = DEPTHS[CH.d], sp = cSpot();
  if (sp.id === 'rfi') return `It folds to you in the ${CH.pos}.`;
  if (sp.f3) return `${b.situation} Everyone else folds.`;
  const o = GRP_LABEL[CH.opp];
  if (sp.id === 'ip') return `${o} opens to ${D.open}bb and it folds to you in a later seat (not the blinds)${CH.opp === 'CO' ? ', which means the button' : ''}.`;
  if (sp.kind === 'vs') return `${o} opens to ${CH.opp === 'SB' ? D.sbOpen : D.open}bb and it folds to you in the ${sp.hero === 'BB' ? 'big blind' : 'small blind'}.`;
  return `${o} goes all-in for about ${D.stack}bb and it folds to you in the ${sp.hero === 'BB' ? 'big blind' : 'small blind'}.`;
}
function sizingText(b){
  const D = DEPTHS[CH.d], sp = cSpot();
  const lab = k => { const a = b.actions.find(x => x.k === k); return a ? `${a.label || ACT[k].label} ${a.size || ''}`.trim() : null; };
  const parts = b.actions.filter(a => a.k !== 'fold').map(a => {
    if (a.k === 'limp') return 'Limp: complete to 1bb';
    if (a.k === 'jam') return `Jam: all-in (${D.stack}bb here)`;
    if (a.k === '3b') return `3-bet: to ${a.size}${CH.d === '30' ? ', then call a jam' : ''}`;
    if (a.k === '4b') return `4-bet: to ${a.size}`;
    if (a.k === 'raise') return `Raise: to ${a.size}`;
    if (a.k === 'call') return `Call: ${a.size} more`;
    return lab(a.k);
  });
  return parts.join('. ') + '.';
}
// charts show folds in neutral grey so the playing range stands out
const foldCol = k => k === 'fold' ? 'var(--cell-off)' : ACT[k].color;
const chipStyle = k => k === 'fold' ? '--ac:var(--cell-off);color:var(--text)' : `--ac:${ACT[k].color}`;
function chartBg(f){
  let x = 0; const st = [];
  for (const k of ACT_ORDER){ const v = f[k]; if (!v) continue; const y = x + v * 100; st.push(`${foldCol(k)} ${x.toFixed(1)}% ${y.toFixed(1)}%`); x = y; }
  return st.length === 1 ? st[0].split(' ')[0] : `linear-gradient(90deg,${st.join(',')})`;
}
function srcRow(){
  return `<div class="fld"><span class="fl">Chart set</span><div class="chips">
    <button data-src="book" aria-pressed="${!courseOn() && CH.set !== 'free'}">Built-in exploit</button>
    <button data-src="course" aria-pressed="${courseOn() && CH.set !== 'free'}">Course (RYE)</button>
    ${typeof can === 'function' && can('rye') ? `<button data-src="free" aria-pressed="${CH.set === 'free'}">RYE free ranges</button>` : ''}</div></div>`;
}
const courseHeroes = d => POS.filter(p => Object.keys(COURSE[d]).some(k => k.split('>')[0] === p));
const courseVills = (d, h) => POS.filter(v => COURSE[d][`${h}>${v}`]);
function fixCourseCH(){
  if (!COURSE[CH.d]) CH.d = '100';
  if (!courseHeroes(CH.d).includes(CH.chero)) CH.chero = 'BB';
  const vs = courseVills(CH.d, CH.chero);
  if (!vs.includes(CH.cvill)) CH.cvill = vs[vs.length - 1];
}
const catStyle = c => c === 'fold' ? '--ac:var(--cell-off);color:var(--text)' : `--ac:${CCAT[c].color}${c === 'yellow' || c === 'lime' || c === 'lgreen' ? ';color:#1A1405' : ''}`;
function catBg(e){
  let x = 0; const st = [];
  for (const c of CCAT_ORDER){ const v = e[c]; if (!v) continue; st.push(`${CCAT[c].color} ${x.toFixed(1)}% ${(x + v * 100).toFixed(1)}%`); x += v * 100; }
  if (x < 98) st.push(`var(--cell-off) ${x.toFixed(1)}% 100%`);
  return st.length === 1 ? st[0].split(' ')[0] : `linear-gradient(90deg,${st.join(',')})`;
}
function renderCourseCharts(){
  fixCourseCH(); store.charts = CH; save();
  const d = CH.d, D = DEPTHS[d], hero = CH.chero, vill = CH.cvill;
  const ch = COURSE[d][`${hero}>${vill}`], m = courseMap(ch);
  const cats = CCAT_ORDER.filter(c => ch.labels[c]);
  const share = (mm, c) => { let t = 0; for (const h in mm) t += (c ? (mm[h][c] || 0) : Object.values(mm[h]).reduce((a, b) => a + b, 0)) * combos(h); return Math.round(t / 1326 * 100); };
  const depthChips = DEPTH_IDS.map(id => `<button data-c="d" data-v="${id}" aria-pressed="${CH.d === id}" ${COURSE[id] ? '' : 'disabled title="Not in your course screenshots"'}>${DEPTHS[id].label}</button>`).join('');
  const heroChips = courseHeroes(d).map(p => `<button data-c="chero" data-v="${p}" aria-pressed="${hero === p}">${CSEAT(d, p)}</button>`).join('');
  const villChips = courseVills(d, hero).map(v => `<button data-c="cvill" data-v="${v}" aria-pressed="${vill === v}"><span>${CSEAT(d, v)}</span><small>play ${share(courseMap(COURSE[d][`${hero}>${v}`]))}%</small></button>`).join('');
  $('cIn').innerHTML = `
    <div><h2>Preflop charts</h2><p class="hint">Flat and 3-bet charts from your Raise Your Edge course, ${Object.keys(COURSE['100']).length + Object.keys(COURSE['50']).length + Object.keys(COURSE['20']).length} charts at 100, 50 and 20bb.</p></div>
    ${srcRow()}
    <div class="fld"><span class="fl">Effective stack</span><div class="chips">${depthChips}</div></div>
    <div class="fld"><span class="fl">Your position</span><div class="chips pos">${heroChips}</div></div>
    <div class="fld"><span class="fl">Who opened</span><div class="chips pos stat">${villChips}</div></div>
    <p class="hint">Seat names follow the course. MP is UTG2 in this app, and UTG+1/UTG+2 is UTG1.</p>
    <p class="sizing"><b>Sizing.</b> ${esc(COURSE_SIZES[d].text)}</p>
    <button class="btn primary" id="cDrill">Drill this chart</button>
    <p class="policy">Paid course material: keep this app's link private. For study between sessions only; GGPoker bans charts of any kind during play.</p>`;

  let cells = '';
  for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++){
    const h = handAt(i, j); const e = m[h];
    const tip = `${h}: ` + (e ? CCAT_ORDER.filter(c => e[c]).map(c => `${ch.labels[c]} ${Math.round(e[c] * 100)}%`).join(', ') : 'Fold');
    cells += `<button class="cell${e ? '' : ' fold'}" data-h="${h}" title="${esc(tip)}" aria-label="${esc(tip)}" style="${e ? 'background:' + catBg(e) : ''}">${h}</button>`;
  }
  const total = share(m);
  const sumHTML = cats.map(c => `<div class="sum" style="${catStyle(c)}"><b style="font-size:15px;text-transform:none">${esc(ch.labels[c])}</b><span>${share(m, c)}%</span></div>`).join('') +
    `<div class="sum" style="${catStyle('fold')}"><b>Fold</b><span>${100 - total}%</span></div>`;
  $('cChart').innerHTML = `
    <div class="c-head"><h2>${esc(`${CSEAT(d, hero)} vs ${CSEAT(d, vill)} open, ${D.label}`)}</h2></div>
    <p class="c-sit">${esc(`${CSEAT(d, vill)} opens and it folds to you in the ${CSEAT(d, hero)}. You play ${total}% of hands (course total: ${ch.total} combos).`)}</p>
    <div class="range-grid">
      <div class="mx-wrap"><div class="mx pickable" id="cMx">${cells}</div></div>
      <div class="side">
        <p class="kicker" style="margin-bottom:8px">Plans, share of all hands</p>
        <div class="summary" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">${sumHTML}</div>
        <hr><h4 id="cHbTitle">Hand</h4>
        <div class="handbox" id="cHandbox"></div>
        <div class="freqs" id="cFreqs" style="grid-template-columns:1fr"></div>
        <p class="legend-note">Grey hands fold. Split cells mix plans, and the split shows how often. The part after the slash is what you do if someone re-raises or squeezes.</p>
      </div>
    </div>`;
  const showHand = h => {
    const e = m[h] || {};
    $('cHandbox').innerHTML = `<span class="handname">${h}</span><span style="color:var(--muted)">${combos(h)} combos</span>`;
    const rows = CCAT_ORDER.filter(c => e[c]).map(c => `<div class="fq" style="${catStyle(c)};display:flex;justify-content:space-between;align-items:center;text-align:left"><b style="text-transform:none">${esc(ch.labels[c])}</b><span style="font-size:22px">${Math.round(e[c] * 100)}%</span></div>`);
    const rest = Math.round((1 - Object.values(e).reduce((a, b) => a + b, 0)) * 100);
    if (rest > 1) rows.push(`<div class="fq" style="${catStyle('fold')};display:flex;justify-content:space-between;align-items:center;text-align:left"><b>Fold</b><span style="font-size:22px">${rest}%</span></div>`);
    $('cFreqs').innerHTML = rows.join('');
  };
  CH.hand = CH.hand || 'AKs'; showHand(CH.hand);
  const mx = $('cMx');
  mx.addEventListener('mouseover', ev => { const c = ev.target.closest('.cell'); if (c) showHand(c.dataset.h); });
  mx.addEventListener('focusin', ev => { const c = ev.target.closest('.cell'); if (c) showHand(c.dataset.h); });
  mx.addEventListener('click', ev => { const c = ev.target.closest('.cell'); if (c){ CH.hand = c.dataset.h; showHand(CH.hand); } });
  mx.addEventListener('mouseleave', () => showHand(CH.hand));

  $('cText').innerHTML = `<h3 style="margin:0 0 4px">Range text</h3>
    <p class="hint" style="margin-bottom:12px">Standard notation you can paste into Equilab or Flopzilla. "@50" means that hand takes the plan half the time.</p>
    <div class="rtext">${cats.map(c => { const txt = rangeText(m, c);
      return `<div class="rt" style="--ac:${CCAT[c].color}"><span class="sw"></span><div><b>${esc(ch.labels[c])} ${share(m, c)}%</b><p>${esc(txt || 'None')}</p></div>
      <button class="btn ghost" data-copy="${esc(txt)}" aria-label="Copy ${esc(ch.labels[c])} range">Copy</button></div>`; }).join('')}</div>`;

  const hasJam = cats.includes('brown') && d === '20';
  $('cNotes').innerHTML = `<h3>How to use this chart</h3>
    ${ch.note ? `<p><b>Course note:</b> ${esc(ch.note)}</p>` : ''}
    ${typeof courseTipsHtml === 'function' ? courseTipsHtml(new Set(hero === 'BB' ? ['bb','vsopen'] : hero === 'SB' ? ['vsopen','squeeze','bvb'] : ['vsopen','squeeze']), 3) : ''}
    <p>In the Trainer, call plans count as Call and 3-bet plans count as 3-bet${hasJam ? ', and Jam stays a jam' : ''}. The plan after the slash shows in the spot notes once you answer. ${esc(condText(ch, d))}</p>
    <p class="muted">Source: screenshot ${ch.src} in your "${d === '100' ? 'Flatting & 3B 100BB' : d === '50' ? 'flat &3B 50bb' : 'flat & 3B 20BB'}" folder (${ch.name}). Colours were measured from the image, and the totals match the course's combo counts within about 2%. Cells are rounded to the nearest 5%.</p>
    <p class="muted">Spots your screenshots don't cover (opening ranges, 30bb, 10–15bb, 5–10bb, facing jams, and the few missing seat pairs) use the closest course chart when one is near enough, otherwise the built-in charts.</p>`;
}
function renderCharts(){
  if (CH.set === 'free' && typeof renderFreeCharts === 'function' && (typeof can !== 'function' || can('rye'))) return renderFreeCharts();
  if (CH.set === 'free') CH.set = null;
  if (courseOn()) return renderCourseCharts();
  fixCH(); store.charts = CH; save();
  const D = DEPTHS[CH.d], sp = cSpot();
  const b = solveSpot(chartSample());
  const book = sp.f3 ? null : bookChart(b.chart ? b.chart.kind : 'rfi', CH.d, b.chart ? b.chart.hero : CH.pos, b.chart && b.chart.vill);
  const keys = b.actions.map(a => a.k);
  const shareOf = (sample) => { const x = solveSpot(sample); let t = 0; for (const h in x.strat){ const e = x.strat[h]; if (e.f) t += combos(h) * (1 - (e.f.fold || 0)); } return Math.round(t / 1326 * 100); };

  // controls
  const depthChips = DEPTH_IDS.map(id => `<button data-c="d" data-v="${id}" aria-pressed="${CH.d === id}">${DEPTHS[id].label}</button>`).join('');
  const spotChips = C_SPOTS.map(x => `<button data-c="spot" data-v="${x.id}" aria-pressed="${CH.spot === x.id}" ${x.short && !BOOK[CH.d].cj ? 'disabled title="Only at 10–15bb and 5–10bb"' : x.f3 && CH.d === '8' ? 'disabled title="At 5–10bb you jam instead of opening, so there is no 3-bet to face"' : ''}>${x.label}</button>`).join('');
  let posRow;
  if (sp.id === 'rfi'){
    posRow = `<div class="fld"><span class="fl">Your position</span><div class="chips pos stat">${POS.slice(0, 7).map(p =>
      `<button data-c="pos" data-v="${p}" aria-pressed="${CH.pos === p}"><span>${p}</span><small>${shareOf({scen:'rfi', hero:p, stack:D.stack})}%</small></button>`).join('')}</div></div>`;
  } else if (sp.f3){
    const vOf = h => afterPos(h).includes(CH.v3) ? CH.v3 : 'BB';
    posRow = `<div class="fld"><span class="fl">You opened from</span><div class="chips pos stat">${POS.slice(0, 7).map(p =>
      `<button data-c="pos" data-v="${p}" aria-pressed="${CH.pos === p}"><span>${p}</span><small>${shareOf(f3Sample(CH.d, p, vOf(p)))}%</small></button>`).join('')}</div></div>
      <div class="fld"><span class="fl">Who 3-bet</span><div class="chips pos stat">${afterPos(CH.pos).map(v =>
      `<button data-c="v3" data-v="${v}" aria-pressed="${CH.v3 === v}"><span>${v}</span><small>${shareOf(f3Sample(CH.d, CH.pos, v))}%</small></button>`).join('')}</div></div>
      <p class="hint">Percentages are the share of all hands you continue with (4-bet, jam or call).</p>`;
  } else {
    const label = sp.kind === 'cj' ? 'Who went all-in' : 'Who opened';
    posRow = `<div class="fld"><span class="fl">${label}</span><div class="chips stat">${sp.opps.map(o => {
      const saved = CH.opp; CH.opp = o; const pct = shareOf(chartSample()); CH.opp = saved;
      return `<button data-c="opp" data-v="${o}" aria-pressed="${CH.opp === o}"><span>${GRP_LABEL[o]}</span><small>${sp.kind === 'cj' ? 'call' : 'play'} ${pct}%</small></button>`; }).join('')}</div></div>`;
  }
  $('cIn').innerHTML = `
    <div><h2>Preflop charts</h2><p class="hint">8-max MTTs with a 1bb big blind ante, tuned for micro and low stakes. Pick a stack depth and a spot.</p></div>
    ${srcRow()}
    <div class="fld"><span class="fl">Effective stack</span><div class="chips">${depthChips}</div></div>
    <div class="fld"><span class="fl">Spot</span><div class="chips">${spotChips}</div></div>
    ${posRow}
    <p class="sizing"><b>Sizing.</b> ${esc(sizingText(b))}</p>
    <button class="btn primary" id="cDrill">Drill this chart</button>
    <p class="policy">For study between sessions only. GGPoker bans referring to charts of any kind while you play.</p>`;

  // grid
  let cells = '';
  for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++){
    const h = handAt(i, j); const xf = b.strat[h].f || {fold:1};
    const tip = `${h}: ` + (keys.filter(k => xf[k] > 0).map(k => `${ACT[k].label} ${Math.round(xf[k] * 100)}%`).join(', ') || 'Fold');
    const pureFold = (xf.fold || 0) >= 0.97;
    cells += `<button class="cell${pureFold ? ' fold' : ''}" data-h="${h}" title="${tip}" aria-label="${tip}" style="${pureFold ? '' : 'background:' + chartBg(xf)}">${h}</button>`;
  }
  const sum = {}; keys.forEach(k => sum[k] = 0);
  for (const h in b.strat){ const xf = b.strat[h].f || {fold:1}; for (const k of keys) sum[k] += combos(h) * (xf[k] || 0); }
  const sumHTML = [...keys].sort((x, y) => ACT_ORDER.indexOf(x) - ACT_ORDER.indexOf(y))
    .map(k => `<div class="sum" style="${chipStyle(k)}"><b>${esc(ACT[k].label)}</b><span>${Math.round(sum[k] / 1326 * 100)}%</span></div>`).join('');
  $('cChart').innerHTML = `
    <div class="c-head"><h2>${esc(chartTitle())}</h2></div>
    <p class="c-sit">${esc(chartSituation(b))}</p>
    <div class="range-grid">
      <div class="mx-wrap"><div class="mx pickable" id="cMx">${cells}</div></div>
      <div class="side">
        <p class="kicker" style="margin-bottom:8px">Share of all hands</p>
        <div class="summary">${sumHTML}</div>
        <hr><h4 id="cHbTitle"></h4>
        <div class="handbox" id="cHandbox"></div>
        <div class="freqs" id="cFreqs"></div>
        <p class="legend-note">Grey hands fold. Split cells mix two actions, and the split shows how often. Hover or tap a hand to see its numbers.</p>
      </div>
    </div>`;
  const showHand = h => {
    const x = {f:b.strat[h].f || {fold:1}};
    $('cHbTitle').textContent = 'Hand';
    $('cHandbox').innerHTML = `<span class="handname">${h}</span><span style="color:var(--muted)">${combos(h)} combos</span>`;
    $('cFreqs').innerHTML = keys.map(k => { const v = Math.round(x.f[k] * 100);
      return `<div class="fq${v === 0 ? ' zero' : ''}" style="${chipStyle(k)}"><b>${esc(ACT[k].label)}</b><span>${v}%</span></div>`; }).join('');
  };
  CH.hand = b.strat[CH.hand] ? CH.hand : 'AKs';
  showHand(CH.hand);
  const mx = $('cMx');
  mx.addEventListener('mouseover', ev => { const c = ev.target.closest('.cell'); if (c) showHand(c.dataset.h); });
  mx.addEventListener('focusin', ev => { const c = ev.target.closest('.cell'); if (c) showHand(c.dataset.h); });
  mx.addEventListener('click', ev => { const c = ev.target.closest('.cell'); if (c){ CH.hand = c.dataset.h; showHand(CH.hand); } });
  mx.addEventListener('mouseleave', () => showHand(CH.hand));

  // range text
  let rmap, racts;
  if (book){ rmap = book.map; racts = book.acts; }
  else {
    rmap = {};
    for (const h in b.strat){ const f = b.strat[h].f; if (!f) continue; const e = {}; for (const k of keys) if (k !== 'fold' && f[k] > 0) e[k] = f[k]; if (Object.keys(e).length) rmap[h] = e; }
    racts = ACT_ORDER.filter(k => keys.includes(k) && k !== 'fold');
  }
  const rows = racts.map(a => {
    const txt = rangeText(rmap, a);
    return `<div class="rt" style="--ac:${ACT[a].color}"><span class="sw"></span><div><b>${esc(ACT[a].label)} ${Math.round(sum[a] / 1326 * 100)}%</b><p>${esc(txt || 'None')}</p></div>
      <button class="btn ghost" data-copy="${esc(txt)}" aria-label="Copy ${esc(ACT[a].label)} range">Copy</button></div>`;
  }).join('');
  $('cText').innerHTML = `<h3 style="margin:0 0 4px">Range text</h3>
    <p class="hint" style="margin-bottom:12px">Standard notation you can paste into Equilab, Flopzilla or a solver to check equities. "@50" means that hand takes the action half the time.</p>
    <div class="rtext">${rows}</div>`;

  // notes
  $('cNotes').innerHTML = `<h3>How to use this chart</h3>
    <p>${esc(b.lesson)}</p>
    ${typeof courseTipsHtml === 'function' ? courseTipsHtml(new Set(({rfi:['rfi', +CH.d <= 12 ? 'push' : 'rfi'], bb:['bb'], sb:['vsopen','bvb'], ip:['vsopen','squeeze'], f3:['3b'], cjbb:['jamcall'], cjsb:['jamcall','bvb']})[sp.id] || ['rfi']), 3) : ''}
    ${sp.f3 ? '<p class="muted">Only hands in your opening range are coloured. Everything else was folded before the 3-bet. If the 3-bettor is a known nit, fold more of the weak calls. If they 3-bet a lot, call and 4-bet wider in position.</p>' : ''}
    <p class="muted">Assumptions: 8-max table, 1bb big blind ante, a regular (non-bounty) tournament in the early or middle stage, no one else in the pot, and the open sizes shown. Near the bubble and at final tables, tighten calls and light 3-bets; the Trainer and Spot review apply that automatically when you pick a stage.</p>
    <p class="muted">Adjust for the player: widen steals and 3-bets against players who fold too much, tighten bluffs and value-bet more against players who call too much. In bounty (PKO) events, call jams wider when you cover the jammer.</p>
    <p class="muted">These charts start from equilibrium-style baselines and shift toward how the micro and low-stakes pool usually plays. They are not solver output. Check anything that looks off in a solver or ICM tool.</p>`;
}
function openChart(ch){
  CH.d = ch.d; CH.set = null;
  if (ch.kind === 'course'){ if (!courseOn()) setSrc('course'); CH.chero = ch.hero; CH.cvill = ch.vill; setMode('charts'); return; }
  if (courseOn()) setSrc('book');
  if (ch.kind === 'rfi'){ CH.spot = 'rfi'; CH.pos = ch.hero; }
  else if (ch.kind === 'v3'){ CH.spot = 'f3'; CH.pos = ch.hero; CH.v3 = ch.vill; }
  else if (ch.kind === 'vs'){ CH.spot = ch.hero === 'BB' ? 'bb' : ch.hero === 'SB' ? 'sb' : 'ip'; CH.opp = OGRP[ch.vill]; }
  else { CH.spot = ch.hero === 'BB' ? 'cjbb' : 'cjsb'; CH.opp = OGRP[ch.vill]; }
  setMode('charts');
}
function startDrill(){
  const D = DEPTHS[CH.d];
  const pack = PACKS.find(p => p.id === 'drill');
  pack.desc = `${chartTitle()}. Ten hands from this chart at ${D.label} stacks.`;
  startPack('drill');
  setMode('trainer');
}
function initCharts(){
  $('cIn').addEventListener('click', ev => {
    const sb = ev.target.closest('button[data-src]');
    if (sb){ if (sb.dataset.src === 'free'){ CH.set = 'free'; } else { CH.set = null; setSrc(sb.dataset.src); } renderCharts(); return; }
    const c = ev.target.closest('button[data-c]');
    if (c && !c.disabled){ CH[c.dataset.c] = c.dataset.v; renderCharts(); return; }
    if (ev.target.closest('#cDrill')) startDrill();
  });
  $('cText').addEventListener('click', async ev => {
    const bt = ev.target.closest('button[data-copy]'); if (!bt) return;
    const txt = bt.dataset.copy;
    try { await navigator.clipboard.writeText(txt); toast('Range copied'); }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast('Range copied'); } catch (e2) { toast('Copy failed. Select the text instead.'); }
      ta.remove();
    }
  });
}

