/* ================= LEARN: the zero-to-pro path =================
   Seven levels. Each unit = a short lesson + a drill + a pass mark
   (average score over your last N spots in that unit). */
const LEVELS = [
  {id:'L1', title:'Foundations', sub:'Short stacks first: most MTT money is won and lost here.', units:[
    {id:'pf', title:'Push or fold (10bb or less)', tids:['pf_rfi'], lesson:[
      'Under about 10bb a normal raise commits you anyway, so it is jam or fold. Never min-raise and fold.',
      'Ranges widen as you get closer to the button: about 15% of hands from UTG, 40% from the button, half from the small blind.',
      'Fold equity is the point: a jam often wins the blinds and antes without a fight. Pairs, any ace and suited broadways come first.',
      'Micro players call jams too wide, so jam value hands and trim pure offsuit bluffs.']},
    {id:'cj', title:'Calling all-ins', tids:['call_jam','g_jam'], lesson:[
      'Price first: chips to call ÷ final pot. In the big blind vs a 10bb jam you often need only 35–40% equity.',
      'Then their range: late seats jam wide, early seats jam strong. Your call range follows their jam range.',
      'Micro players jam tighter than the charts assume, so call a little tighter unless they are a maniac.',
      'Players still to act behind you make every call tighter.']},
    {id:'mid', title:'Opening with 13–30bb', tids:['rfi_mid'], lesson:[
      'Min-raise to about 2bb so folding to a re-jam costs little.',
      'From the hijack on, small pairs and weak aces jam instead of raising: they hate facing re-jams.',
      'Keep premiums in the raise range so your raises are never weak.']},
    {id:'deep', title:'Opening deep (30bb+)', tids:['rfi_deep','u_sb'], lesson:[
      'Open 2.2–2.5bb. The pool calls too much, so a bigger open earns more with your stronger range.',
      'Early seats stay tight: multiway pots punish dominated offsuit hands like KJo and QTo.',
      'Small blind: raise strong hands, limp the playable middle, fold the rest.']}
  ]},
  {id:'L2', title:'Defending', sub:'Stop over-folding: the ante makes you a big favourite to profit from defending.', units:[
    {id:'bbd', title:'Big blind defence', tids:['bb_def','g_bb'], lesson:[
      'With a big-blind ante you get a great price: vs a 2.5bb button open you need only about 23% equity. Defend around 60% vs the button.',
      '3-bet for value (plus a few suited wheel aces), call the rest. Against a micro 4-bet, keep only QQ+ and AK.',
      'Defend less vs early-seat opens and bigger sizes: those ranges are much stronger.']},
    {id:'sbip', title:'Small blind and in position', tids:['g_sb','g_cold'], lesson:[
      'From the small blind prefer 3-bet or fold: flatting invites squeezes and plays out of position.',
      'In position you can flat more: pairs and suited broadways win big pots against loose callers.',
      'Cold 3-bets at micro stakes should be mostly value.']},
    {id:'rejam', title:'Re-jamming 10–22bb', tids:['vs_open_jam'], lesson:[
      'With 10–22bb a re-jam over a late open wins the pot often and denies their equity.',
      'Jam hands with good equity that play badly after the flop: pairs, Ax, KQ.',
      'Re-jam less vs early-seat opens: they are strong and they call.']}
  ]},
  {id:'L3', title:'Aggression', sub:'When you raise and they fight back.', units:[
    {id:'v3', title:'Facing 3-bets', tids:['vs_3bet','g_3b'], lesson:[
      'Micro 3-bets are value-heavy. Continue tighter than solver charts.',
      'Deep: 4-bet QQ+ and AK, flat pairs and suited broadways (mostly in position), fold weak offsuit hands.',
      'With 20–30bb it is mostly jam or fold. Calling leaves awkward stacks.']},
    {id:'oj', title:'Getting re-jammed', tids:['g_ojam'], lesson:[
      'You have already invested, so the price is usually good. Compare your equity vs their range to that price.',
      'Late-seat re-jammers are wide: call more. Early-seat re-jams are strong.']},
    {id:'limp', title:'Limpers', tids:['g_limp'], lesson:[
      'Limpers are usually weak and passive. Isolate wide for value: 3bb plus 1bb per limper.',
      'With a short stack, jamming over limpers prints money: they rarely call.',
      'In the big blind, check the hands you do not raise. Free flops are fine.']}
  ]},
  {id:'L4', title:'Exploit player types', sub:'Same cards, different opponent, different best play.', units:[
    {id:'fish', title:'Vs fish', tids:['x_fish'], lesson:[
      'Fish call too much and rarely bluff. Value-bet more and thinner, 3-bet for value wider.',
      'Cut your bluffs: they do not fold. Fold more when a fish suddenly bets big.']},
    {id:'nit', title:'Vs nits', tids:['x_nit'], lesson:[
      'Nits fold too much: steal their blinds and bluff them more.',
      'When a nit raises, 3-bets or jams, believe it. Fold hands that only beat bluffs.']},
    {id:'mani', title:'Vs maniacs', tids:['x_maniac'], lesson:[
      'Maniacs open, 3-bet and jam far too wide. Call and re-jam wider for value.',
      'Do not bluff them. Check strong hands and let them bet into you.']}
  ]},
  {id:'L5', title:'Postflop', sub:'Range thinking on the flop, turn and river.', units:[
    {id:'cb', title:'C-betting', tids:['p_cbet'], lesson:[
      'When your range is stronger on the board, bet often and small.',
      'When the board hits the caller (low, connected), check more and bet bigger with your strong hands.',
      'Against calling stations: bet bigger for value and bluff less.']},
    {id:'vcb', title:'Facing c-bets', tids:['p_vcbet'], lesson:[
      'Small c-bets need little equity to call: defend pairs and draws.',
      'Raise your strongest hands and best draws; fold air with no backdoors.']},
    {id:'brl', title:'Turn barrels', tids:['p_barrel'], lesson:[
      'Keep betting value and draws that improved. Give up air with no equity.',
      'The micro pool calls turns too much: fewer bluffs, more thin value.']},
    {id:'riv', title:'River decisions', tids:['p_rcall'], lesson:[
      'Micro river bets are under-bluffed, especially big ones. Fold more than the pot odds suggest.',
      'Call with hands that beat their missed draws, and only when they can actually be bluffing.']},
    {id:'pex', title:'Postflop exploits', tids:['x_post'], lesson:[
      'Fish: value-bet thin, stop bluffing. Nits: bluff more, fold to their bets. Maniacs: call down lighter, trap.']}
  ]},
  {id:'L6', title:'Tournament pressure', sub:'ICM and bounties change the price of every all-in.', units:[
    {id:'bub', title:'Bubble play', tids:['i_bub','i_rest'], lesson:[
      'Two classic bubble leaks: calling all-ins too loose, and re-jamming too tight against big stacks that open wide.',
      'Calling a jam with 10-20bb when shorter stacks are around: QQ is about the line in a medium field (JJ+ small field, KK+ huge field). JJ and AKo are usually folds.',
      'The bigger the field, the more it plays like a satellite: doubling up is worth little, keeping your stack is worth a lot.',
      'Re-jam wide against a big stack opening 40-60%: they can only call a small part of it. Suited wheel aces (A5s, A4s) beat 88-99 here: they block AA/AK and unblock the folds.']},
    {id:'ft', title:'Final tables', tids:['i_call','i_push'], lesson:[
      'Medium stacks feel ICM most: against a stack that covers you, you can need 15-20% more equity than the pot odds say.',
      'Stacks shorter than yours are your targets; bigger stacks are dangerous. The chip leader can open, 3-bet and call wide.',
      'Raise/fold gaps matter little at final tables: calling ranges are tight anyway. If others call too wide, you jam tighter.']},
    {id:'pko', title:'Bounties (PKO)', tids:['k_call','k_push'], lesson:[
      'What matters is the bounty compared with the chips you risk: early (1 starting stack for 1-2 starting bounties) call very wide. BB vs a 20bb SB jam with a starting bounty: call about half your hands.',
      'More bounty money is not automatically a wider call: two bounties for two starting stacks is the same price as one for one.',
      'Late and at the final table stacks are worth 80-200 starting stacks, so a bounty adds little: call about one hand class wider than without bounties (e.g. TT, AQs). Short stacks play like normal ICM.',
      'You cover them: call and jam wider. They cover you: play as if there were no bounty. The chip leader can call extremely wide.']}
  ]},
  {id:'L7', title:'Pro exam', sub:'Everything mixed. Pass it and you have the whole system.', units:[
    {id:'exam', title:'Mixed exam', pass:{n:40, avg:85}, tids:['pf_rfi','call_jam','rfi_mid','rfi_deep','bb_def','g_sb','g_cold','vs_open_jam','vs_3bet','g_ojam','g_limp','x_pre','p_cbet','p_vcbet','p_barrel','p_rcall','i_call','k_call'], lesson:[
      'Forty mixed spots from every unit. Score an average of 85 or more over your last forty to pass.']}
  ]}
];
const UNITS = []; const UNIT_BY_ID = {};
LEVELS.forEach((L, li) => L.units.forEach(u => { u.level = li; u.pass = u.pass || {n:20, avg:80}; UNITS.push(u); UNIT_BY_ID[u.id] = u; }));
function unitState(u){
  const s = (store.units || {})[u.id] || {sc:[], done:false};
  const sc = s.sc || []; const avg = sc.length ? Math.round(sc.reduce((a, b) => a + b, 0) / sc.length) : 0;
  return {n:sc.length, avg, done:!!s.done};
}
function unitResult(uid, score){
  const u = UNIT_BY_ID[uid]; if (!u) return;
  const s = store.units[uid] || (store.units[uid] = {sc:[], done:false});
  s.sc.push(score); if (s.sc.length > u.pass.n) s.sc.splice(0, s.sc.length - u.pass.n);
  const avg = s.sc.reduce((a, b) => a + b, 0) / s.sc.length;
  if (!s.done && s.sc.length >= u.pass.n && avg >= u.pass.avg){ s.done = true; setTimeout(() => toast(`Unit passed: ${u.title} ✓`), 300); }
}
function levelUnlocked(li){
  if (li === 0 || store.unlockAll) return true;
  return LEVELS[li - 1].units.every(u => unitState(u).done);
}
function pathProgress(){ const d = UNITS.filter(u => unitState(u).done).length; return {d, n:UNITS.length}; }
function nextUnit(){ for (let i = 0; i < UNITS.length; i++){ const u = UNITS[i]; if (!unitState(u).done && levelUnlocked(u.level)) return u; } return null; }

