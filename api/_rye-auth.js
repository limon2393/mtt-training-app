// Shared check for the RYE-only endpoints: the caller's Supabase token must belong to the owner
// or to a user the admin switched RYE on for (profiles.features.rye). Not a route (leading underscore).
const OWNERS = (process.env.OWNER_EMAILS || 'limon2393@gmail.com').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
const SB_URL = process.env.SUPABASE_URL || 'https://yiibwypcelhqiljneusz.supabase.co';
const SB_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_UeqnOYsgjxQO5DdKn_YfLA_vmqPTq_O';

// returns null when allowed, else {status, error}
async function ryeDenied(req){
  const auth = String(req.headers.authorization || '');
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return {status:401, error:'Sign in first.'};
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
    const r = await fetch(`${SB_URL}/auth/v1/user`, {headers:{apikey:SB_KEY, Authorization:`Bearer ${token}`}, signal:ctl.signal});
    clearTimeout(t);
    if (!r.ok) return {status:401, error:'Your session has expired. Sign in again.'};
    const user = await r.json();
    const email = String(user && user.email || '').toLowerCase();
    if (OWNERS.includes(email)) return null;
    if (user && user.id){
      // the user's own token can read their own profile row, so no service key is needed
      const p = await fetch(`${SB_URL}/rest/v1/profiles?select=features&id=eq.${encodeURIComponent(user.id)}`, {headers:{apikey:SB_KEY, Authorization:`Bearer ${token}`}});
      if (p.ok){ const rows = await p.json(); if (rows && rows[0] && rows[0].features && rows[0].features.rye === true) return null; }
    }
    return {status:403, error:'The RYE Course is not enabled for your account.'};
  } catch (e){
    return {status:502, error:'Could not check your account right now. Try again.'};
  }
}
module.exports = {ryeDenied};
