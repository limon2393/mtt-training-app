/* ---------- packs ---------- */
const PACKS = [
  {id:'solver', name:'Solver spots', desc:'Postflop spots solved by a CFR solver with this app\'s ranges: c-bets, facing c-bets, turn barrels, river calls. Graded by EV lost, with the pool exploit for each hand.', icon:'🧮', color:'#2F6F9F', tids:[]},
  {id:'sim', name:'Tournament simulator', desc:'Rounds of 50+ hands in a real tournament situation you set: stage, players left, NLH / PKO / Mystery bounty, stack size and field. Preflop to river.', icon:'🏟', color:'#B5482E', tids:[]},
  {id:'quick', name:'Quick quiz', desc:'Ten fresh spots from every drill type, preflop and postflop. A new random set every time.', icon:'★', color:'#C2872A', tids:Object.keys(TEMPLATES)},
  {id:'daily', name:'Daily drill', desc:'Today\'s 20 spots, the same for every player. Your first run of the day is your score, and it keeps your daily streak going.', icon:'📅', color:'#2F8F6B', tids:[]},
  {id:'streak', name:'Streak', desc:'Spots from every drill type, one after another, until your first mistake. Beat your best run.', icon:'⚡', color:'#D9822B', tids:[]},
  {id:'rush', name:'Rush (3 minutes)', desc:'As many right answers as you can in three minutes. Each mistake costs 10 seconds.', icon:'⏱', color:'#C0392B', tids:[]},
  {id:'ryefree', name:'RYE free ranges', desc:'Spots from the Raise Your Edge free tournament ranges (50, 30 and 15bb), graded against those charts.', icon:'📗', color:'#7A4FB5', tids:['ryefree'], rye:true},
  {id:'pushfold', name:'Push/fold drills', desc:'Short-stack jams, re-jams and calls from 5 to 15bb.', icon:'♠', color:'#E07A12', tids:['pf_rfi','call_jam','vs_open_jam','g_jam','g_limp']},
  {id:'opening', name:'Opening ranges', desc:'First-in decisions from 5bb to 100bb, straight from the charts.', icon:'♦', color:'#3C74C9', tids:['pf_rfi','rfi_mid','rfi_deep','g_rfi','g_limp']},
  {id:'bbdef', name:'Big blind defense', desc:'Defending, 3-betting and calling off from the big blind.', icon:'♣', color:'#2E8B4E', tids:['bb_def','call_jam','g_bb','g_sb']},
  {id:'aggro', name:'Facing aggression', desc:'Opens, 3-bets and jams in front of you.', icon:'♥', color:'#B93A45', tids:['vs_3bet','vs_open_jam','call_jam','g_cold','g_3b','g_ojam','g_jam']},
  {id:'mix', name:'Deep-stack mix', desc:'Random 30bb+ spots: opens, defends, cold 3-bets and 4-bets.', icon:'🎲', color:'#4B6F8A', tids:['rfi_deep','bb_def','vs_3bet','g_cold','g_3b','g_sb']},
  {id:'post', name:'Postflop drills', desc:'C-bets, facing c-bets, turn barrels and river calls on random boards.', icon:'🂠', color:'#8A4FB8', tids:['p_cbet','p_vcbet','p_barrel','p_rcall']},
  {id:'leaks', name:'Fix my leaks', desc:'Spots you missed, brought back on a spaced schedule until you get them right four times.', icon:'🩹', color:'#D6453D', tids:[]},
  {id:'xr', name:'Check-raise lab', desc:'Big blind against flop c-bets: when to check-raise, call or fold. Dealt toward the hands that should raise.', icon:'⤴', color:'#8A4FB8', tids:['p_xr']},
  {id:'exploit', name:'Exploit lab', desc:'Spots against fish, nits, maniacs and regs. Same cards, different best play.', icon:'🐟', color:'#1FA4A0', tids:['x_pre','x_pre','x_post']},
  {id:'tourney', name:'ICM & bounties', desc:'Bubble, final-table and bounty all-ins, solved with real ICM and bounty maths.', icon:'🏆', color:'#9B3FC0', tids:['i_call','i_push','i_bub','i_rest','k_call','k_push']},
  {id:'warmup', name:'Pre-session warm-up', desc:'Twelve spots before you play: leaks that are due, your costliest hands from last session, and your weakest skills.', icon:'🔥', color:'#C2872A', tids:[]},
  {id:'saved', name:'Saved spots', desc:'Spots you bookmarked, in the order you saved them.', icon:'🔖', color:'#6B55B8', tids:[]},
  {id:'drill', name:'Chart drill', desc:'', icon:'▦', color:'#1F8C88', tids:['drill'], hidden:true}
];
TEMPLATES.drill = {name:'Chart drill', build:solveSpot, gen:r => drillParams(r)};

/* ---------- persistence ---------- */
const STORE_KEY = 'pokerquiz.v2';
let store = {solved:0, scoreSum:0, days:[], saved:[], recent:[], guide:null, mode:'trainer', settings:{timer:true, secs:30, theme:'system'}};
try { const raw = localStorage.getItem(STORE_KEY); if (raw) store = Object.assign(store, JSON.parse(raw)); } catch (e) {}
const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) {} if (window.onStoreSaved) window.onStoreSaved(); };
function streakDays(){
  const set = new Set(store.days); let n = 0; const d = new Date();
  if (!set.has(todayKey())) d.setDate(d.getDate() - 1);
  while (true){
    const k = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    if (!set.has(k)) break; n++; d.setDate(d.getDate() - 1);
  }
  return n;
}
const spotKey = p => JSON.stringify(Object.keys(p).sort().map(k => [k, p[k]]));
const handKey = p => { const q = {...p}; delete q.suits; return spotKey(q); };

/* ---------- state ---------- */
const S = {pack:'quick', quiz:[], idx:0, view:'table', done:false, timer:null, left:0, search:''};