let LX = {open:null};
function renderLearn(){
  progressStore();
  const pp = pathProgress(); const nu = nextUnit();
  let h = `<div class="l-head"><div><h2>Zero to pro</h2><p class="hint">${pp.d} of ${pp.n} units passed. Each unit: read the short lesson, then pass its drill.</p></div>
    <label class="l-unlock"><input type="checkbox" id="lUnlock" ${store.unlockAll ? 'checked' : ''}> Unlock all levels</label></div>
    <div class="l-bar"><i style="width:${pp.d / pp.n * 100}%"></i></div>`;
  if (nu) h += `<button class="btn primary l-next" data-unit="${nu.id}">Continue: ${esc(nu.title)} →</button>`;
  LEVELS.forEach((L, li) => {
    const open = levelUnlocked(li);
    const done = L.units.filter(u => unitState(u).done).length;
    h += `<section class="l-level${open ? '' : ' locked'}"><div class="l-lh"><span class="l-num">${li + 1}</span><div><h3>${esc(L.title)}</h3><p>${esc(L.sub)}</p></div><span class="l-cnt">${open ? `${done}/${L.units.length}` : '🔒'}</span></div>`;
    for (const u of L.units){
      const st = unitState(u);
      const icon = st.done ? '✓' : open ? '▶' : '🔒';
      const isOpen = LX.open === u.id;
      h += `<div class="l-unit${st.done ? ' done' : ''}${isOpen ? ' open' : ''}">
        <button class="l-ur" data-toggle="${u.id}" ${open ? '' : 'disabled'} aria-expanded="${isOpen}">
          <span class="l-ic">${icon}</span><span class="l-ut">${esc(u.title)}</span>
          <span class="l-us">${st.n ? `${st.n}/${u.pass.n} · avg ${st.avg}` : `pass: avg ${u.pass.avg}+ over ${u.pass.n}`}</span></button>
        ${isOpen ? `<div class="l-body"><ul>${u.lesson.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${unitTips(u)}
          <div class="l-prog"><i style="width:${Math.min(100, st.n / u.pass.n * 100)}%;background:${st.avg >= u.pass.avg ? 'var(--best)' : 'var(--brand)'}"></i></div>
          <button class="btn primary" data-unit="${u.id}">${st.done ? 'Practise again' : st.n ? 'Continue drill' : 'Start drill'}</button></div>` : ''}
      </div>`;
    }
    h += `</section>`;
  });
  $('lPath').innerHTML = (typeof learnRyeBanner === 'function' ? learnRyeBanner() : '') + h;
  // side panel: today, leaks, skills
  const due = dueLeaks().length, total = store.leaks.length;
  const dg = store.daily.n, goal = store.goal;
  const wk = weakest(3);
  let side = `<section class="panel"><p class="kicker">Today</p><div class="l-today"><div class="ring" style="width:110px;height:110px;margin:0">${ringSVG(Math.min(100, dg / goal * 100), dg >= goal ? 'var(--best)' : 'var(--brand)')}<div class="in"><div class="big" style="font-size:32px">${dg}</div><div class="sm">of ${goal}</div></div></div>
    <div><b>Daily goal</b><p class="hint">${dg >= goal ? 'Done for today. Nice.' : `${goal - dg} spots to go.`}</p><p class="hint">🔥 ${streakDays()} day streak</p>
    <label class="hint">Goal <select id="lGoal">${[15,30,50,100].map(v => `<option ${v === goal ? 'selected' : ''}>${v}</option>`).join('')}</select> spots</label></div></div></section>`;
  side += `<section class="panel"><p class="kicker">Fix my leaks</p><h3 style="margin:6px 0">${due} due now</h3>
    <p class="hint">${total ? `${total} spots you missed are in your review queue. Each comes back after 1, 3, 7 and 21 days until you get it right four times.` : 'Spots you miss will appear here for spaced review.'}</p>
    <button class="btn ${due ? 'primary' : 'ghost'}" id="lLeaks" ${due ? '' : 'disabled'} style="margin-top:10px">Review ${Math.min(10, due) || ''} leaks</button></section>`;
  const rows = skillRows();
  side += `<section class="panel"><p class="kicker">Skills</p>${wk.length ? `<p class="hint" style="margin:6px 0 10px">Weakest: ${wk.map(w => esc(w.label)).join(', ')}.</p>` : '<p class="hint" style="margin:6px 0 10px">Play 8+ spots of a type to get a rating.</p>'}
    <div class="l-skills">${rows.map(r => `<button class="l-sk" data-cat="${r.id}" title="Drill ${esc(r.label)}">
      <span class="l-skn">${esc(r.label)}<small>${r.n ? `${r.n} spots` : esc(r.sub)}</small></span>
      <span class="l-skb"><i style="width:${r.n ? r.ema : 0}%;background:${r.lvl.col}"></i></span>
      <span class="l-skv" style="color:${r.lvl.col}">${r.n >= 8 ? r.ema : '–'}</span></button>`).join('')}</div>
    <p class="hint" style="margin-top:8px">Tap a skill to drill it. Ratings: Leak &lt;55, Improving, Solid 75+, Mastered 88+.</p></section>`;
  $('lSide').innerHTML = side;
}
// RYE course lessons that match a unit's drills (owner / enabled accounts only)
function unitTips(u){
  if (typeof courseTipsHtml !== 'function' || typeof spotKeys !== 'function') return '';
  const keys = new Set(); let seed = 11; const r = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (const t of u.tids){ const T = TEMPLATES[t]; if (!T || !T.gen) continue; for (let i = 0; i < 3; i++){ try { spotKeys({tid:t, ...T.gen(r)}).forEach(k => keys.add(k)); } catch (e){} } }
  return courseTipsHtml(keys, 3);
}
function startUnit(uid){ setMode('trainer'); startPack('unit:' + uid); }
function initLearn(){
  $('tabLearn').onclick = () => setMode('learn');
  const root = $('learn');
  root.addEventListener('click', e => {
    const t = e.target.closest('[data-toggle]'); if (t){ LX.open = LX.open === t.dataset.toggle ? null : t.dataset.toggle; renderLearn(); return; }
    const u = e.target.closest('[data-unit]'); if (u){ startUnit(u.dataset.unit); return; }
    const c = e.target.closest('[data-cat]'); if (c){ setMode('trainer'); startPack('cat:' + c.dataset.cat); return; }
    if (e.target.closest('#lLeaks')){ setMode('trainer'); startPack('leaks'); }
  });
  root.addEventListener('change', e => {
    if (e.target.id === 'lUnlock'){ store.unlockAll = e.target.checked; save(); renderLearn(); }
    if (e.target.id === 'lGoal'){ store.goal = +e.target.value; save(); renderLearn(); }
  });
}
