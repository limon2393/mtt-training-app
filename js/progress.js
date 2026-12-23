/* ================= PROGRESS: skills, leak queue, daily goal =================
   Every graded spot updates a skill score for its category (a moving average of
   your scores). Mistakes go into a spaced-repetition queue: they come back the
   next day, then after 3, 7 and 21 days, until you get them right four times. */
const CATS = {
  rfi_short:{label:'Push/fold opens', sub:'12bb or less', tids:['pf_rfi']},
  rfi_mid:{label:'Opens 13–30bb', sub:'raise, jam or fold', tids:['rfi_mid']},
  rfi_deep:{label:'Deep opens', sub:'30bb+', tids:['rfi_deep','u_sb']},
  bb_def:{label:'Big blind defence', sub:'vs opens', tids:['bb_def','g_bb']},
  sb_def:{label:'Small blind vs opens', sub:'3-bet or fold', tids:['g_sb']},
  ip_def:{label:'In position vs opens', sub:'flat, 3-bet, jam', tids:['g_cold','vs_open_jam']},
  vs_3b:{label:'Facing 3-bets', sub:'after you open', tids:['vs_3bet','g_3b']},
  call_jam:{label:'Calling all-ins', sub:'jams and re-jams', tids:['call_jam','g_jam','g_ojam']},
  vs_limp:{label:'Vs limpers', sub:'iso, over-limp, check', tids:['g_limp']},
  post_cbet:{label:'C-bets', sub:'flop', tids:['p_cbet']},
  post_vcbet:{label:'Facing c-bets', sub:'flop, incl. check-raises', tids:['p_vcbet','p_xr']},
  post_barrel:{label:'Turn barrels', sub:'turn', tids:['p_barrel']},
  post_rcall:{label:'River calls', sub:'bluff-catching', tids:['p_rcall']},
  exploit:{label:'Player-type exploits', sub:'fish, nits, maniacs', tids:['x_pre','x_post']},
  icm:{label:'ICM spots', sub:'bubble and final table', tids:['i_call','i_push','i_bub','i_rest']},
  pko:{label:'Bounty spots', sub:'PKO', tids:['k_call','k_push']}
};
function catOf(params, b){
  if (b.post) return 'post_' + params.dec;
  const k = b.kind;
  if (k === 'RFI') return params.stack <= 12 ? 'rfi_short' : params.stack <= 30 ? 'rfi_mid' : 'rfi_deep';
  if (k === 'vs open') return params.hero === 'BB' ? 'bb_def' : params.hero === 'SB' ? 'sb_def' : 'ip_def';
  if (k === 'vs 3-bet') return 'vs_3b';
  if (k === 'vs jam' || k === 'vs re-jam') return 'call_jam';
  if (k === 'vs limp') return 'vs_limp';
  return null;
}
function tagsOf(params){
  const t = [];
  if (params.prof) t.push('exploit');
  if (params.ctx && params.ctx.icm) t.push('icm');
  if (params.ctx && params.ctx.pko) t.push('pko');
  return t;
}
const LEVEL_OF = (ema, n) => n < 8 ? {label:'New', col:'var(--muted)'} : ema >= 88 ? {label:'Mastered', col:'var(--best)'} : ema >= 75 ? {label:'Solid', col:'var(--good)'} : ema >= 55 ? {label:'Improving', col:'var(--inacc)'} : {label:'Leak', col:'var(--mistake)'};
const DAY = 86400000;
const SRS_GAPS = [DAY, 3 * DAY, 7 * DAY, 21 * DAY];
function progressStore(){
  store.skills = store.skills || {};
  store.leaks = store.leaks || [];
  store.units = store.units || {};
  store.daily = store.daily && store.daily.date === todayKey() ? store.daily : {date:todayKey(), n:0};
  store.goal = store.goal || 30;
}
function bumpSkill(cat, score){
  const s = store.skills[cat] || (store.skills[cat] = {n:0, ema:0, last:0});
  s.ema = s.n ? s.ema * 0.82 + score * 0.18 : score;
  s.n++; s.last = Date.now();
}
const leakKey = p => handKey(p);
function addLeak(params, cat){
  const k = leakKey(params);
  const ex = store.leaks.find(l => l.k === k);
  if (ex){ ex.box = 0; ex.due = Date.now() + DAY / 6; ex.miss = (ex.miss || 1) + 1; return; }
  store.leaks.push({k, p:{...params}, cat, box:0, due:Date.now() + DAY / 6, miss:1, added:Date.now()});
  if (store.leaks.length > 400) store.leaks.splice(0, store.leaks.length - 400);
}
function reviewLeak(params, ok){
  const k = leakKey(params); const i = store.leaks.findIndex(l => l.k === k); if (i < 0) return null;
  const l = store.leaks[i];
  if (ok){ l.box++; if (l.box > SRS_GAPS.length){ store.leaks.splice(i, 1); return 'fixed'; } l.due = Date.now() + SRS_GAPS[l.box - 1]; return 'up'; }
  l.box = 0; l.due = Date.now() + DAY / 6; l.miss++; return 'reset';
}
const dueLeaks = () => (store.leaks || []).filter(l => l.due <= Date.now()).sort((a, b) => a.due - b.due);
// called by the trainer after every answer
function recordResult(params, b, g, packId){
  progressStore();
  const ok = g.verdict === 'best' || g.verdict === 'good';
  const cat = catOf(params, b);
  if (cat) bumpSkill(cat, g.score);
  for (const t of tagsOf(params)) bumpSkill(t, g.score);
  store.daily.n++;
  const hk = todayKey(); store.hist = store.hist || {}; const he = store.hist[hk] || (store.hist[hk] = {n:0, s:0}); he.n++; he.s += g.score;
  const hkeys = Object.keys(store.hist).sort(); if (hkeys.length > 120) hkeys.slice(0, hkeys.length - 120).forEach(k => delete store.hist[k]);
  let leakMsg = null;
  if (packId === 'leaks' || String(packId).startsWith('leaks:') || packId === 'warmup' || packId === 'session') leakMsg = reviewLeak(params, ok);
  else if (!ok && params.tid !== 'drill' && params.tid !== 'p_solv' && params.tid !== 'ryefree') addLeak(params, cat || tagsOf(params)[0] || null);
  if (packId && packId.startsWith('unit:')) unitResult(packId.slice(5), g.score);
  save();
  if (typeof updateNavBadge === 'function') updateNavBadge();
  return leakMsg;
}
function skillRows(){
  progressStore();
  return Object.entries(CATS).map(([id, c]) => {
    const s = store.skills[id] || {n:0, ema:0};
    return {id, ...c, n:s.n, ema:Math.round(s.ema), lvl:LEVEL_OF(s.ema, s.n)};
  });
}
function weakest(n = 3){
  return skillRows().filter(r => r.n >= 8).sort((a, b) => a.ema - b.ema).slice(0, n);
}
