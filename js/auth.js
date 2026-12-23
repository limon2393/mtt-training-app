/* ================= ACCOUNTS =================
   Sign-in is required (Google or email + password). Sessions persist until the user
   logs out. Progress is saved to the user's profile and follows them across devices.
   A heartbeat every minute marks the user online and logs daily activity. */
const AUTH = {sb:null, user:null, profile:null, view:'signin', msg:'', err:'', busy:false, syncState:'', hbTimer:null, pushTimer:null, lastSolved:0};
const SYNC_KEYS = ['solved','scoreSum','days','saved','skills','leaks','units','goal','unlockAll','hhLast','guide','charts','settings','src','reviewStage','hhStage','visited','hist','sessions','simCfg','simRounds'];
const PROGRESS_DEFAULTS = () => ({solved:0, scoreSum:0, days:[], saved:[], skills:{}, leaks:[], units:{}, goal:30, unlockAll:false, hhLast:null, visited:false, hist:{}, sessions:[], simCfg:null, simRounds:[]});
const authOn = () => !!(AUTH.sb);

const GOOGLE_SVG = `<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.3-.4-3.5z"/></svg>`;
const emailLogin = () => !!(window.APP_CONFIG || {}).emailLogin;
function authGateHTML(){
  const v = AUTH.view;
  const field = (id, type, label, ac, extra = '') => `<label class="ag-f"><span>${label}</span><input id="${id}" type="${type}" autocomplete="${ac}" ${extra}></label>`;
  let form = '';
  if (v === 'signin') form = `<form id="agForm" novalidate>${field('agEmail', 'email', 'Email', 'email', 'required')}${field('agPass', 'password', 'Password', 'current-password', 'required minlength="6"')}
      <button class="btn primary ag-go" type="submit" ${AUTH.busy ? 'disabled' : ''}>${AUTH.busy ? 'Signing in…' : 'Sign in'}</button></form>
      <div class="ag-links"><button class="ag-link" data-av="forgot">Forgot password?</button><button class="ag-link" data-av="signup">Create an account</button></div>`;
  if (v === 'signup') form = `<form id="agForm" novalidate>${field('agName', 'text', 'Your name', 'name', 'required maxlength="60"')}${field('agEmail', 'email', 'Email', 'email', 'required')}${field('agPass', 'password', 'Password (6+ characters)', 'new-password', 'required minlength="6"')}
      <button class="btn primary ag-go" type="submit" ${AUTH.busy ? 'disabled' : ''}>${AUTH.busy ? 'Creating…' : 'Create account'}</button></form>
      <div class="ag-links"><button class="ag-link" data-av="signin">I already have an account</button></div>`;
  if (v === 'forgot') form = `<form id="agForm" novalidate><p class="hint">We'll email you a link to set a new password.</p>${field('agEmail', 'email', 'Email', 'email', 'required')}
      <button class="btn primary ag-go" type="submit" ${AUTH.busy ? 'disabled' : ''}>${AUTH.busy ? 'Sending…' : 'Send reset link'}</button></form>
      <div class="ag-links"><button class="ag-link" data-av="signin">Back to sign in</button></div>`;
  if (v === 'reset') form = `<form id="agForm" novalidate><p class="hint">Choose a new password.</p>${field('agPass', 'password', 'New password (6+ characters)', 'new-password', 'required minlength="6"')}
      <button class="btn primary ag-go" type="submit" ${AUTH.busy ? 'disabled' : ''}>${AUTH.busy ? 'Saving…' : 'Save password'}</button></form>`;
  if (v === 'loading') return `<div class="ag-card"><div class="ag-brand"><div class="brand-mark">♠</div><b>Poker MTT Trainer</b></div><div class="r-load" style="justify-content:center"><i class="spin"></i>Loading your account…</div></div>`;
  return `<div class="ag-card" role="dialog" aria-labelledby="agTitle">
    <div class="ag-brand"><div class="brand-mark" aria-hidden="true">♠</div><b>Poker MTT Trainer</b></div>
    <h1 id="agTitle">${{signin:'Sign in to train', signup:'Create your account', forgot:'Reset your password', reset:'Set a new password'}[v]}</h1>
    <p class="hint">Your progress, skills and leak queue are saved to your account.</p>
    ${!emailLogin() && v !== 'reset' ? `${AUTH.err ? `<p class="ag-err" role="alert">${esc(AUTH.err)}</p>` : ''}<button class="ag-google ag-solo" id="agGoogle" type="button" ${AUTH.busy ? 'disabled' : ''}>${GOOGLE_SVG}${AUTH.busy ? 'Opening Google…' : 'Continue with Google'}</button>
    <p class="ag-foot">Study tool for finished sessions only. GGPoker bans charts and tools while you play.</p>
    <p class="ag-foot ag-legal"><a href="privacy.html">Privacy Policy</a> · <a href="terms.html">Terms</a></p>
  </div>` : ''}${!emailLogin() && v !== 'reset' ? '' : `
    ${v === 'signin' || v === 'signup' ? `<button class="ag-google" id="agGoogle" type="button">${GOOGLE_SVG}Continue with Google</button>
      <div class="ag-or"><span>or</span></div>` : ''}
    ${AUTH.err ? `<p class="ag-err" role="alert">${esc(AUTH.err)}</p>` : ''}${AUTH.msg ? `<p class="ag-msg" role="status">${esc(AUTH.msg)}</p>` : ''}
    ${form}
    <p class="ag-foot">Study tool for finished sessions only. GGPoker bans charts and tools while you play.</p>
    <p class="ag-foot ag-legal"><a href="privacy.html">Privacy Policy</a> · <a href="terms.html">Terms</a></p>
  </div>`}`;
}
function showGate(view){
  if (view) AUTH.view = view;
  document.documentElement.dataset.auth = 'gate';
  const g = $('authGate'); g.innerHTML = authGateHTML();
  const first = g.querySelector('input'); if (first && !AUTH.busy) first.focus();
}
function hideGate(){ document.documentElement.dataset.auth = 'in'; $('authGate').innerHTML = ''; }
const niceAuthError = e => {
  const m = (e && (e.message || e.error_description)) || String(e);
  if (/invalid login/i.test(m)) return 'Wrong email or password.';
  if (/email not confirmed/i.test(m)) return 'Please confirm your email first: check your inbox for the link.';
  if (/already registered|already been registered/i.test(m)) return 'That email already has an account. Sign in instead.';
  if (/rate limit|too many/i.test(m)) return 'Too many attempts. Wait a minute and try again.';
  if (/password/i.test(m) && /6/.test(m)) return 'Password must be at least 6 characters.';
  if (/fetch|network/i.test(m)) return 'Could not reach the server. Check your connection.';
  return m;
};
async function submitGate(){
  const v = AUTH.view, val = id => { const el = $(id); return el ? el.value.trim() : ''; };
  const email = val('agEmail'), pass = $('agPass') ? $('agPass').value : '', name = val('agName');
  if ((v !== 'reset') && !/^\S+@\S+\.\S+$/.test(email)){ AUTH.err = 'Enter a valid email.'; return showGate(); }
  if ((v === 'signin' || v === 'signup' || v === 'reset') && pass.length < 6){ AUTH.err = 'Password must be at least 6 characters.'; return showGate(); }
  if (v === 'signup' && !name){ AUTH.err = 'Enter your name.'; return showGate(); }
  AUTH.busy = true; AUTH.err = ''; AUTH.msg = ''; showGate();
  try {
    const redirectTo = location.origin + location.pathname;
    if (v === 'signin'){ const {error} = await AUTH.sb.auth.signInWithPassword({email, password:pass}); if (error) throw error; }
    if (v === 'signup'){
      const {data, error} = await AUTH.sb.auth.signUp({email, password:pass, options:{data:{full_name:name}, emailRedirectTo:redirectTo}});
      if (error) throw error;
      if (!data.session){ AUTH.view = 'signin'; AUTH.msg = `Almost done: we sent a confirmation link to ${email}. Open it, then sign in.`; }
    }
    if (v === 'forgot'){ const {error} = await AUTH.sb.auth.resetPasswordForEmail(email, {redirectTo}); if (error) throw error; AUTH.view = 'signin'; AUTH.msg = `If ${email} has an account, a reset link is on its way.`; }
    if (v === 'reset'){ const {error} = await AUTH.sb.auth.updateUser({password:pass}); if (error) throw error; AUTH.msg = ''; AUTH.busy = false; toast('Password updated'); return signedIn((await AUTH.sb.auth.getUser()).data.user); }
  } catch (e){ AUTH.err = niceAuthError(e); }
  AUTH.busy = false;
  if (!AUTH.user) showGate();
}
async function googleSignIn(){
  AUTH.err = ''; AUTH.busy = true; showGate();
  const {error} = await AUTH.sb.auth.signInWithOAuth({provider:'google', options:{redirectTo:location.origin + location.pathname, queryParams:{prompt:'select_account'}}});
  if (error){ AUTH.busy = false; AUTH.err = niceAuthError(error); showGate(); }
}

