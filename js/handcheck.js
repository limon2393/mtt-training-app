/* ---------- hand check: screenshot review via /api/analyze (Gemini) ---------- */
const RV = {img:null, mime:null, preview:null, busy:false, res:null, model:null, err:null, stage:(store.reviewStage || 'mid')};
const RV_STREETS = ['preflop','flop','turn','river'];
const vColor = v => (VERDICT[v] || VERDICT.good).color;
const vLabel = v => (VERDICT[v] || {label:v}).label;
const cardOk = c => /^[AKQJT2-9][shdc]$/.test(c);
function normCard(c){
  c = String(c || '').trim().replace(/^10/, 'T').replace(/[♠]/, 's').replace(/[♥]/, 'h').replace(/[♦]/, 'd').replace(/[♣]/, 'c');
  return c.length === 2 ? c[0].toUpperCase() + c[1].toLowerCase() : '';
}
function miniCard(c){ c = normCard(c); return cardOk(c) ? `<span class="mc" style="background:${SUIT_BG[c[1]]}">${c[0]}${SUIT[c[1]]}</span>` : `<span class="mc" style="background:var(--muted)">?</span>`; }

// downscale big screenshots so they upload fast and stay under the size limit
function loadImage(file){
  return new Promise((ok, bad) => {
    if (!file || !/^image\//.test(file.type)) return bad(new Error('Pick an image file (PNG, JPG or WebP).'));
    const url = URL.createObjectURL(file); const im = new Image();
    im.onload = () => {
      const max = 2000, sc = Math.min(1, max / Math.max(im.width, im.height));
      const small = file.size < 1.5e6 && sc === 1 && /png|jpe?g|webp/.test(file.type);
      let dataUrl, mime;
      if (small){
        const fr = new FileReader();
        fr.onload = () => { URL.revokeObjectURL(url); ok({dataUrl:fr.result, mime:file.type === 'image/jpg' ? 'image/jpeg' : file.type}); };
        fr.onerror = () => bad(new Error('Could not read the file.'));
        fr.readAsDataURL(file); return;
      }
      const cv = document.createElement('canvas'); cv.width = Math.round(im.width * sc); cv.height = Math.round(im.height * sc);
      cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
      dataUrl = cv.toDataURL('image/jpeg', 0.9); mime = 'image/jpeg';
      URL.revokeObjectURL(url); ok({dataUrl, mime});
    };
    im.onerror = () => { URL.revokeObjectURL(url); bad(new Error('Could not open that image.')); };
    im.src = url;
  });
}
async function setReviewImage(file){
  try {
    const {dataUrl, mime} = await loadImage(file);
    RV.preview = dataUrl; RV.mime = mime; RV.img = dataUrl.split(',')[1]; RV.err = null;
  } catch (e){ RV.err = e.message; }
  renderReviewInput(); renderReviewOut();
}

/* ---- map the AI reading onto the app's own preflop engine ---- */
function chartCheck(R, stage){
  const hero = R.heroPos, S0 = +R.heroStackBB;
  if (!POS.includes(hero) || !(S0 > 0)) return null;
  const cards = (R.heroCards || []).map(normCard);
  if (cards.length !== 2 || !cards.every(cardOk)) return null;
  const hp = parseHand(cards.join('')); if (!hp) return null;
  const pre = (R.streets || []).find(x => x.street === 'preflop'); if (!pre) return null;
  const acts = (pre.actions || []).filter(a => POS.includes(a.pos));
  const hi = acts.findIndex(a => a.hero || a.pos === hero); if (hi < 0) return null;
  const prior = acts.slice(0, hi).filter(a => a.act !== 'fold' && a.act !== 'check');
  const ha = acts[hi];
  const eff = Math.min(S0, +R.effStackBB > 0 ? +R.effStackBB : S0);
  const sp = {stage:stage || RV.stage, stack:r1(S0), avg:r1(S0), hero};
  if (R.others && R.others.length){ sp.ctx = {others:R.others}; sp.avg = r1([S0, ...R.others].reduce((a, b) => a + b, 0) / (R.others.length + 1)); }
  const aggr = prior.filter(a => a.act === 'raise' || a.act === 'allin' || a.act === 'bet');
  const isAllin = a => a.act === 'allin' || (+a.toBB > 0 && +a.toBB >= 0.85 * eff);
  const limps = prior.filter(a => a.act === 'limp' || a.act === 'call');
  let label;
  if (!aggr.length && !limps.length){ if (hero === 'BB') return null; sp.scen = 'rfi'; label = `${hero} first in`; }
  else if (!aggr.length){ sp.scen = 'limp'; sp.vill = limps[0].pos; sp.limpers = Math.min(3, limps.length); sp.vstack = r1(eff); label = `${hero} vs limp`; }
  else if (aggr.length === 1){
    const r = aggr[0]; const ri = prior.indexOf(r);
    const callers = prior.slice(ri + 1).filter(a => a.act === 'call').length;
    if (prior.slice(0, ri).some(a => a.act === 'limp' || a.act === 'call')) return null; // limp-raise spots are outside the engine
    sp.vill = r.pos; sp.vstack = r1(eff); sp.callers = Math.min(2, callers);
    if (isAllin(r)){ sp.scen = 'jam'; sp.jam = r1(Math.min(+r.toBB || eff, S0 * 10)); label = `${hero} vs ${r.pos} all-in`; }
    else { sp.scen = 'open'; sp.open = +r.toBB > 1 ? r1(+r.toBB) : 2.2; label = `${hero} vs ${r.pos} open`; }
  } else return null;
  if (POS.indexOf(sp.vill) >= POS.indexOf(hero)) return null;
  // what did hero do?
  const heroKey = (scen, a) => {
    if (a.act === 'fold') return 'fold';
    if (a.act === 'check') return 'check';
    if (a.act === 'limp') return scen === 'rfi' ? 'limp' : 'call';
    if (a.act === 'call') return scen === 'rfi' ? 'limp' : 'call';   // completing the small blind first in is a limp
    if (isAllin(a)) return 'jam';
    return scen === 'open' ? '3b' : 'raise';
  };
  let key = heroKey(sp.scen, ha);
  let b; try { b = built({tid:'hh', ...sp}); } catch (e){ return null; }
  const keys = b.actions.map(a => a.k);
  if (key === 'jam' && !keys.includes('jam') && keys.includes('3b')) key = '3b';
  if (key === '3b' && !keys.includes('3b') && keys.includes('jam')) key = 'jam';
  if (key === 'raise' && !keys.includes('raise') && keys.includes('jam')) key = 'jam';
  const e = b.strat[hp.hand];
  const f = e && e.f ? e.f : {fold:1};
  const g = grade(f, key);
  const best = Object.keys(f).filter(k => f[k] > 0).sort((x, y) => f[y] - f[x]);
  const lbl = k => (b.actions.find(a => a.k === k) || {}).label || (ACT[k] || {label:k}).label;
  const lblS = k => { const a = b.actions.find(x => x.k === k) || {}; return lbl(k) + (a.size && k !== 'fold' && k !== 'check' ? ' ' + String(a.size).replace(/^to /, '') : ''); };
  return {sp, hand:hp.hand, suits:hp.suits, label, played:lbl(key), playedKey:key, best:best.map(k => `${lblS(k)} ${Math.round(f[k] * 100)}%`).join(' / '), topLabel:lblS(best[0]), verdict:g.verdict, score:g.score, lesson:b.lesson, cat:catOf(sp, b)};
}
function openInSpotReview(c){
  const sp = c.sp;
  G.threeb = sp.threeb || null; G.jam = sp.jam || null; G.vstack = sp.vstack || null; G.callers = sp.callers || 0;
  if (sp.prof) G.prof = sp.prof;
  Object.assign(G, {street:'pre', stage:sp.stage, stack:sp.stack, avg:sp.avg, hero:sp.hero, scen:sp.scen, hand:c.hand, suits:c.suits || null});
  if (sp.vill) G.vill = sp.vill;
  if (sp.vstack) G.vstack = sp.vstack;
  if (sp.open) G.open = sp.open;
  if (sp.limpers) G.limpers = sp.limpers;
  if (sp.callers != null) G.callers = sp.callers;
  if (sp.jam) G.jam = sp.jam;
  const hin = $('gHand'); if (hin) hin.value = c.hand;
  setMode('guide');
}

/* ---- rendering ---- */
function renderReviewInput(){
  const d = $('rDrop');
  d.innerHTML = RV.preview
    ? `<img src="${RV.preview}" alt="Your screenshot"><button class="x" id="rClear" aria-label="Remove image">✕</button>`
    : `<div><b>Tap to choose a screenshot</b><span>or drop / paste it here (Ctrl+V)</span></div>`;
  const x = $('rClear'); if (x) x.onclick = ev => { ev.stopPropagation(); RV.img = RV.preview = null; renderReviewInput(); };
  $('rStage').innerHTML = Object.entries(STAGES).map(([k, v]) => `<button data-rs="${k}" aria-pressed="${RV.stage === k}">${v.label}</button>`).join('');
  const go = $('rGo'); go.disabled = !RV.img || RV.busy; go.textContent = RV.busy ? 'Analyzing…' : 'Analyze hand';
  const rec = store.reviews || [];
  $('rRecentBox').innerHTML = rec.length ? `<p class="kicker" style="margin-bottom:6px">Recent checks</p><ul class="r-recent">${rec.map((r, i) =>
    `<li><button data-ri="${i}">${(r.result.heroCards || []).map(miniCard).join('')}<span>${esc(r.result.heroPos || '?')} · ${esc((r.result.summary || '').slice(0, 38))}${(r.result.summary || '').length > 38 ? '…' : ''}</span><small>${esc(r.when)}</small></button></li>`).join('')}</ul>` : '';
}
function renderReviewOut(){
  const out = $('rOut');
  if (RV.busy){ out.innerHTML = `<section class="panel"><div class="r-load"><i class="spin"></i>Reading the hand… this takes 5–20 seconds.</div></section>`; return; }
  if (RV.err){ out.innerHTML = `<section class="panel"><h2>Couldn't check this hand</h2><p class="warn" style="margin-top:8px">${esc(RV.err)}</p>${RV.img ? '<button class="btn primary" id="rRetry" style="margin-top:12px">Try again</button>' : ''}</section>`; const rt = $('rRetry'); if (rt) rt.onclick = analyzeHand; return; }
  const R = RV.res;
  if (!R){
    out.innerHTML = `<section class="panel"><h2>How it works</h2><div class="why" style="margin-top:10px">
      <p>1. Screenshot a finished hand: the table, the replayer or the hand history.</p>
      <p>2. Upload it and tap <b>Analyze hand</b>.</p>
      <p>3. You get each decision graded, the better play, and lessons for next time.</p>
      <p class="muted">The preflop decision is also checked against this app's charts.</p></div></section>`;
    return;
  }
  if (R.readable === false){ out.innerHTML = `<section class="panel"><h2>Couldn't read this image</h2><p class="warn" style="margin-top:8px">${esc(R.problem || 'Try a clearer screenshot of the whole table or hand history.')}</p></section>`; return; }
  const cards = (R.heroCards || []).map(normCard);
  const cardsH = cards.length === 2 && cards.every(cardOk) ? cards.map(c => cardHTML(c[0], c[1])).join('') : '';
  const decs = R.decisions || [];
  const worst = ['mistake','inaccuracy','good','best'].find(v => decs.some(d => d.verdict === v)) || 'good';
  const meta = [
    R.heroPos && `<span>Seat <b>${esc(R.heroPos)}</b></span>`,
    +R.heroStackBB > 0 && `<span>Stack <b>${r1(+R.heroStackBB)}bb</b></span>`,
    +R.effStackBB > 0 && `<span>Effective <b>${r1(+R.effStackBB)}bb</b></span>`,
    R.blinds && `<span>Blinds <b>${esc(R.blinds)}</b></span>`,
    R.players && `<span><b>${+R.players}</b> players</span>`
  ].filter(Boolean).join('');
  const board = (R.board || []).map(normCard).filter(cardOk);
  let h = `<section class="panel"><div class="r-hand">${cardsH ? `<div class="handbox">${cardsH}</div>` : ''}<div style="min-width:0">
      <div class="r-meta">${meta}</div>${board.length ? `<div class="boardrow" style="margin-top:8px">${board.map(miniCard).join('')}</div>` : ''}</div></div>
    <p class="r-sum" style="color:${vColor(worst)}">${esc(R.summary || '')}</p></section>`;
  if (decs.length) h += `<section class="panel"><h2 style="margin-bottom:6px">Your decisions</h2>${decs.map(d => {
      const same = String(d.better || '').trim().toLowerCase() === String(d.played || '').trim().toLowerCase();
      return `<div class="r-dec"><span class="pill" style="--vc:${vColor(d.verdict)}">${esc(vLabel(d.verdict))}</span>
        <div><div class="st">${esc(d.street || '')}${d.spot ? ' · ' + esc(d.spot) : ''}</div>
        <div class="pl">${same || d.verdict === 'best' ? `<b>${esc(d.played)}</b>` : `<s>${esc(d.played)}</s> → <b>${esc(d.better)}</b>`}</div></div>
        <p class="wy">${esc(d.why || '')}</p></div>`; }).join('')}</section>`;
  const cc = chartCheck(R);
  if (cc) h += `<section class="panel"><p class="kicker">Chart check · preflop</p><div class="r-chart" style="margin-top:8px">
      <span class="pill" style="--vc:${vColor(cc.verdict)}">${esc(vLabel(cc.verdict))}</span>
      <span>${esc(cc.label)}, ${esc(cc.hand)}: you <b>${esc(cc.played)}</b>. Chart: <b>${esc(cc.best)}</b></span>
      <button class="btn ghost" id="rOpenSpot">Open in Spot review</button></div>
      <p class="hint" style="margin-top:8px">${esc(cc.lesson)}</p></section>`;
  if ((R.lessons || []).length) h += `<section class="panel"><h2 style="margin-bottom:10px">For next time</h2><ul class="r-lessons">${R.lessons.map(l => `<li>${esc(l)}</li>`).join('')}</ul></section>`;
  const streets = (R.streets || []).filter(s => (s.actions || []).length);
  if (streets.length) h += `<section class="panel"><p class="kicker" style="margin-bottom:8px">What the AI read</p><div class="r-line">${streets.map(s =>
      `<div><b>${esc(s.street)}</b> ${s.actions.map(a => `${a.hero || a.pos === R.heroPos ? '<b>' : ''}${esc(a.pos)} ${esc(a.act)}${+a.toBB > 0 ? ' ' + r1(+a.toBB) : ''}${a.hero || a.pos === R.heroPos ? '</b>' : ''}`).join(', ')}</div>`).join('')}</div>
      <p class="hint" style="margin-top:10px">Reading: ${esc(R.confidence || '?')} confidence${(R.unclear || []).length ? ` · unclear: ${esc(R.unclear.join(', '))}` : ''}. If it misread something, add it in the notes box and analyze again.</p></section>`;
  out.innerHTML = h;
  const ob = $('rOpenSpot'); if (ob) ob.onclick = () => openInSpotReview(cc);
}
function setSub(v){
  store.rsub = v === 'shot' ? 'shot' : 'hh'; save();
  $('review').dataset.sub = store.rsub;
  document.querySelectorAll('#review .subtabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.sub === store.rsub)));
  if (store.rsub === 'hh') renderHH(); else { renderReviewInput(); renderReviewOut(); }
}
function renderReview(){ setSub(store.rsub || 'hh'); }

async function analyzeHand(){
  if (!RV.img || RV.busy) return;
  RV.busy = true; RV.err = null; RV.res = null; renderReview();
  const ctx = [`Stage: ${STAGES[RV.stage].label}`, $('rCtx').value.trim()].filter(Boolean).join('. ');
  try {
    const headers = {'content-type':'application/json'};
    if (typeof AUTH !== 'undefined' && AUTH.sb){ const {data} = await AUTH.sb.auth.getSession(); if (data.session) headers.authorization = 'Bearer ' + data.session.access_token; }
    const r = await fetch('/api/analyze', {method:'POST', headers, body:JSON.stringify({image:RV.img, mime:RV.mime, context:ctx})});
    let data = null; try { data = await r.json(); } catch (e){}
    if (!r.ok || !data || !data.result) throw new Error((data && data.error) || (r.status === 404 ? 'The analysis service is not deployed yet (api/analyze.js missing).' : r.status === 504 ? 'The server timed out. Tap Analyze again; if it keeps happening, crop the screenshot.' : r.status === 503 ? "Google's free AI is busy right now. Wait a minute and try again." : `Server error (${r.status}).`));
    RV.res = data.result; RV.model = data.model;
    if (RV.res.readable !== false){
      const d = new Date();
      store.reviews = [{when:`${d.getDate()}/${d.getMonth() + 1} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, result:RV.res}, ...(store.reviews || [])].slice(0, 8);
      save();
    }
  } catch (e){ RV.err = e.message === 'Failed to fetch' ? 'No connection to the server. Check your internet and try again.' : e.message; }
  RV.busy = false; renderReview();
}
function initReview(){
  $('tabReview').onclick = () => setMode('review');
  document.querySelector('#review .subtabs').addEventListener('click', e => { const b = e.target.closest('[data-sub]'); if (b) setSub(b.dataset.sub); });
  const file = $('rFile'), drop = $('rDrop');
  drop.addEventListener('click', () => file.click());
  drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); file.click(); } });
  file.addEventListener('change', () => { if (file.files[0]) setReviewImage(file.files[0]); file.value = ''; });
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) setReviewImage(f); });
  document.addEventListener('paste', e => {
    if (store.mode !== 'review') return;
    const it = [...(e.clipboardData || {}).items || []].find(i => i.type.startsWith('image/'));
    if (it){ e.preventDefault(); setReviewImage(it.getAsFile()); }
  });
  $('rStage').addEventListener('click', e => { const b = e.target.closest('[data-rs]'); if (!b) return; RV.stage = b.dataset.rs; store.reviewStage = RV.stage; save(); renderReview(); });
  $('rGo').onclick = analyzeHand;
  $('rRecentBox').addEventListener('click', e => { const b = e.target.closest('[data-ri]'); if (!b) return; RV.res = store.reviews[+b.dataset.ri].result; RV.err = null; renderReviewOut(); $('rOut').scrollIntoView({behavior:'smooth', block:'start'}); });
}

