/* ---------- popovers, settings, keys ---------- */
let lastFocus = null;
function openPop(id){ lastFocus = document.activeElement; $(id).classList.add('on'); const f = $(id).querySelector('button,select'); if (f) f.focus(); }
function closePops(){ document.querySelectorAll('.pop.on').forEach(p => p.classList.remove('on')); if (lastFocus) lastFocus.focus(); }
document.querySelectorAll('.pop').forEach(p => p.addEventListener('click', e => { if (e.target === p || e.target.hasAttribute('data-close')) closePops(); }));
$('menuBtn').onclick = () => openPop('menuPop');
$('closeMenu').onclick = closePops;
function applyTheme(){ const t = store.settings.theme; if (t === 'system') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t); }
$('setTimer').setAttribute('aria-checked', store.settings.timer);
$('setSecs').value = String(store.settings.secs);
$('setTheme').value = store.settings.theme;
$('setTimer').onclick = () => { store.settings.timer = !store.settings.timer; $('setTimer').setAttribute('aria-checked', store.settings.timer); save(); if (S.view === 'table'){ renderTable(); startTimer(); } };
$('setSecs').onchange = e => { store.settings.secs = +e.target.value; save(); if (S.view === 'table'){ startTimer(); } };
$('setSrc').onchange = e => { setSrc(e.target.value); if (store.mode === 'charts') renderCharts(); else if (store.mode === 'guide') gCompute(); else render(); };
$('setTheme').onchange = e => { store.settings.theme = e.target.value; save(); applyTheme(); };
$('clearSaved').onclick = () => { store.saved = []; save(); renderRight(); if (S.view === 'table') renderTable(); toast('Saved spots cleared'); };
$('resetStats').onclick = () => { store.solved = 0; store.scoreSum = 0; store.days = []; save(); renderRight(); toast('All-time stats reset'); };
$('search').addEventListener('input', e => { S.search = e.target.value; renderRight(); });
let toastT;
function toast(msg){ const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1800); }

document.addEventListener('keydown', e => {
  if (e.target.matches('input,select,textarea')) return;
  if (e.key === 'Escape'){ closePops(); return; }
  if (store.mode !== 'trainer') return;
  if (document.querySelector('.pop.on')) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const s = cur();
  if (/^[1-4]$/.test(e.key) && S.view === 'table' && !s.answer){
    const a = built(s.params).actions[+e.key - 1]; if (a){ e.preventDefault(); answer(a.k); }
  } else if (e.key === 'Enter' && s.answer && S.view !== 'results'){
    if (e.target.closest('button,tr')) return;
    e.preventDefault(); next();
  } else if (e.key === 'r' || e.key === 'R'){ toggleRange(); }
  else if ((e.key === 'b' || e.key === 'B') && S.view !== 'results'){ toggleSave(); }
  else if (e.key === '?'){ openPop('kbdPop'); }
});