/* ---- progress sync ---- */
function progressPayload(){ const o = {}; for (const k of SYNC_KEYS) if (store[k] !== undefined) o[k] = store[k]; return o; }
function resetProgressLocal(){ Object.assign(store, PROGRESS_DEFAULTS()); store.reviews = []; store.recent = []; save(); }
function refreshViews(){
  try { renderRight(); } catch (e) {}
  const m = document.body.dataset.mode;
  if (m === 'learn') renderLearn(); else if (m === 'guide'){ renderGInputs(); gCompute(); } else if (m === 'home') renderHome(); else if (m === 'settings') renderSettings();
  if (typeof updateNavBadge === 'function') updateNavBadge();
}
async function loadProfile(user){
  const {data, error} = await AUTH.sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (error) throw error;
  return data;
}
async function syncDown(user){
  AUTH.profile = await loadProfile(user);
  const remote = AUTH.profile && AUTH.profile.progress && Object.keys(AUTH.profile.progress).length ? AUTH.profile.progress : null;
  if (remote){
    resetProgressLocal();
    for (const k of SYNC_KEYS) if (remote[k] !== undefined) store[k] = remote[k];
  } else if (store.owner && store.owner !== user.id){
    resetProgressLocal();                       // someone else's local progress: start this account fresh
  }                                             // else: first sign-in on this device keeps the progress made before accounts existed
  store.owner = user.id; save();
  if (!remote) await pushProgress();
}
function queuePush(){
  if (!AUTH.user) return;
  AUTH.syncState = 'saving'; renderAcct();
  clearTimeout(AUTH.pushTimer); AUTH.pushTimer = setTimeout(pushProgress, 4000);
}
async function pushProgress(){
  if (!AUTH.user) return;
  clearTimeout(AUTH.pushTimer); AUTH.pushTimer = null;
  const unitsPassed = Object.values(store.units || {}).filter(u => u && u.done).length;
  const {error} = await AUTH.sb.from('profiles').update({
    progress:progressPayload(), progress_at:new Date().toISOString(),
    solved:store.solved || 0, avg_score:store.solved ? Math.round(store.scoreSum / store.solved) : 0, units_passed:unitsPassed
  }).eq('id', AUTH.user.id);
  AUTH.syncState = error ? 'error' : 'saved'; renderAcct();
}
async function beat(){
  if (!AUTH.user || document.visibilityState !== 'visible') return;
  const d = Math.max(0, (store.solved || 0) - AUTH.lastSolved); AUTH.lastSolved = store.solved || 0;
  try { await AUTH.sb.rpc('heartbeat', {p_spots:d}); } catch (e) {}
}