function getPack(id){
  const p = PACKS.find(x => x.id === id); if (p) return p;
  if (String(id).startsWith('unit:')){ const u = UNIT_BY_ID[id.slice(5)]; if (u) return {id, name:u.title, desc:`Learn path · pass with an average of ${u.pass.avg}+ over your last ${u.pass.n} spots.`, icon:'🎓', color:'#C2872A', tids:u.tids, unit:u, hidden:true}; }
  if (String(id).startsWith('mist:')) return {id, name:'All your mistakes', desc:'Every mistake from this session, costliest first, ten at a time. Your place is saved.', icon:'🎯', color:'#D6453D', tids:[], hidden:true};
  if (String(id).startsWith('leaks:')){ const t = id.slice(6); if (TEMPLATES[t]) return {id, name:'Leaks: ' + TEMPLATES[t].name, desc:`Spots of this type you missed earlier, until you get each one right four times.`, icon:'🩹', color:'#D6453D', tids:[], hidden:true}; }
  if (id === 'session') return {id, name:'Your costliest hands', desc:'The decisions that cost you the most in your last reviewed session.', icon:'📉', color:'#D6453D', tids:[], hidden:true};
  if (String(id).startsWith('notes:')){ const [, nm, list] = String(id).match(/^notes:([^|]*)\|(.*)$/) || []; const tids = (list || '').split(',').filter(t => TEMPLATES[t] && TEMPLATES[t].gen);
    if (tids.length) return {id, name:'Course drill: ' + (nm || 'notes'), desc:'Spots for the course lesson you just read.', icon:'📚', color:'#7A4FB5', tids, hidden:true}; }
  if (String(id).startsWith('cat:')){ const c = CATS[id.slice(4)]; if (c) return {id, name:'Drill: ' + c.label, desc:`Ten spots of ${c.label.toLowerCase()} (${c.sub}).`, icon:'🎯', color:'#3C74C9', tids:c.tids, hidden:true}; }
  return PACKS[0];
}
function startPack(id){
  if (typeof can === 'function'){
    if (id === 'sim' && !can('sim')){ toast('The tournament simulator is not enabled for your account.'); return; }
    if (String(id).startsWith('unit:') && !can('learn')){ toast('The Learn path is not enabled for your account.'); return; }
  }
  if (id === 'sim'){ openSimSetup(); return; }
  if (id === 'solver'){ startSolverPack(); return; }
  if (id === 'ryefree' && typeof startRyeFree === 'function'){
    if (typeof can === 'function' && !can('rye')){ toast('The RYE ranges are not enabled for your account.'); return; }
    if (!RF.nodes){ startRyeFree(null); return; }
    if (!S.rfKeep) RF.only = null;
    S.rfKeep = false;
  }
  stopRush();
  const pack = getPack(id); id = pack.id;
  let quiz;
  if (id === 'daily'){
    quiz = dailyQuiz();
    const d = store.dailyDrill || {};
    if (d[todayKey()] != null) setTimeout(() => toast(`Today's score is saved (${d[todayKey()]}). This run is practice.`), 300);
  } else if (id === 'streak'){
    S.quiz = []; quiz = [freshSpot()];
  } else if (id === 'rush'){
    S.quiz = []; quiz = [freshSpot()];
  } else if (id === 'leaks'){
    progressStore();
    const due = dueLeaks();
    if (!due.length){ toast(store.leaks.length ? 'No leaks due right now. Come back later.' : 'No leaks yet. Missed spots land here.'); return; }
    quiz = due.slice(0, 10).map(l => ({params:{...l.p}, answer:null, score:null, verdict:null}));
  } else if (String(id).startsWith('mist:')){
    const list = typeof sessionMistakes === 'function' ? sessionMistakes(id.slice(5)) : null;
    if (!list || !list.length){ toast('Open this session in My hands first, then start the drill from there.'); return; }
    store.drillPos = store.drillPos || {};
    let pos = (store.drillPos[id.slice(5)] || 0); if (pos >= list.length) pos = 0;
    S.mistPos = pos; S.mistTotal = list.length;
    quiz = list.slice(pos, pos + 10).map(p => ({params:p, answer:null, score:null, verdict:null}));
    pack.desc = `Mistakes ${pos + 1}–${pos + quiz.length} of ${list.length} from this session, costliest first. Your place is saved.`;
  } else if (String(id).startsWith('leaks:')){
    progressStore();
    const t = id.slice(6), due = new Set(dueLeaks().map(l => l));
    const list = (store.leaks || []).filter(l => l.p && l.p.tid === t).sort((a, b) => (due.has(b) ? 1 : 0) - (due.has(a) ? 1 : 0));
    if (!list.length){ toast('No leaks of that type right now.'); return; }
    quiz = shuffle(list.slice(0, 10)).map(l => ({params:{...l.p}, answer:null, score:null, verdict:null}));
  } else if (id === 'session'){
    quiz = sessionQuiz(10);
    if (!quiz.length){ toast('Review a session first'); return; }
  } else if (id === 'warmup'){
    quiz = warmupQuiz();
  } else if (id === 'saved'){
    if (!store.saved.length){ toast('Save a spot with the bookmark button first'); return; }
    quiz = store.saved.slice(-10).map(params => ({params:{...params}, answer:null, score:null, verdict:null}));
  } else {
    // shuffled bag of spot types so a set mixes them, then fresh random deals
    const recent = new Set(store.recent || []);
    quiz = []; const seen = new Set(); let bag = []; let guard = 0;
    while (quiz.length < 10 && guard++ < 400){
      if (!bag.length) bag = shuffle(pack.tids);
      const tid = bag.pop();
      const s = makeSpot(tid); const k = handKey(s.params);
      if (seen.has(k) || (recent.has(k) && guard < 300)){ bag.push(tid); continue; }
      seen.add(k); quiz.push(s);
    }
    store.recent = [...(store.recent || []), ...seen].slice(-150);
    save();
  }
  Object.assign(S, {pack:id, quiz, idx:0, done:false});
  if (id === 'rush'){ S.rushEnd = Date.now() + 180000; S.rushTick = setInterval(rushTick, 250); }
  if (store.mode !== 'trainer' && typeof setMode === 'function' && document.body.dataset.mode && document.body.dataset.mode !== 'trainer') setMode('trainer');
  $('packTitle').textContent = pack.name; $('srcBadge').textContent = (typeof RF !== 'undefined' && RF.nodes ? '★ RYE ranges' : '★ RYE course charts');
  $('packDesc').textContent = pack.desc;
  startQuestion();
}
// a pack from a ready-made list of spots (e.g. the costliest hands of a session)
function startQuizPack(id, name, desc, quiz){
  if (!quiz.length){ toast('Nothing to drill yet'); return; }
  Object.assign(S, {pack:id, quiz, idx:0, done:false, simSaved:false});
  if (document.body.dataset.mode !== 'trainer') setMode('trainer');
  $('packTitle').textContent = name; $('packDesc').textContent = desc;
  if (id === 'solver') $('srcBadge').textContent = '★ Solver baseline + exploit notes';
  else $('srcBadge').textContent = (typeof RF !== 'undefined' && RF.nodes ? '★ RYE ranges' : '★ RYE course charts');
  startQuestion();
}
function cur(){ return S.quiz[S.idx]; }
/* ---- daily / streak / rush ---- */
const MIX_TIDS = () => (PACKS.find(p => p.id === 'quick').tids || []).filter(t => TEMPLATES[t] && TEMPLATES[t].gen && t !== 'drill' && t !== 'ryefree');
function freshSpot(r = rand){
  const tids = MIX_TIDS(); const seen = new Set(S.quiz.map(q => handKey(q.params)));
  for (let g = 0; g < 60; g++){ const s = makeSpot(tids[Math.floor(r() * tids.length)], r); if (!seen.has(handKey(s.params))) return s; }
  return makeSpot(tids[0], r);
}
const dayHash = k => { let h = 2166136261; for (const c of k) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
function dailyQuiz(){
  const r = rngFrom(dayHash('daily:' + todayKey())); const tids = MIX_TIDS(); const out = []; const seen = new Set();
  let bag = [], g = 0;
  while (out.length < 20 && g++ < 400){
    if (!bag.length) bag = shuffle(tids, r);
    const s = makeSpot(bag.pop(), r); const k = handKey(s.params);
    if (seen.has(k)) continue; seen.add(k); out.push(s);
  }
  return out;
}
function dailyStreak(){
  const d = store.dailyDrill || {}; let n = 0; const t = new Date();
  if (!d[todayKey()]) t.setDate(t.getDate() - 1);
  while (true){ const k = `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`; if (d[k] == null) break; n++; t.setDate(t.getDate() - 1); }
  return n;
}
function stopRush(){ if (S.rushTick){ clearInterval(S.rushTick); S.rushTick = null; } }
function rushLeft(){ return Math.max(0, Math.ceil((S.rushEnd - Date.now()) / 1000)); }
function rushTick(){
  if (S.pack !== 'rush'){ stopRush(); return; }
  const left = rushLeft(), right = S.quiz.filter(q => q.answer && (q.verdict === 'best' || q.verdict === 'good')).length;
  const el = $('qCount'); if (el) el.textContent = `⏱ ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} · ${right} right`;
  if (left <= 0){
    stopRush();
    S.quiz = S.quiz.filter(q => q.answer);
    if (!S.quiz.length){ toast('Time is up'); return; }
    S.done = true; S.idx = S.quiz.length - 1;
    const best = store.rushBest || 0; if (right > best){ store.rushBest = right; save(); }
    showResults();
  }
}
function startQuestion(){
  S.view = 'table';
  render();
  startTimer();
}
function startTimer(){
  stopTimer();
  if (!store.settings.timer || cur().answer || S.pack === 'rush') return;
  S.left = store.settings.secs;
  renderTimer();
  S.timer = setInterval(() => {
    S.left--; renderTimer();
    if (S.left <= 0) answer('timeout');
  }, 1000);
}
function stopTimer(){ if (S.timer){ clearInterval(S.timer); S.timer = null; } }

function grade(f, key){
  if (key === 'timeout') return {score:0, verdict:'timeout'};
  const m = Math.max(...Object.values(f)); const v = f[key] || 0; const r = v / m;
  if (store.settings && store.settings.strict){   // pro: a minority line is not "good"
    if (r >= 0.9) return {score:100, verdict:'best'};
    if (r >= 0.7) return {score:Math.round(50 + 50 * r), verdict:'good'};
    if (r >= 0.3) return {score:Math.round(20 + 40 * r), verdict:'inaccuracy'};
    return {score:0, verdict:'mistake'};
  }
  if (r >= 0.9) return {score:100, verdict:'best'};
  if (r >= 0.45) return {score:Math.round(60 + 40*r), verdict:'good'};
  if (v >= 0.05) return {score:Math.round(25 + 40*r), verdict:'inaccuracy'};
  return {score:0, verdict:'mistake'};
}
function answer(key){
  const s = cur(); if (s.answer) return;
  stopTimer();
  const b = built(s.params);
  const g = b.gradeHand ? b.gradeHand(s.params, key) : grade(spotF(b, s.params), key);
  Object.assign(s, {answer:key}, g);
  store.solved++; store.scoreSum += g.score;
  const lm = recordResult(s.params, b, g, S.pack);
  if (lm === 'fixed') setTimeout(() => toast('Leak fixed ✓ Out of your review queue.'), 200);
  const tk = todayKey(); if (!store.days.includes(tk)) store.days.push(tk);
  store.days = store.days.slice(-400);
  save();
  if (S.quiz.every(q => q.answer)) S.done = true;
  const miss = g.verdict === 'mistake' || g.verdict === 'timeout';
  if (S.pack === 'streak'){
    if (miss){ S.done = true; const run = S.quiz.length - 1; if (run > (store.streakBest || 0)){ store.streakBest = run; setTimeout(() => toast(`New best streak: ${run} ✓`), 250); } save(); }
    else { S.quiz.push(freshSpot()); S.done = false; }
  } else if (S.pack === 'rush'){
    if (miss) S.rushEnd -= 10000;
    if (rushLeft() > 0){ S.quiz.push(freshSpot()); S.done = false; setTimeout(() => { if (S.pack === 'rush' && cur() === s) next(); }, 700); }
  } else if (String(S.pack).startsWith('mist:') && S.done){
    store.drillPos = store.drillPos || {}; const next = S.mistPos + S.quiz.length;
    store.drillPos[S.pack.slice(5)] = next >= S.mistTotal ? 0 : next; save();
  } else if (S.pack === 'daily' && S.done){
    store.dailyDrill = store.dailyDrill || {};
    if (store.dailyDrill[todayKey()] == null){ store.dailyDrill[todayKey()] = sessionStats().avg; const ks = Object.keys(store.dailyDrill).sort(); while (ks.length > 120) delete store.dailyDrill[ks.shift()]; save(); }
  }
  render();
  const nb = $('nextBtn'); if (nb) nb.focus({preventScroll:true});
}
function next(){
  if (!cur().answer) return;
  if (S.done){ showResults(); return; }
  const after = S.quiz.findIndex((q, i) => i > S.idx && !q.answer);
  S.idx = after >= 0 ? after : S.quiz.findIndex(q => !q.answer);
  startQuestion();
}
function showResults(){ stopTimer(); S.view = 'results'; render(); }
function review(i){ stopTimer(); S.idx = i; S.view = 'table'; render(); if (!S.quiz[i].answer) startTimer(); }
function toggleRange(){
  if (S.view === 'results' || !cur().answer) return;
  S.view = S.view === 'range' ? 'table' : 'range'; render();
}
function toggleSave(){
  const p = cur().params; const k = spotKey(p);
  const i = store.saved.findIndex(x => spotKey(x) === k);
  if (i >= 0){ store.saved.splice(i, 1); toast('Removed from saved spots'); }
  else { store.saved.push({...p}); toast('Saved spot'); }
  save(); render();
}

/* ---------- rendering ---------- */
function actLabel(b, k){ const a = b.actions.find(x => x.k === k); return (a && a.label) || ACT[k].label; }
function cardHTML(rank, suit){
  return `<div class="card su-${suit}" aria-label="${rank}${SUIT[suit]}"><span class="r">${rank}</span><span class="u">${SUIT[suit]}</span><span class="u2">${SUIT[suit]}</span></div>`;
}
function miniCards(p){
  const bg = {s:'#555B66', h:'#C93838', d:'#1E6FD0', c:'#2E9A4E'};
  return [0,1].map(i => `<span class="mc" style="background:${bg[p.suits[i]]}">${p.hand[i]}${SUIT[p.suits[i]]}</span>`).join('');
}
// seat layout slots, clockwise from hero at bottom: [x,y] wide, [x,y] narrow
const SLOTS = [
  [[50,88],[50,88]], [[27,80],[22,76]], [[11,50],[14,50]], [[27,17],[22,21]],
  [[50,14],[50,13]],  [[73,17],[78,21]], [[89,50],[86,50]], [[73,80],[78,76]]
];
const lerp = (a, b, t) => a + (b - a) * t;
function renderTable(){
  const s = cur(); const b = built(s.params); const t = b.table;
  const heroPos = POS.find(p => t.seats[p].status === 'hero');
  const hi = POS.indexOf(heroPos);
  const center = [[50,50],[50,50]];
  let html = `<div class="felt">${t.board ? '' : '<div class="felt-logo">♠ MTT TRAINER</div>'}</div>`;
  if (t.board){
    html += `<div class="pot" style="top:36%">Pot ${fmt(t.potLabel)}bb</div>`;
    html += `<div class="board" aria-label="Board ${t.board.map(cardStr).join(' ')}">${t.board.map(c => cardHTML(RK[c >> 2], SU[c & 3])).join('')}</div>`;
  } else html += `<div class="pot">Pot ${fmt(potOf(t))}bb</div>`;
  POS.forEach((_, k) => {
    const pos = POS[(hi + k) % 8]; const seat = t.seats[pos];
    const [w, n] = SLOTS[k];
    const behind = seat.behind ?? (seat.stack - seat.bet - (pos === 'BB' ? t.ante : 0));
    const isHero = k === 0;
    let top = '';
    if (isHero){
      top = `<div class="hero-cards">${cardHTML(s.params.hand[0], s.params.suits[0])}${cardHTML(s.params.hand[1], s.params.suits[1])}</div>`;
    } else if (seat.status !== 'fold'){
      top = `<div class="backs"><div class="back"></div><div class="back"></div></div>`;
    }
    const tagCol = {'all-in':ACT.jam.color, call:ACT.call.color, limp:ACT.check.color, check:ACT.check.color, '3-bet':ACT['3b'].color}[seat.tag] || ACT.raise.color;
    const tag = seat.tag ? `<div class="tag" style="background:${tagCol}">${seat.tag}</div>` : '';
    const pb = t.prof && t.prof.seats.includes(pos) && !isHero ? `<div class="pbadge">${PROFILES[t.prof.type].icon} ${PROFILES[t.prof.type].label}</div>` : '';
    html += `<div class="seat ${seat.status}${isHero ? ' hero' : ''}" style="--x:${w[0]}%;--y:${w[1]}%;--mx:${n[0]}%;--my:${n[1]}%">
      ${top}<div class="plate"><div class="p">${isHero ? 'Hero · ' + pos : pos}</div><div class="st">${fmt(Math.max(0, behind))}</div></div>${tag}${pb}</div>`;
    if (seat.bet > 0){
      const bw = isHero ? [50, 63] : [lerp(w[0], 50, 0.4), lerp(w[1], 50, 0.4)];
      const bn = isHero ? [50, 67] : [lerp(n[0], 50, 0.52), lerp(n[1], 50, 0.5)];
      const col = pos === 'SB' && seat.bet === 0.5 ? '#6FA8DC' : pos === 'BB' && seat.bet === 1 ? '#E0E0E0' : '#D8A93B';
      html += `<div class="chip" style="--x:${bw[0]}%;--y:${bw[1]}%;--mx:${bn[0]}%;--my:${bn[1]}%;--c:${col}"><i></i>${fmt(seat.bet)}</div>`;
    }
    if (pos === 'BU'){
      const dw = k === 0 ? [60, 80] : [lerp(w[0], 50, 0.3), lerp(w[1], 50, 0.3) - 5];
      const dn = k === 0 ? [67, 80] : [lerp(n[0], 50, 0.34), lerp(n[1], 50, 0.34) - 5];
      html += `<div class="dealer" style="--x:${dw[0]}%;--y:${dw[1]}%;--mx:${dn[0]}%;--my:${dn[1]}%">D</div>`;
    }
  });
  if (s.params.chip) html += `<div class="ctxchip">${esc(s.params.chip)}</div>`;
  else if (s.params.ctx) html += `<div class="ctxchip">${esc(ctxText(s.params.ctx, s.params))}</div>`;
  const saved = store.saved.some(x => spotKey(x) === spotKey(s.params));
  html += `<div class="timer" id="timer" ${store.settings.timer && !s.answer ? '' : 'hidden'}><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="3.5"/><circle class="fg" cx="20" cy="20" r="17" fill="none" stroke="var(--best)" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="106.8" stroke-dashoffset="0"/></svg><span></span></div>`;
  html += `<div class="tbl-tools">
    <button id="saveBtn" aria-pressed="${saved}" aria-label="${saved ? 'Unsave spot' : 'Save spot'}" title="Save spot (B)"><svg width="22" height="22" viewBox="0 0 24 24" fill="${saved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M6 3h12v18l-6-4-6 4z"/></svg></button>
    <button id="kbdBtn" aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/></svg></button>
  </div>`;
  $('table').innerHTML = html;
  $('table').setAttribute('aria-label', `${b.situation} You hold ${s.params.hand[0]}${SUIT[s.params.suits[0]]} ${s.params.hand[1]}${SUIT[s.params.suits[1]]}.`);
  $('saveBtn').onclick = toggleSave;
  $('kbdBtn').onclick = () => openPop('kbdPop');
  renderTimer();
}
function renderTimer(){
  const el = $('timer'); if (!el) return;
  const tot = store.settings.secs, left = Math.max(0, S.left);
  el.querySelector('span').textContent = left;
  el.querySelector('.fg').setAttribute('stroke-dashoffset', (106.8 * (1 - left / tot)).toFixed(1));
  el.classList.toggle('low', left <= 5);
}
function renderActions(){
  const s = cur(); const b = built(s.params); const f = spotF(b, s.params);
  const bar = $('actionbar');
  if (S.view !== 'table'){ bar.style.display = 'none'; return; }
  bar.style.display = '';
  bar.classList.toggle('four', b.actions.length === 4);
  bar.innerHTML = b.actions.map((a, i) => {
    const A = ACT[a.k];
    if (!s.answer){
      return `<button class="act" style="--ac:${A.color}" data-k="${a.k}"><span class="l">${a.label || A.label}</span>${a.size ? `<span class="m">${a.size}</span>` : ''}<span class="k">${i+1}</span></button>`;
    }
    const pct = Math.round((f[a.k] || 0) * 100);
    const picked = s.answer === a.k;
    return `<button class="act rev${pct === 0 && !picked ? ' dim' : ''}${picked ? ' picked' : ''}" style="--ac:${A.color};--vc:${VERDICT[s.verdict].color}" aria-disabled="true" tabindex="-1"><span class="l" style="font-size:16px">${a.label || A.label}</span><span class="m">${pct}%</span>${picked ? '<span class="k" style="opacity:.9">Your pick</span>' : ''}</button>`;
  }).join('');
  bar.querySelectorAll('button[data-k]').forEach(btn => btn.onclick = () => answer(btn.dataset.k));
}
function renderResultBar(){
  const s = cur(); const rb = $('resultbar');
  if (!s.answer || S.view === 'results'){ rb.classList.remove('on'); return; }
  const V = VERDICT[s.verdict]; const b = built(s.params); const f = spotF(b, s.params);
  const bestK = Object.keys(f).sort((x, y) => f[y] - f[x])[0];
  const nextLabel = S.done ? 'See results' : 'Next question';
  rb.style.setProperty('--vc', V.color);
  rb.innerHTML = `<div class="rb-score">${s.score}</div>
    <div class="rb-v"><strong><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="${s.score === 100 ? 'M5 12l5 5 9-10' : s.score > 0 ? 'M12 7v6M12 17h.01' : 'M6 6l12 12M18 6 6 18'}"/></svg>${V.label}</strong>
    <small>${s.evLoss != null ? (s.evLoss > 0 ? `EV lost: ${s.evLoss}bb (${s.evPct}% of pot)` : 'No EV lost') : V.sub}. Top play: ${actLabel(b, bestK)} ${Math.round(f[bestK]*100)}%${s.exploit ? `<br><b>Exploit:</b> ${esc(s.exploit)}` : ''}</small></div>
    <div class="rb-sp"><button class="btn ghost" id="rangeBtn">${S.view === 'range' ? 'Table' : 'Range'}</button>
    <button class="btn primary" id="nextBtn">${nextLabel}</button></div>`;
  rb.classList.add('on');
  $('rangeBtn').onclick = toggleRange;
  $('nextBtn').onclick = next;
}
function cellBg(f){
  if (!f) return '';
  let x = 0; const stops = [];
  for (const k of ACT_ORDER){
    const v = f[k]; if (!v) continue;
    const y = x + v * 100;
    stops.push(`${ACT[k].color} ${x.toFixed(1)}% ${y.toFixed(1)}%`); x = y;
  }
  return stops.length === 1 ? stops[0].split(' ')[0] : `linear-gradient(90deg,${stops.join(',')})`;
}
function handAt(i, j){
  if (i === j) return RANKS[i] + RANKS[i];
  return i < j ? RANKS[i] + RANKS[j] + 's' : RANKS[j] + RANKS[i] + 'o';
}
function renderRange(){
  const s = cur(); const b = built(s.params); const keys = b.actions.map(a => a.k);
  let cells = '';
  for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++){
    const h = handAt(i, j); const e = b.strat[h];
    const off = !e.f;
    cells += `<button class="cell${off ? ' off' : ''}${h === s.params.hand ? ' me' : ''}" data-h="${h}" style="${off ? '' : 'background:' + cellBg(e.f)}" aria-label="${h}${off ? ', not in range' : ''}">${h}</button>`;
  }
  const sum = {}; keys.forEach(k => sum[k] = 0);
  for (const h in b.strat){ const e = b.strat[h]; if (!e.f) continue; for (const k of keys) sum[k] += combos(h) * e.w * e.f[k]; }
  const sumHTML = [...keys].sort((x, y) => ACT_ORDER.indexOf(y) - ACT_ORDER.indexOf(x))
    .map(k => `<div class="sum" style="--ac:${ACT[k].color}"><b>${esc(actLabel(b, k))}</b><span>${Math.round(sum[k] / (b.sumDen || 1326) * 100)}%</span></div>`).join('');
  $('range').innerHTML = `
    <div class="range-head"><h3>Hero ${esc(b.title)}</h3>
      <button class="icon-btn" id="backTable" aria-label="Back to table" title="Back to table (R)"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 4v16M7 4 3 8M7 4l4 4M17 20V4M17 20l-4-4M17 20l4-4"/></svg></button></div>
    <div class="range-grid">
      <div class="mx-wrap"><div class="mx" id="mx">${cells}</div></div>
      <div class="side">
        <p class="kicker" style="margin-bottom:8px">${b.post ? 'Range summary · share of your range' : 'Range summary · share of all hands'}</p>
        <div class="summary">${sumHTML}</div>
        <hr>
        <h4 id="hbTitle"></h4>
        <div class="handbox" id="handbox"></div>
        <div class="freqs" id="freqs"></div>
        <p class="legend-note">${b.post ? 'Grey hands are not in your range on this line (folded earlier or blocked by the board). Colours average every suit combo of a hand; your exact cards decide your grade. ' : b.restricted ? 'Grey hands are not in your opening range. ' : ''}Hover or tap any hand to inspect it. ${b.post ? 'Postflop frequencies come from an equity model with micro-stakes adjustments' : b.chart && b.chart.kind === 'course' ? 'Preflop frequencies come from your course charts' : b.chart ? 'Preflop frequencies come from the micro-stakes chart book' : 'This spot is outside the chart book, so frequencies come from an equity-based model'}, not a solver export.</p>
        ${b.chart && (b.chart.kind === 'course' || b.chart.kind === 'vs') && typeof COURSE !== 'undefined' && COURSE[b.chart.d] && COURSE[b.chart.d][`${b.chart.hero}>${b.chart.vill}`] ? '<button class="btn ghost" id="toChart" style="margin-top:12px">Open the course chart</button>' : ''}
      </div>
    </div>`;
  const showHand = (h) => {
    const mine = h === s.params.hand; const e = mine && b.comboF ? {f:spotF(b, s.params)} : b.strat[h];
    $('hbTitle').textContent = `${b.post ? b.kind : b.short.split(' · ')[0] + ' · ' + b.kind}${mine ? (b.post ? ' · your exact cards' : ' · your hand') : ''}`;
    $('handbox').innerHTML = mine
      ? cardHTML(s.params.hand[0], s.params.suits[0]) + cardHTML(s.params.hand[1], s.params.suits[1])
      : `<span class="handname">${h}</span><span style="color:var(--muted)">${combos(h)} combos</span>`;
    $('freqs').innerHTML = !e.f ? `<p class="empty">Not in range — this hand folded earlier.</p>` : keys.map(k => {
      const v = Math.round(e.f[k] * 100);
      return `<div class="fq${v === 0 ? ' zero' : ''}${mine && s.answer === k ? ' picked' : ''}" style="--ac:${ACT[k].color}"><b>${esc(actLabel(b, k))}</b><span>${v}%</span></div>`;
    }).join('');
  };
  showHand(s.params.hand);
  const mx = $('mx');
  mx.addEventListener('mouseover', ev => { const c = ev.target.closest('.cell'); if (c) showHand(c.dataset.h); });
  mx.addEventListener('mouseleave', () => showHand(s.params.hand));
  mx.addEventListener('click', ev => { const c = ev.target.closest('.cell'); if (c) showHand(c.dataset.h); });
  mx.addEventListener('focusin', ev => { const c = ev.target.closest('.cell'); if (c) showHand(c.dataset.h); });
  $('backTable').onclick = toggleRange;
  const tc = $('toChart'); if (tc) tc.onclick = () => openChart(b.chart);
}
function sessionStats(){
  const done = S.quiz.filter(q => q.answer);
  const c = {best:0, good:0, inaccuracy:0, mistake:0};
  done.forEach(q => c[q.verdict === 'timeout' ? 'mistake' : q.verdict]++);
  const avg = done.length ? Math.round(done.reduce((a, q) => a + q.score, 0) / done.length) : 0;
  return {done, c, avg};
}
function ringColor(avg, n){ return !n ? 'var(--panel-2)' : avg >= 85 ? 'var(--best)' : avg >= 65 ? 'var(--good)' : avg >= 40 ? 'var(--inacc)' : 'var(--mistake)'; }
function renderResults(){
  if (S.pack === 'sim'){ renderSimReport(); return; }
  const {done, c, avg} = sessionStats();
  const pack = getPack(S.pack);
  const rows = S.quiz.map((q, i) => {
    const b = built(q.params); const f = spotF(b, q.params);
    const bestK = Object.keys(f).sort((x, y) => f[y] - f[x])[0];
    const V = VERDICT[q.verdict];
    return `<tr class="clk" tabindex="0" data-i="${i}"><td>${i+1}</td><td>${esc(b.short)}</td><td>${miniCards(q.params)}</td>
      <td>${q.answer === 'timeout' ? 'No answer' : actLabel(b, q.answer)}</td><td>${actLabel(b, bestK)} ${Math.round(f[bestK]*100)}%</td>
      <td><span class="pill" style="--vc:${V.color}">${V.label}</span></td><td><b>${q.score}</b></td></tr>`;
  }).join('');
  let msg = avg >= 90 ? 'Sharp session. Try a harder pack next.' : avg >= 70 ? 'Solid. Review the orange and red spots below.' : 'Worth a second pass — open each miss and study the range.';
  if (S.pack === 'streak'){ const run = S.quiz.filter(q => q.verdict !== 'mistake' && q.verdict !== 'timeout').length; msg = `Your run: <b>${run}</b> in a row. Best ever: ${store.streakBest || 0}.`; }
  if (S.pack === 'rush'){ const right = done.filter(q => q.verdict === 'best' || q.verdict === 'good').length; msg = `<b>${right}</b> right answers in three minutes (${done.length} answered). Best ever: ${store.rushBest || 0}.`; }
  if (S.pack === 'daily'){ const ds = (store.dailyDrill || {})[todayKey()]; msg = `Today's score: <b>${ds != null ? ds : avg}</b>. Daily streak: ${dailyStreak()} day${dailyStreak() === 1 ? '' : 's'}. A new set unlocks tomorrow.`; }
  $('results').innerHTML = `
    <div class="res-top">
      <div class="ring" style="margin:0;width:140px;height:140px">${ringSVG(avg, ringColor(avg, done.length))}<div class="in"><div class="big" style="font-size:44px">${avg}</div><div class="sm">avg score</div></div></div>
      <div><h3>${esc(pack.name)} complete</h3><p>${msg}</p>${pack.unit ? (() => { const st = unitState(pack.unit); return `<p style="margin-top:8px"><b>Unit:</b> ${st.done ? '<span style="color:var(--best)">passed ✓</span>' : `${st.n}/${pack.unit.pass.n} spots, avg ${st.avg} (need ${pack.unit.pass.avg})`}</p>`; })() : ''}
        <p style="margin-top:8px">${c.best} best, ${c.good} good, ${c.inaccuracy} inaccuracies, ${c.mistake} mistakes</p></div>
    </div>
    <div class="res-wrap"><table class="res-table"><thead><tr><th>#</th><th>Spot</th><th>Hand</th><th>You</th><th>Top play</th><th>Result</th><th>Score</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="res-actions">
      <button class="btn primary" id="againBtn">${String(S.pack).startsWith('mist:') ? (S.mistPos + S.quiz.length >= S.mistTotal ? 'Start again from the first mistake' : `Next 10 (${S.mistPos + S.quiz.length + 1}–${Math.min(S.mistPos + S.quiz.length + 10, S.mistTotal)} of ${S.mistTotal})`) : S.pack === 'streak' || S.pack === 'rush' ? 'Go again' : S.pack === 'daily' ? 'Practice it again' : 'New set of 10'}</button>
      ${c.best < done.length ? '<button class="btn ghost" id="missBtn">Review first miss</button>' : ''}
    </div>`;
  $('results').querySelectorAll('tr.clk').forEach(tr => {
    tr.onclick = () => review(+tr.dataset.i);
    tr.onkeydown = e => { if (e.key === 'Enter'){ e.stopPropagation(); review(+tr.dataset.i); } };
  });
  $('againBtn').onclick = () => startPack(S.pack === 'saved' ? 'quick' : S.pack === 'leaks' && !dueLeaks().length ? 'quick' : S.pack);
  const mb = $('missBtn'); if (mb) mb.onclick = () => review(S.quiz.findIndex(q => q.verdict !== 'best'));
}
function ringSVG(val, color){
  const C = 2 * Math.PI * 44;
  return `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="none" stroke="var(--panel-2)" stroke-width="7"/><circle cx="50" cy="50" r="44" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - val / 100)).toFixed(1)}" style="transition:stroke-dashoffset .4s"/></svg>`;
}
function renderLeft(){
  const s = cur(); const b = built(s.params);
  const endless = S.pack === 'streak' || S.pack === 'rush';
  $('qCount').textContent = S.pack === 'streak' ? `Run: ${S.quiz.filter(q => q.answer && q.verdict !== 'mistake' && q.verdict !== 'timeout').length} · best ${store.streakBest || 0}` : `${S.quiz.filter(q => q.answer).length} / ${S.quiz.length}`;
  if (S.pack === 'rush' && S.rushTick) rushTick();
  const segQ = endless ? S.quiz.slice(-30) : S.quiz, off = S.quiz.length - segQ.length;
  $('segs').style.gridTemplateColumns = `repeat(${segQ.length},1fr)`;
  $('segs').innerHTML = segQ.map((q, i) => `<i class="${q.answer ? 'done' : i + off === S.idx ? 'cur' : ''}"></i>`).join('');
  $('hist').innerHTML = S.quiz.map((q, i) => {
    if (!q.answer && i !== S.idx) return '';
    const bb = built(q.params); const V = q.answer ? VERDICT[q.verdict] : null;
    return `<li><button data-i="${i}" class="${i === S.idx ? 'active' : ''}" ${q.answer ? '' : 'disabled'} aria-label="Question ${i+1}, ${esc(bb.short)}">
      <span class="dot" style="${V ? `background:${V.color};border-color:${V.color}` : 'border-color:var(--brand)'}"></span>
      <span class="lbl" style="${q.answer ? '' : 'color:var(--brand)'}">${esc(bb.short)}</span>
      <span class="sc" style="color:${V ? V.color : 'var(--muted)'}">${q.answer ? q.score : ''}</span>
      <span class="mini">${miniCards(q.params)}</span></button></li>`;
  }).join('');
  $('hist').querySelectorAll('button[data-i]').forEach(bt => bt.onclick = () => review(+bt.dataset.i));
  $('note').innerHTML = S.view === 'results'
    ? `<p class="kicker">Spot notes</p><h3>Pick a spot to review</h3><p>Open any row in the results to see the table, your answer and the full range again.</p>`
    : `<p class="kicker">Spot notes</p><h3>${esc(TEMPLATES[s.params.tid].name)}</h3><p>${esc(b.situation)}</p>` +
      (s.answer && s.params.real ? `<p class="solver real-hand">In your real hand${s.params.real.tname ? ` (${esc(s.params.real.tname)})` : ''} you played <b>${esc(s.params.real.played)}</b>${s.params.real.best ? `; the recommended play was <b>${esc(s.params.real.best)}</b>` : ''}.</p>` : '') +
      (s.answer ? `<p class="solver">${esc(b.lesson)}</p>` + (b.handNote ? `<p class="solver">${esc(b.handNote(s.params))}</p>` : '') + (typeof spotTipsHtml === 'function' ? spotTipsHtml(s.params) : '') : '');
}
function renderRight(){
  const {done, c, avg} = sessionStats();
  $('ring').innerHTML = ringSVG(done.length ? avg : 0, ringColor(avg, done.length)) +
    `<div class="in"><div class="big">${avg}</div><div class="sm">${done.length} solved</div></div>`;
  const n = Math.max(1, done.length);
  $('bars').innerHTML = [['best','Best'],['good','Good'],['inaccuracy','Inaccuracy'],['mistake','Mistake']].map(([k, l]) =>
    `<span>${l}</span><div class="track"><div class="fill" style="width:${c[k]/n*100}%;background:${VERDICT[k].color}"></div></div><span class="n">${c[k]}</span>`).join('');
  $('lifetime').innerHTML = `<div>All-time solved<b>${store.solved}</b></div><div style="text-align:right">All-time avg<b>${store.solved ? Math.round(store.scoreSum / store.solved) : '–'}</b></div>`;
  $('streak').textContent = `🔥 ${streakDays()}`;
  $('streak').setAttribute('aria-label', `${streakDays()} day streak`);
  const q = S.search.trim().toLowerCase();
  const cp = getPack(S.pack);
  const list = [...(cp.hidden && !PACKS.includes(cp) ? [cp] : []), ...PACKS].filter(p => (p.id !== 'sim' || typeof can !== 'function' || can('sim')) && (!p.rye || typeof can !== 'function' || can('rye')) && (!p.hidden || p.id === S.pack) && (!q || (p.name + ' ' + p.desc).toLowerCase().includes(q)));
  $('packs').innerHTML = list.length ? list.map(p => {
    const meta = p.id === 'solver' && p.id !== S.pack ? 'Solved spots, EV grading' : p.id === 'sim' && p.id !== S.pack ? 'Set up a round' : p.id === S.pack ? (p.id === 'drill' ? 'Playing now: ' + p.desc.split('.')[0] : 'Playing now') : p.id === 'saved' ? `${store.saved.length} saved` : p.id === 'leaks' ? `${dueLeaks().length} due · ${(store.leaks || []).length} in queue` : p.id === 'daily' ? ((store.dailyDrill || {})[todayKey()] != null ? `Done today: ${store.dailyDrill[todayKey()]} · 🔥 ${dailyStreak()}` : `20 spots · 🔥 ${dailyStreak()} day streak`) : p.id === 'streak' ? `Best run: ${store.streakBest || 0}` : p.id === 'rush' ? `Best: ${store.rushBest || 0} right` : p.id === 'ryefree' ? '224 RYE charts' : 'New random 10';
    return `<li><button data-p="${p.id}" aria-current="${p.id === S.pack}"><span class="pk-ic" style="background:${p.color}">${p.icon}</span><span><span class="pk-t">${esc(p.name)}</span><br><span class="pk-m">${meta}</span></span></button></li>`;
  }).join('') : `<li class="empty">No packs match “${esc(S.search)}”.</li>`;
  $('packs').querySelectorAll('button[data-p]').forEach(bt => bt.onclick = () => { startPack(bt.dataset.p); window.scrollTo({top:0, behavior:'smooth'}); });
  $('savedCount').textContent = store.saved.length;
}
function render(){
  $('viewTable').classList.toggle('on', S.view === 'table');
  $('viewRange').classList.toggle('on', S.view === 'range');
  $('viewResults').classList.toggle('on', S.view === 'results');
  if (S.view === 'table') renderTable();
  if (S.view === 'range') renderRange();
  if (S.view === 'results') renderResults();
  renderActions(); renderResultBar(); renderLeft(); renderRight();
}

