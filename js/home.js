/* ================= HOME: your progress dashboard ================= */
function histDays(n){
  const out = [], h = store.hist || {};
  for (let i = n - 1; i >= 0; i--){
    const d = new Date(Date.now() - i * 864e5);
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const e = h[k] || {n:0, s:0};
    out.push({d:k, n:e.n, avg:e.n ? Math.round(e.s / e.n) : null});
  }
  return out;
}
const shortDay = k => new Date(k + 'T00:00:00').toLocaleDateString('en-GB', {day:'numeric', month:'short'});
// single-series bars: rounded data ends, 2px gaps, recessive grid, per-bar hover tooltip, label on the latest bar
function spotsChart(series){
  const W = 640, H = 200, L = 34, R = 8, T = 18, B = 26;
  const n = series.length, max = Math.max(1, ...series.map(p => p.n));
  const raw = max / 4, p10 = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p10;
  const step = Math.max(1, (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p10), top = Math.ceil(max / step) * step;
  const cw = (W - L - R) / n, bw = Math.max(2, cw - 2), y = v => T + (H - T - B) * (1 - v / top);
  let g = '<g class="grid">', ax = '<g class="ax">';
  for (let v = 0; v <= top; v += step){ g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/>`; ax += `<text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`; }
  series.forEach((p, i) => { if ((n - 1 - i) % 3 === 0) ax += `<text x="${L + i * cw + cw / 2}" y="${H - 6}" text-anchor="middle">${shortDay(p.d)}</text>`; });
  g += '</g>'; ax += '</g>';
  let cols = '';
  series.forEach((p, i) => {
    const x = L + i * cw + 1, yy = y(p.n), bottom = y(0), h = bottom - yy, r = Math.min(4, bw / 2, h);
    const path = h > 0 ? `M${x},${bottom}V${yy + r}Q${x},${yy} ${x + r},${yy}H${x + bw - r}Q${x + bw},${yy} ${x + bw},${yy + r}V${bottom}Z` : '';
    cols += `<g class="col" data-tip="${esc(shortDay(p.d))}: ${p.n} spot${p.n === 1 ? '' : 's'}${p.avg != null ? ` · avg ${p.avg}` : ''}"><rect class="hit" x="${L + i * cw}" y="${T}" width="${cw}" height="${H - T - B}"/>${path ? `<path class="bar" d="${path}"/>` : ''}</g>`;
  });
  const last = series[n - 1];
  const lbl = last && last.n ? `<text class="lbl" x="${L + (n - 1) * cw + cw / 2}" y="${y(last.n) - 6}" text-anchor="middle">${last.n}</text>` : '';
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Spots solved per day: ${series.map(p => `${shortDay(p.d)} ${p.n}`).join(', ')}">${g}${ax}${cols}${lbl}</svg>`;
}
function homeSession(){
  const ss = store.sessions || [], s = ss[0];
  if (!s) return `<section class="panel hm-hh"><div><h2 class="hm-h2">Your real hands</h2>
      <p class="hint">After you play, import your GGPoker PokerCraft hand histories. You get the decisions that cost you the most, in big blinds, and they go straight into your leak queue.</p></div>
      <button class="btn ghost" data-hgo="review">Review a session</button></section>`;
  const prev = ss[1], trend = prev && prev.graded && s.graded ? s.acc - prev.acc : null;
  const gap = (s.freq || []).filter(x => Math.abs(x.you - x.chart) >= 8).sort((a, b) => Math.abs(b.you - b.chart) - Math.abs(a.you - a.chart))[0];
  const worst = Object.entries(s.cats).filter(([, c]) => c.bb > 0).sort((a, b) => b[1].bb - a[1].bb)[0];
  return `<section class="panel hm-hh"><div><h2 class="hm-h2">Last session · ${esc(sesLong(s))}</h2>
      <p class="hint">${s.hands} hands, ${s.tourneys.length} tournament${s.tourneys.length === 1 ? '' : 's'}. <b>${s.acc}%</b> matched the charts${trend != null ? ` (${trend >= 0 ? '+' : ''}${trend} vs the session before)` : ''}. Lost to mistakes: <b>${fmtBB({bb:s.bb, exact:false})}</b>.${worst ? ` Biggest leak: ${esc(((CATS[worst[0]] || {label:'other'}).label).toLowerCase())}.` : ''}${gap ? ` ${esc(gap.label)}: you ${gap.you}%, charts ${gap.chart}%.` : ''}</p></div>
      <div class="hm-cta">${s.top.length ? '<button class="btn primary" data-hgo="pack:session">Drill costliest hands</button>' : ''}${gap && gap.k === 'xr' ? '<button class="btn ghost" data-hgo="pack:xr">Check-raise lab</button>' : ''}<button class="btn ghost" data-hgo="review">Review a session</button></div></section>`;
}
function renderHome(){
  progressStore();
  const name = typeof AUTH !== 'undefined' && AUTH.user ? userName().split(' ')[0] : '';
  const solved = store.solved || 0, avg = solved ? Math.round(store.scoreSum / solved) : 0;
  const L_ON = typeof can !== 'function' || can('learn'), SIM_ON = typeof can !== 'function' || can('sim');
  const pp = pathProgress(), nu = L_ON ? nextUnit() : null, due = dueLeaks().length;
  const today = store.daily.n, goal = store.goal || 30, streak = streakDays();
  const days = histDays(14), week = days.slice(-7).reduce((a, p) => a + p.n, 0);
  const rows = skillRows(), rated = rows.filter(r => r.n >= 8), weak = weakest(3);
  const hr = new Date().getHours();
  const hello = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  const summary = !solved ? (L_ON ? 'Start with the first Learn unit: short-stack push or fold. Ten minutes a day builds the whole system.' : 'Start with a Daily 10 in the Trainer. Ten minutes a day builds the whole system.')
    : `${solved} spots solved at an average of ${avg}.${weak.length ? ` Your weakest area is ${weak[0].label.toLowerCase()}.` : ''}`;
  const kpi = (label, val, note, col) => `<div class="kpi"><small>${label}</small><b${col ? ` style="color:${col}"` : ''}>${val}</b><span>${note}</span></div>`;
  let h = `<div class="hm">
    <section class="panel hm-hero"><div><p class="kicker">${esc(new Date().toLocaleDateString('en-GB', {weekday:'long', day:'numeric', month:'long'}))}</p>
      <h2>${hello}${name ? ', ' + esc(name) : ''}</h2><p class="hint">${esc(summary)}</p></div>
      <div class="hm-cta">${nu ? `<button class="btn primary" data-hgo="unit:${nu.id}">${solved ? 'Continue' : 'Start'}: ${esc(nu.title)} →</button>` : '<button class="btn primary" data-hgo="pack:quick">Daily 10 →</button>'}
        ${due ? `<button class="btn ghost" data-hgo="pack:leaks">Fix ${Math.min(due, 10)} leak${due === 1 ? '' : 's'}</button>` : ''}
        ${SIM_ON ? '<button class="btn ghost" data-hgo="pack:sim" title="50-hand rounds in a real tournament situation">🏟 Tournament simulator</button>' : ''}
        <button class="btn ghost" data-hgo="pack:warmup" title="12 spots before you play: due leaks, last session's costliest hands, weakest skills">🔥 Pre-session warm-up</button></div></section>
    <div class="kpis">
      ${kpi('Spots solved', solved.toLocaleString('en-US'), `${week} this week`)}
      ${kpi('Average score', solved ? avg : '–', solved ? (avg >= 85 ? 'excellent' : avg >= 75 ? 'solid' : avg >= 60 ? 'improving' : 'keep drilling') : 'no spots yet', solved ? ringColor(avg, solved) : '')}
      ${kpi('Today', `${today}<small class="kpi-of">/${goal}</small>`, today >= goal ? 'daily goal done ✓' : `${goal - today} to your goal`)}
      ${kpi('Day streak', `🔥 ${streak}`, streak ? 'keep it going' : 'solve a spot to start')}
      ${L_ON ? kpi('Units passed', `${pp.d}<small class="kpi-of">/${pp.n}</small>`, nu ? `next: ${esc(nu.title)}` : 'path complete') : ''}
      ${kpi('Leaks due', due, `${(store.leaks || []).length} in your queue`, due ? 'var(--mistake)' : '')}
    </div>
    ${homeSession()}
    ${homeDaily()}
    ${typeof tipsPanel === 'function' ? tipsPanel() : ''}
    <div class="hm-grid${L_ON ? "" : " solo"}">
      <section class="panel chart hm-chart"><h2>Practice</h2><p class="hint">Spots solved per day, last 14 days</p>${days.some(p => p.n) ? spotsChart(days) : '<p class="empty">No practice yet. Your daily activity shows up here.</p>'}</section>
      <section class="panel"${L_ON ? '' : ' hidden'}><h2 class="hm-h2">Zero to pro</h2><p class="hint">${pp.d} of ${pp.n} units passed</p><div class="hm-levels">${LEVELS.map((L, i) => {
          const d = L.units.filter(u => unitState(u).done).length, open = levelUnlocked(i);
          return `<button class="hm-lv" data-hgo="learn"><span class="l-num">${i + 1}</span><span class="hm-lt">${esc(L.title)}<small>${open ? `${d}/${L.units.length} units` : 'locked'}</small></span><span class="hm-lb"><i style="width:${d / L.units.length * 100}%"></i></span></button>`; }).join('')}</div></section>
    </div>
    <section class="panel"><div class="hm-sh"><div><h2 class="hm-h2">Skills</h2><p class="hint">${rated.length ? `${rated.length} of ${rows.length} rated.${weak.length ? ` Focus next: ${weak.map(w => esc(w.label)).join(', ')}.` : ''}` : 'Play 8 or more spots of a type to get a rating.'} Tap a skill to drill it.</p></div></div>
      <div class="hm-skills">${rows.map(r => `<button class="hm-sk" data-hgo="cat:${r.id}"><span class="hm-skt">${esc(r.label)}</span>
        <span class="hm-skv" style="color:${r.lvl.col}">${r.n >= 8 ? r.ema : '–'}</span>
        <span class="hm-skb"><i class="${r.n >= 8 ? '' : 'pre'}" style="width:${r.n >= 8 ? r.ema : r.n / 8 * 100}%;background:${r.lvl.col}"></i></span>
        <small>${r.n >= 8 ? r.lvl.label : r.n ? `${r.n}/8 spots` : esc(r.sub)}</small></button>`).join('')}</div></section>
  </div>`;
  $('home').innerHTML = h;
}
function homeDaily(){
  const dd = store.dailyDrill || {}, done = dd[todayKey()];
  const ds = typeof dailyStreak === 'function' ? dailyStreak() : 0;
  // leaks grouped by spot type, biggest groups first
  const groups = {};
  for (const l of (store.leaks || [])){ const t = l.p && l.p.tid; if (t && TEMPLATES[t]) groups[t] = (groups[t] || 0) + 1; }
  const top = Object.entries(groups).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const card = (go, ic, t, sub, col) => `<button class="hm-mode" data-hgo="${go}" style="--mc:${col}"><span class="hm-mi">${ic}</span><span><b>${t}</b><small>${sub}</small></span></button>`;
  return `<section class="panel"><div class="hm-sh"><div><h2 class="hm-h2">Daily challenge</h2><p class="hint">${done != null ? `Today's drill done: <b>${done}</b>.` : 'Today\'s 20 spots are waiting, the same set for every player.'} Daily streak: 🔥 ${ds}.</p></div></div>
    <div class="hm-modes">
      ${card('pack:daily', '📅', 'Daily drill', done != null ? 'Done today · practise again' : '20 spots · one score a day', '#2F8F6B')}
      ${card('pack:streak', '⚡', 'Streak', `Until your first mistake · best ${store.streakBest || 0}`, '#D9822B')}
      ${card('pack:rush', '⏱', 'Rush', `3 minutes · best ${store.rushBest || 0} right`, '#C0392B')}
      ${typeof can === 'function' && can('rye') ? card('pack:ryefree', '📗', 'RYE free ranges', '224 charts at 50/30/15bb', '#7A4FB5') : ''}
    </div>
    ${top.length ? `<p class="kicker" style="margin:14px 0 6px">Your leaks by spot</p><div class="hm-leaks">${top.map(([t, n]) => `<button class="hm-leak" data-hgo="pack:leaks~${t}"><span>${esc(TEMPLATES[t].name)}</span><b>${n}</b></button>`).join('')}</div>` : ''}
  </section>`;
}
function initHome(){
  $('home').addEventListener('click', e => {
    const b = e.target.closest('[data-hgo]'); if (!b) return;
    const [k, v] = b.dataset.hgo.split(':');
    if (k === 'unit') startUnit(v);
    else if (k === 'pack'){ setMode('trainer'); startPack(v.replace('~', ':')); }
    else if (k === 'cat'){ setMode('trainer'); startPack('cat:' + v); }
    else if (k === 'learn') setMode('learn');
    else if (k === 'review'){ store.rsub = 'hh'; setMode('review'); }
  });
  const tip = $('tip');
  const show = (c, x, y) => { tip.textContent = c.dataset.tip; tip.classList.add('on'); tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, x + 12)) + 'px'; tip.style.top = (y - 36) + 'px'; };
  document.addEventListener('mousemove', e => { const c = e.target.closest && e.target.closest('.chart [data-tip]'); if (c) show(c, e.clientX, e.clientY); else tip.classList.remove('on'); });
  document.addEventListener('touchstart', e => { const c = e.target.closest && e.target.closest('.chart [data-tip]'); if (c){ const r = c.getBoundingClientRect(); show(c, r.left, r.top); } else tip.classList.remove('on'); }, {passive:true});
}