/* ---- account button + menu ---- */
const userName = () => (AUTH.profile && AUTH.profile.name) || (AUTH.user && (AUTH.user.user_metadata || {}).full_name) || (AUTH.user && AUTH.user.email.split('@')[0]) || '';
function renderAcct(){
  const b = $('acctBtn'); if (!b) return;
  if (!AUTH.user){ b.hidden = true; return; }
  b.hidden = false;
  const av = (AUTH.user.user_metadata || {}).avatar_url;
  b.innerHTML = av ? `<img src="${esc(av)}" alt="" referrerpolicy="no-referrer">` : `<span>${esc(userName().slice(0, 1).toUpperCase())}</span>`;
  b.setAttribute('aria-label', `Account: ${userName()}`);
  const p = $('acctPop'); if (!p || !p.classList.contains('on')) return;
  const units = Object.values(store.units || {}).filter(u => u && u.done).length;
  $('acctBody').innerHTML = `<div class="ac-head">${b.innerHTML.replace('<span>', '<span class="ac-av">').replace('<img ', '<img class="ac-av" ')}<div><b>${esc(userName())}</b><small>${esc(AUTH.user.email || '')}</small></div></div>
    <div class="ac-stats"><div><b>${store.solved || 0}</b><small>spots solved</small></div><div><b>${store.solved ? Math.round(store.scoreSum / store.solved) : '–'}</b><small>avg score</small></div><div><b>${units}</b><small>units passed</small></div></div>
    <p class="hint">${{saving:'Saving to your account…', saved:'✓ Progress saved to your account', error:'Could not save right now; will retry.'}[AUTH.syncState] || '✓ Progress saved to your account'}</p>
    <button class="btn ghost" id="acctOut" style="width:100%">Log out</button>`;
  $('acctOut').onclick = logOut;
}
async function logOut(){
  if (AUTH.pushTimer) await pushProgress();
  closePops();
  if (typeof NT !== 'undefined'){ NT.data = null; NT.err = ''; }
  const rb = document.getElementById('tabRye'); if (rb) rb.hidden = true;
  await AUTH.sb.auth.signOut();
}
async function signedIn(user){
  if (!user) return;
  if (AUTH.user && AUTH.user.id === user.id && document.documentElement.dataset.auth === 'in') return;
  AUTH.user = user; AUTH.view = 'loading'; showGate();
  try { await syncDown(user); } catch (e){ console.warn('profile sync failed', e); }
  hideGate(); refreshViews(); renderAcct(); if (typeof updateRyeNav === 'function') updateRyeNav(); if (typeof ensureRyeFree === 'function') ensureRyeFree();
  AUTH.lastSolved = store.solved || 0;
  clearInterval(AUTH.hbTimer); beat(); AUTH.hbTimer = setInterval(beat, 60000);
  if (/[#&](access_token|type=)/.test(location.hash) || /[?&]code=/.test(location.search)) history.replaceState(null, '', location.pathname);
}
function signedOut(){
  AUTH.user = null; AUTH.profile = null; clearInterval(AUTH.hbTimer);
  resetProgressLocal(); store.owner = null; save();
  renderAcct(); AUTH.view = 'signin'; AUTH.msg = ''; AUTH.err = ''; showGate();
}

function initAuth(){
  const c = window.APP_CONFIG || {};
  if (!c.supabaseUrl || !c.supabaseAnonKey || !window.supabase){ document.documentElement.dataset.auth = 'off'; return; }
  AUTH.sb = window.supabase.createClient(c.supabaseUrl, c.supabaseAnonKey, {auth:{persistSession:true, autoRefreshToken:true, detectSessionInUrl:true}});
  window.onStoreSaved = queuePush;
  const g = $('authGate');
  g.addEventListener('submit', e => { e.preventDefault(); submitGate(); });
  g.addEventListener('click', e => {
    const v = e.target.closest('[data-av]'); if (v){ AUTH.view = v.dataset.av; AUTH.err = ''; AUTH.msg = ''; showGate(); return; }
    if (e.target.closest('#agGoogle')) googleSignIn();
  });
  $('acctBtn').onclick = () => { openPop('acctPop'); renderAcct(); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') beat(); else if (AUTH.pushTimer) pushProgress(); });
  window.addEventListener('pagehide', () => { if (AUTH.pushTimer) pushProgress(); });
  AUTH.sb.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY'){ AUTH.user = null; showGate('reset'); return; }
    if (event === 'SIGNED_OUT'){ signedOut(); return; }
    if (session && session.user && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) setTimeout(() => signedIn(session.user), 0);
    if (event === 'INITIAL_SESSION' && !session) showGate('signin');
  });
}
