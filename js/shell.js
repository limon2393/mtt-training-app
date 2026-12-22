/* ================= APP SHELL: side menu + settings page ================= */
const NAV_TITLES = {home:'Home', learn:'Learn', trainer:'Trainer', charts:'Charts', guide:'Spot review', rye:'RYE Course', review:'My hands', settings:'Settings'};
const NAV_MODES = Object.keys(NAV_TITLES);
const isMobileNav = () => matchMedia('(max-width:1023px)').matches;
function applySide(){ document.documentElement.dataset.side = store.settings.side === 'rail' ? 'rail' : 'full'; }
function openDrawer(on){
  document.documentElement.dataset.drawer = on ? 'open' : '';
  $('menuBtn').setAttribute('aria-expanded', String(!!on));
  if (on){ const f = $('side').querySelector('[aria-current="page"]') || $('side').querySelector('.nav-i'); if (f) f.focus(); }
}
function updateNavBadge(){
  const b = $('navLeaks'); if (!b) return;
  const n = typeof dueLeaks === 'function' ? dueLeaks().length : 0;
  b.hidden = !n; b.textContent = n > 99 ? '99+' : String(n);
  b.setAttribute('aria-label', `${n} leaks due`);
}
function navUpdate(m){
  if (typeof updateRyeNav === 'function') updateRyeNav();
  document.querySelectorAll('[data-nav]').forEach(b => { if (b.dataset.nav === m) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  $('pageTitle').textContent = NAV_TITLES[m] || '';
  document.title = `${NAV_TITLES[m] || 'Home'} · Poker MTT Trainer`;
  if (isMobileNav()) openDrawer(false);
  updateNavBadge();
}

/* ---- deck colours ---- */
function applyDeck(){
  const two = store.settings.deck === '2';
  document.documentElement.dataset.deck = two ? '2' : '4';
  SUIT_BG.d = two ? '#C93838' : '#1E6FD0';
  SUIT_BG.c = two ? '#555B66' : '#2E9A4E';
}

/* ---- confirm dialog ---- */
function askConfirm(title, text, okLabel, fn){
  $('cfTitle').textContent = title; $('cfText').textContent = text; $('cfOk').textContent = okLabel;
  $('cfOk').onclick = () => { closePops(); fn(); };
  openPop('confirmPop');
}

/* ---- settings page ---- */
function refreshAll(){
  try { renderRight(); } catch (e) {}
  updateNavBadge();
  if (store.mode === 'home') renderHome();
  if (store.mode === 'settings') renderSettings();
}
function renderSettings(){
  $('setTimer').setAttribute('aria-checked', String(!!store.settings.timer));
  $('setSecs').value = String(store.settings.secs);
  $('setTheme').value = store.settings.theme;
  $('setSrc').value = store.src || 'book';
  $('setGoal').value = String(store.goal || 30);
  $('setUnlock').setAttribute('aria-checked', String(!!store.unlockAll));
  $('setStrict').setAttribute('aria-checked', String(!!(store.settings && store.settings.strict)));
  $('setDeck').value = store.settings.deck === '2' ? '2' : '4';
  $('setStart').value = store.settings.start || 'home';
  $('setSide').value = store.settings.side === 'rail' ? 'rail' : 'full';
  $('savedCount').textContent = store.saved.length;
  $('leakCount').textContent = (store.leaks || []).length;
  const acct = $('stAcct');
  const on = typeof AUTH !== 'undefined' && AUTH.sb;
  if (on && AUTH.user){
    acct.innerHTML = `<h2>Account</h2><div class="setting"><div class="st-l ac-head">${$('acctBtn').innerHTML.replace('<span>', '<span class="ac-av">').replace('<img ', '<img class="ac-av" ')}<div><b>${esc(userName())}</b><small>${esc(AUTH.user.email || '')}</small></div></div><button class="btn ghost" id="stOut">Log out</button></div>
      <p class="hint" style="margin:10px 0 0">Signed in with Google. Your progress is saved to your account and follows you to any device.</p>`;
    $('stOut').onclick = logOut;
  } else acct.innerHTML = `<h2>Account</h2><p class="hint">${on ? 'Not signed in.' : 'Accounts are not switched on yet. Progress is saved in this browser only.'}</p>`;
}
function progressFile(){
  const keys = typeof SYNC_KEYS !== 'undefined' ? SYNC_KEYS : Object.keys(store);
  const data = {}; for (const k of keys) if (store[k] !== undefined) data[k] = store[k];
  return {app:'mtt-trainer', version:3, exported:new Date().toISOString(), data};
}
function downloadProgress(){
  const blob = new Blob([JSON.stringify(progressFile(), null, 1)], {type:'application/json'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `mtt-trainer-progress-${todayKey()}.json`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('Backup downloaded');
}
async function restoreProgress(file){
  let j; try { j = JSON.parse(await file.text()); } catch (e){ toast('That file is not a progress backup'); return; }
  if (!j || j.app !== 'mtt-trainer' || !j.data){ toast('That file is not a progress backup'); return; }
  askConfirm('Restore this backup?', `From ${new Date(j.exported).toLocaleString('en-GB')}. It replaces your current progress.`, 'Restore', () => {
    Object.assign(store, j.data); save(); applyTheme(); applyDeck(); refreshAll(); toast('Progress restored');
  });
}
function initSettings(){
  $('setGoal').onchange = e => { store.goal = +e.target.value; save(); };
  $('setUnlock').onclick = () => { store.unlockAll = !store.unlockAll; save(); renderSettings(); };
  $('setStrict').onclick = () => { store.settings.strict = !store.settings.strict; save(); renderSettings(); };
  $('setKeys').onclick = () => openPop('kbdPop');
  $('setDeck').onchange = e => { store.settings.deck = e.target.value; save(); applyDeck(); };
  $('setStart').onchange = e => { store.settings.start = e.target.value; save(); };
  $('setSide').onchange = e => { store.settings.side = e.target.value; save(); applySide(); };
  $('clearLeaks').onclick = () => askConfirm('Clear your leak queue?', `${(store.leaks || []).length} missed spots will be removed from review.`, 'Clear', () => { store.leaks = []; save(); refreshAll(); toast('Leak queue cleared'); });
  $('expBtn').onclick = downloadProgress;
  $('impBtn').onclick = () => $('impFile').click();
  $('impFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) restoreProgress(f); };
  $('resetAll').onclick = () => askConfirm('Start over?', 'This clears your stats, skill ratings, leak queue, saved spots and Learn progress. Download a backup first if you might want it back.', 'Reset everything', () => {
    Object.assign(store, PROGRESS_DEFAULTS(), {hist:{}, saved:[]}); save(); refreshAll(); toast('Everything reset');
  });
  // the original handlers (settings.js) still own timer, seconds, theme, chart source, saved and stats; keep this page in sync with them
  ['setTimer','clearSaved','resetStats'].forEach(id => $(id).addEventListener('click', () => setTimeout(refreshAll, 0)));
}
function initShell(){
  applySide(); applyDeck();
  $('tabHome').onclick = () => setMode('home');
  $('tabSettings').onclick = () => setMode('settings');
  $('menuBtn').onclick = () => openDrawer(document.documentElement.dataset.drawer !== 'open');
  $('sideScrim').onclick = () => openDrawer(false);
  $('sideCollapse').onclick = () => {
    if (isMobileNav()){ openDrawer(false); return; }
    store.settings.side = store.settings.side === 'rail' ? 'full' : 'rail'; save(); applySide();
    $('setSide').value = store.settings.side;
  };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.documentElement.dataset.drawer === 'open') openDrawer(false); });
  initSettings();
}
