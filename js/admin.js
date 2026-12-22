/* ================= ADMIN DASHBOARD =================
   Reads only through the admin_stats / admin_users database functions,
   which refuse anyone whose email is not in the admins table. */
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const toast = m => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2200); };
const AD = {sb:null, user:null, stats:null, users:[], total:0, q:'', online:false, offset:0, timer:null, updated:null, err:'', feats:{}, featErr:false};
const nf = n => Number(n || 0).toLocaleString('en-US');
function ago(t){
  if (!t) return 'never';
  const s = (Date.now() - new Date(t).getTime()) / 1000;
  if (s < 120) return 'now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.round(s / 86400)} d ago`;
  return new Date(t).toLocaleDateString('en-GB', {day:'numeric', month:'short', year:'numeric'});
}
const day = d => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', {day:'numeric', month:'short'});

/* single-series bar chart: rounded data ends, 2px gaps, recessive grid, hover tooltip, label on the latest bar */
function barChart(series, title, sub, unit){
  const W = 560, H = 210, L = 34, R = 8, T = 18, B = 26;
  const n = series.length, max = Math.max(1, ...series.map(p => p.n));
  const step = niceStep(max), top = Math.ceil(max / step) * step;
  const cw = (W - L - R) / n, bw = Math.max(2, cw - 2);
  const y = v => T + (H - T - B) * (1 - v / top);
  let g = '<g class="grid">', ax = '<g class="ax">';
  for (let v = 0; v <= top; v += step){ g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/>`; ax += `<text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`; }
  g += '</g>';
  series.forEach((p, i) => { if (i % 7 === (n - 1) % 7) ax += `<text x="${L + i * cw + cw / 2}" y="${H - 6}" text-anchor="middle">${day(p.d)}</text>`; });
  ax += '</g>';
  let cols = '';
  series.forEach((p, i) => {
    const x = L + i * cw + 1, h = Math.max(0, y(0) - y(p.n)), r = Math.min(4, bw / 2, h);
    const yy = y(p.n), bottom = y(0);
    const path = h > 0 ? `M${x},${bottom}V${yy + r}Q${x},${yy} ${x + r},${yy}H${x + bw - r}Q${x + bw},${yy} ${x + bw},${yy + r}V${bottom}Z` : '';
    cols += `<g class="col" data-tip="${esc(day(p.d))}: ${nf(p.n)} ${unit}"><rect class="hit" x="${L + i * cw}" y="${T}" width="${cw}" height="${H - T - B}"/>${path ? `<path class="bar" d="${path}"/>` : ''}</g>`;
  });
  const last = series[n - 1];
  const lbl = last ? `<text class="lbl" x="${L + (n - 1) * cw + cw / 2}" y="${y(last.n) - 6}" text-anchor="middle">${nf(last.n)}</text>` : '';
  return `<section class="panel chart"><h2>${esc(title)}</h2><p class="hint">${esc(sub)}</p>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}: ${series.map(p => `${day(p.d)} ${p.n}`).join(', ')}">${g}${ax}${cols}${lbl}</svg></section>`;
}
function niceStep(max){ const raw = max / 4, p = Math.pow(10, Math.floor(Math.log10(raw))); const m = raw / p; return Math.max(1, (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p); }

function render(){
  const root = $('ad');
  if (AD.err){ root.innerHTML = `<div class="panel ad-msg"><h2>${esc(AD.err)}</h2><p class="hint">Signed in as ${esc(AD.user && AD.user.email)}. Add this email to the admins table in Supabase (see supabase/setup.sql, last line).</p></div>`; return; }
  const s = AD.stats; if (!s){ root.innerHTML = `<div class="ad-msg"><div class="r-load" style="justify-content:center"><i class="spin"></i>Loading…</div></div>`; return; }
  const kpi = (label, val, note, live) => `<div class="kpi"><small>${live ? '<i class="live"></i>' : ''}${label}</small><b>${nf(val)}</b><span>${note || '&nbsp;'}</span></div>`;
  const rows = AD.users.map(u => `<tr><td><span class="dot${u.online ? ' on' : ''}" title="${u.online ? 'Online' : 'Offline'}"></span></td>
      <td class="who"><b>${esc(u.name || '—')}</b><small>${esc(u.email)}</small></td><td class="hide-s">${esc(u.provider || '')}</td>
      <td class="hide-s">${esc(new Date(u.created_at).toLocaleDateString('en-GB', {day:'numeric', month:'short', year:'numeric'}))}</td>
      <td>${u.online ? '<b style="color:var(--best)">online</b>' : esc(ago(u.last_seen))}</td>
      <td class="n">${nf(u.solved)}</td><td class="n">${u.solved ? u.avg_score : '–'}</td><td class="n hide-s">${u.units_passed}</td><td class="n hide-s">${nf(u.minutes_7d)}</td>
      <td class="acc">${accessCell(u)}</td></tr>`).join('');
  root.innerHTML = `<div class="ad">
    <div class="ad-top"><h1>Dashboard</h1><p class="hint">Updated ${AD.updated ? AD.updated.toLocaleTimeString('en-GB') : ''} · refreshes every 30 s</p><button class="btn ghost" id="adRefresh">Refresh</button></div>
    <div class="kpis">
      ${kpi('Total users', s.total, `+${nf(s.new_7d)} this week`)}
      ${kpi('Online now', s.online, 'active in the last 2 min', true)}
      ${kpi('Active today', s.active_today, `${nf(s.new_today)} new today`)}
      ${kpi('Active 7 days', s.active_7d, `${nf(s.active_30d)} in 30 days`)}
      ${kpi('Spots today', s.spots_today, `${nf(s.minutes_today)} minutes of practice`)}
      ${kpi('Spots all time', s.spots_total, 'across all users')}
    </div>
    <div class="charts2">
      ${barChart(s.dau || [], 'Daily active users', 'Users who opened the app each day, last 30 days', 'active users')}
      ${barChart(s.signups || [], 'New sign-ups', 'Accounts created each day, last 30 days', 'sign-ups')}
    </div>
    ${AD.featErr ? `<section class="panel ad-warn"><b>Access controls need one database update.</b> Open Supabase → SQL Editor, paste <code>supabase/features.sql</code> from the repo and press Run. Until then only the owner can use the RYE Course, Learn and the simulator.</section>` : ''}
    <section class="panel ad-users"><div class="bar2"><h2>Users (${nf(AD.total)})</h2>
      <input type="search" id="adQ" placeholder="Search name or email" value="${esc(AD.q)}">
      <label><input type="checkbox" id="adOnline" ${AD.online ? 'checked' : ''}> Online only</label></div>
      <div class="wrapx"><table class="ut"><thead><tr><th></th><th>User</th><th class="hide-s">Sign-in</th><th class="hide-s">Joined</th><th>Last seen</th><th class="n">Spots</th><th class="n">Avg</th><th class="n hide-s">Units</th><th class="n hide-s">Min (7d)</th><th>Access</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="10" class="hint" style="padding:16px">No users match.</td></tr>'}</tbody></table></div>
      ${AD.users.length < AD.total ? '<button class="btn ghost" id="adMore" style="margin-top:12px">Load more</button>' : ''}
    </section></div>`;
  $('adRefresh').onclick = () => load(true);
  const q = $('adQ'); q.oninput = () => { AD.q = q.value; clearTimeout(q.t); q.t = setTimeout(() => loadUsers(false).then(render), 300); };
  if (document.activeElement && document.activeElement.id === 'adQ') q.focus();
  $('adOnline').onchange = e => { AD.online = e.target.checked; loadUsers(false).then(render); };
  const m = $('adMore'); if (m) m.onclick = () => loadUsers(true).then(render);
  root.querySelectorAll('[data-acc]').forEach(b => b.onclick = () => toggleAccess(b.dataset.uid, b.dataset.acc));
}
/* ---- per-user feature access ---- */
const FEAT = {rye:'RYE', learn:'Learn', sim:'Simulator'};
const OWNER = ['limon2393@gmail.com'];
function accessCell(u){
  if (OWNER.includes(String(u.email || '').toLowerCase())) return '<span class="hint">Owner: all</span>';
  const f = AD.feats[u.id] || {};
  return Object.entries(FEAT).map(([k, l]) => `<button class="acc-b" data-uid="${u.id}" data-acc="${k}" aria-pressed="${f[k] === true}" ${AD.featErr ? 'disabled' : ''} title="${f[k] ? 'Click to remove' : 'Click to give'} ${l}">${l}</button>`).join('');
}
async function loadFeatures(){
  const ids = AD.users.map(u => u.id); if (!ids.length) return;
  const {data, error} = await AD.sb.rpc('admin_user_features', {p_ids:ids});
  if (error){ AD.featErr = true; return; }
  AD.featErr = false; for (const r of data) AD.feats[r.id] = r.features || {};
}
async function toggleAccess(uid, k){
  const f = Object.assign({}, AD.feats[uid] || {}); f[k] = !f[k]; if (!f[k]) delete f[k];
  const {data, error} = await AD.sb.rpc('admin_set_features', {p_user:uid, p_features:f});
  if (error){ toast('Could not save: ' + error.message); return; }
  AD.feats[uid] = data || f; render();
  const u = AD.users.find(x => x.id === uid);
  toast(`${FEAT[k]} ${f[k] ? 'enabled' : 'removed'} for ${u ? (u.name || u.email) : 'user'}. They see it next time the app loads.`);
}
async function loadUsers(more){
  const off = more ? AD.users.length : 0;
  const {data, error} = await AD.sb.rpc('admin_users', {p_search:AD.q || null, p_limit:50, p_offset:off, p_online_only:AD.online});
  if (error) throw error;
  AD.users = more ? AD.users.concat(data) : data;
  AD.total = data.length ? Number(data[0].total_count) : (more ? AD.total : 0);
  await loadFeatures();
}
async function load(manual){
  try {
    const {data, error} = await AD.sb.rpc('admin_stats');
    if (error){ if (/not allowed/i.test(error.message)){ AD.err = 'This account is not an admin.'; render(); return; } throw error; }
    AD.stats = data; AD.err = '';
    if (!(document.activeElement && document.activeElement.id === 'adQ')) await loadUsers(false);
    AD.updated = new Date(); render();
    if (manual) toast('Updated');
  } catch (e){ toast('Could not load: ' + (e.message || e)); }
}
function loginForm(msg){
  $('ad').innerHTML = `<form class="panel ad-login" id="adLogin"><h2 style="margin:0">Admin sign-in</h2>
    <button type="button" class="ag-google" id="adGoogle">Continue with Google</button>
    ${(window.APP_CONFIG || {}).emailLogin ? `<div class="ag-or"><span>or</span></div>
    ${msg ? `<p class="ag-err">${esc(msg)}</p>` : ''}
    <input type="email" id="adEmail" placeholder="Email" autocomplete="email" required>
    <input type="password" id="adPass" placeholder="Password" autocomplete="current-password" required>
    <button class="btn primary" type="submit">Sign in</button>` : ''}</form>`;
  $('adGoogle').onclick = () => AD.sb.auth.signInWithOAuth({provider:'google', options:{redirectTo:location.origin + location.pathname}});
  $('adLogin').onsubmit = async e => { e.preventDefault();
    const {error} = await AD.sb.auth.signInWithPassword({email:$('adEmail').value.trim(), password:$('adPass').value});
    if (error) loginForm(/invalid login/i.test(error.message) ? 'Wrong email or password.' : error.message); };
}
function start(user){
  if (AD.user && AD.user.id === user.id) return;
  AD.user = user; $('adOut').hidden = false; render(); load();
  clearInterval(AD.timer); AD.timer = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 30000);
  if (/access_token|[?&]code=/.test(location.hash + location.search)) history.replaceState(null, '', location.pathname);
}
(function init(){
  const c = window.APP_CONFIG || {};
  if (!c.supabaseUrl || !c.supabaseAnonKey){ $('ad').innerHTML = `<div class="panel ad-msg"><h2>Accounts are not set up yet</h2><p class="hint">Fill in js/config.js with your Supabase project URL and anon key.</p></div>`; return; }
  AD.sb = window.supabase.createClient(c.supabaseUrl, c.supabaseAnonKey, {auth:{persistSession:true, autoRefreshToken:true, detectSessionInUrl:true}});
  $('adOut').onclick = async () => { await AD.sb.auth.signOut(); };
  AD.sb.auth.onAuthStateChange((ev, session) => {
    if (session && session.user) setTimeout(() => start(session.user), 0);
    else if (ev === 'SIGNED_OUT' || ev === 'INITIAL_SESSION'){ AD.user = null; AD.stats = null; clearInterval(AD.timer); $('adOut').hidden = true; loginForm(); }
  });
  // tooltip for chart bars
  const tip = $('tip');
  document.addEventListener('mousemove', e => {
    const c = e.target.closest && e.target.closest('[data-tip]');
    if (!c){ tip.classList.remove('on'); return; }
    tip.textContent = c.dataset.tip; tip.classList.add('on');
    tip.style.left = Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 12) + 'px'; tip.style.top = (e.clientY - 34) + 'px';
  });
  document.addEventListener('touchstart', e => { const c = e.target.closest && e.target.closest('[data-tip]'); if (c){ tip.textContent = c.dataset.tip; tip.classList.add('on'); const r = c.getBoundingClientRect(); tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, r.left)) + 'px'; tip.style.top = (r.top - 8) + 'px'; } else tip.classList.remove('on'); }, {passive:true});
})();
