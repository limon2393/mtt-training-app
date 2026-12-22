// Vercel serverless function: returns the owner's private course notes.
// The caller sends their Supabase session token; we ask Supabase who it belongs to and
// only answer for the owner's email. The notes live in api/_course-notes.js, which is not
// a public file or route, so they are never served to anyone else.
// Optional env vars: OWNER_EMAILS (comma separated), SUPABASE_URL, SUPABASE_ANON_KEY.

const NOTES = require('./_course-notes.js');
const OWNERS = (process.env.OWNER_EMAILS || 'limon2393@gmail.com').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
const SB_URL = process.env.SUPABASE_URL || 'https://yiibwypcelhqiljneusz.supabase.co';
const SB_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_UeqnOYsgjxQO5DdKn_YfLA_vmqPTq_O';

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET'){ res.status(405).json({error:'GET only'}); return; }
  const auth = String(req.headers.authorization || '');
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token){ res.status(401).json({error:'Sign in first.'}); return; }
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
    const r = await fetch(`${SB_URL}/auth/v1/user`, {headers:{apikey:SB_KEY, Authorization:`Bearer ${token}`}, signal:ctl.signal});
    clearTimeout(t);
    if (!r.ok){ res.status(401).json({error:'Your session has expired. Sign in again.'}); return; }
    const user = await r.json();
    const email = String(user && user.email || '').toLowerCase();
    let ok = OWNERS.includes(email);
    if (!ok && user.id){
      // the admin can switch the RYE Course on for a user (profiles.features.rye); the user's own
      // token can read their own profile row, so no service key is needed
      const p = await fetch(`${SB_URL}/rest/v1/profiles?select=features&id=eq.${encodeURIComponent(user.id)}`, {headers:{apikey:SB_KEY, Authorization:`Bearer ${token}`}});
      if (p.ok){ const rows = await p.json(); ok = !!(rows && rows[0] && rows[0].features && rows[0].features.rye === true); }
    }
    if (!ok){ res.status(403).json({error:'The RYE Course is not enabled for your account.'}); return; }
    res.status(200).json(NOTES);
  } catch (e){
    res.status(502).json({error:'Could not check your account right now. Try again.'});
  }
};
