/* Accounts (Supabase). Paste your project's values from
   Supabase → Project Settings → API (or "Connect"):
     supabaseUrl     = Project URL
     supabaseAnonKey = the "anon" / "publishable" key (safe to be public: the database rules protect the data)
   Leave them empty and the app runs without accounts. */
window.APP_CONFIG = {
  supabaseUrl: 'https://yiibwypcelhqiljneusz.supabase.co',
  supabaseAnonKey: 'sb_publishable_UeqnOYsgjxQO5DdKn_YfLA_vmqPTq_O',
  // email + password sign-in: off for now (needs an email sender in Supabase first). Set to true to turn it on.
  emailLogin: false
};
// hide the app until we know whether someone is signed in (avoids a flash of the app before the sign-in screen)
if (window.APP_CONFIG.supabaseUrl && window.APP_CONFIG.supabaseAnonKey) document.documentElement.dataset.auth = 'checking';
