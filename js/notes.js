/* ================= PRIVATE COURSE NOTES =================
   The owner's condensed study notes from their course subscription, shown at the top of
   Learn. They are fetched from /api/notes with the signed-in session, and the server only
   answers for the owner's account, so the notes never ship in the public app files.
   Each section links to the drills that train it. */
const NOTES_OWNERS = ['limon2393@gmail.com'];
const NT = {data:null, err:'', loading:false, sec:null, q:'', shown:true};
const notesOwner = () => typeof AUTH !== 'undefined' && AUTH.user && NOTES_OWNERS.includes(String(AUTH.user.email || '').toLowerCase());

async function ensureNotes(force){
  if (!notesOwner() || NT.loading || (NT.data && !force)) return;
  NT.loading = true; NT.err = '';
  try {
    const { data } = await AUTH.sb.auth.getSession();
    const token = data && data.session && data.session.access_token;
    if (!token) throw new Error('Sign in again to load your notes.');
    const r = await fetch('/api/notes', {headers:{Authorization:`Bearer ${token}`}});
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `Notes unavailable (${r.status}).`);
    NT.data = j; if (!NT.sec && j.sections && j.sections[0]) NT.sec = j.sections[0].id;
  } catch (e){ NT.err = e.message || 'Could not load your notes.'; }
  NT.loading = false;
  if (store.mode === 'learn') renderLearn();
}

const ntMatch = (txt, q) => !q || txt.toLowerCase().includes(q);
function notesBlock(){
  if (!notesOwner()) return '';
  if (!NT.data && !NT.loading && !NT.err) setTimeout(() => ensureNotes(), 0);
  let h = `<section class="nt"><div class="nt-head"><div><p class="kicker">Private · only on your account</p><h2>My course notes</h2>
    <p class="hint">${NT.data ? esc(NT.data.source || '') : 'Your Raise Your Edge study notes, at a glance.'}</p></div>
    <button class="btn ghost" data-nt="toggle">${NT.shown ? 'Hide' : 'Show'}</button></div>`;
  if (!NT.shown) return h + `</section>`;
  if (NT.loading) return h + `<p class="hint">Loading your notes…</p></section>`;
  if (NT.err) return h + `<p class="ag-err">${esc(NT.err)}</p><button class="btn ghost" data-nt="retry">Try again</button></section>`;
  if (!NT.data) return h + `</section>`;
  const q = NT.q.trim().toLowerCase();
  const secs = NT.data.sections || [];
  h += `<div class="nt-tools"><input id="ntSearch" type="search" placeholder="Search notes (e.g. bubble, A5s, check-raise)" value="${esc(NT.q)}" autocomplete="off"></div>`;
  h += `<div class="nt-chips" role="tablist">${secs.map(s => `<button role="tab" data-nsec="${s.id}" aria-pressed="${!q && NT.sec === s.id}">${s.icon || ''} ${esc(s.title)}</button>`).join('')}</div>`;
  const show = q ? secs : secs.filter(s => s.id === NT.sec);
  let any = false;
  for (const s of show){
    const cards = s.cards.filter(c => ntMatch(c.t + ' ' + c.b.join(' '), q));
    if (!cards.length) continue; any = true;
    const drills = (s.drills || []).filter(t => typeof TEMPLATES !== 'undefined' && TEMPLATES[t]);
    h += `<div class="nt-sec"><div class="nt-sh"><h3>${s.icon || ''} ${esc(s.title)}</h3>${drills.length ? `<button class="btn primary" data-ndrill="${esc(s.title)}|${drills.join(',')}">Drill this ▶</button>` : ''}</div>
      <div class="nt-grid">${cards.map(c => `<article class="nt-card"><h4>${esc(c.t)}</h4><ul>${c.b.map(x => `<li>${esc(x)}</li>`).join('')}</ul></article>`).join('')}</div></div>`;
  }
  if (!any) h += `<p class="hint">No notes match “${esc(NT.q)}”.</p>`;
  h += `<p class="hint nt-foot">Updated ${esc(NT.data.updated || '')}. Condensed in my own words from your subscription — not transcripts. The trainer's ICM and bounty maths was retuned to match these lessons.</p></section>`;
  return h;
}
function initNotes(){
  const root = $('learn'); if (!root) return;
  root.addEventListener('click', e => {
    const s = e.target.closest('[data-nsec]'); if (s){ NT.sec = s.dataset.nsec; NT.q = ''; renderLearn(); return; }
    const d = e.target.closest('[data-ndrill]'); if (d){ setMode('trainer'); startPack('notes:' + d.dataset.ndrill); return; }
    const b = e.target.closest('[data-nt]'); if (!b) return;
    if (b.dataset.nt === 'toggle'){ NT.shown = !NT.shown; renderLearn(); }
    if (b.dataset.nt === 'retry'){ NT.err = ''; ensureNotes(true); renderLearn(); }
  });
  let tm = null;
  root.addEventListener('input', e => {
    if (e.target.id !== 'ntSearch') return;
    NT.q = e.target.value; clearTimeout(tm);
    tm = setTimeout(() => { const pos = e.target.selectionStart; renderLearn(); const el = $('ntSearch'); if (el){ el.focus(); try { el.setSelectionRange(pos, pos); } catch (x){} } }, 180);
  });
}
