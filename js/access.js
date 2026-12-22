/* ================= FEATURE ACCESS =================
   Some areas are private by default: the RYE Course panel, the Learn path (Zero to pro) and
   the Tournament simulator. The owner always has them; anyone else gets them when the admin
   ticks them for that user in the admin dashboard (profiles.features, written only by an
   admin-only database function). Without accounts set up (local use) everything is open. */
const FEATURES = {rye:'RYE Course', learn:'Learn (Zero to pro)', sim:'Tournament simulator'};
const OWNER_EMAILS = ['limon2393@gmail.com'];
const accountsOn = () => { const c = window.APP_CONFIG || {}; return !!(c.supabaseUrl && c.supabaseAnonKey); };
function isOwner(){ return typeof AUTH !== 'undefined' && !!AUTH.user && OWNER_EMAILS.includes(String(AUTH.user.email || '').toLowerCase()); }
function can(k){
  if (!accountsOn()) return true;
  if (typeof AUTH === 'undefined' || !AUTH.user) return false;
  if (isOwner()) return true;
  const f = AUTH.profile && AUTH.profile.features;
  return !!(f && f[k] === true);
}
function applyAccess(){
  const set = (id, on) => { const b = document.getElementById(id); if (b) b.hidden = !on; };
  set('tabRye', can('rye')); set('tabLearn', can('learn'));
  if (typeof renderRight === 'function' && typeof S !== 'undefined' && S.pack){ try { renderRight(); } catch (e){} }
  if (typeof store !== 'undefined' && ((store.mode === 'learn' && !can('learn')) || (store.mode === 'rye' && !can('rye')))) setMode('home');
}
