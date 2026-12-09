// Vercel serverless function: reads a poker hand screenshot with Google Gemini
// (free tier) and returns a structured review as JSON.
// Setup: add GEMINI_API_KEY in Vercel -> Project -> Settings -> Environment Variables.
// Optional: GEMINI_MODEL to pin a model (otherwise the list below is tried in order).
// Each attempt gets its own time limit so the whole call finishes inside 60 seconds.

const MODELS = (process.env.GEMINI_MODEL || 'gemini-3.8-flash,gemini-3.6-flash,gemini-3.5-flash-lite,gemini-2.5-flash')
  .split(',').map(s => s.trim()).filter(Boolean);
const BUDGET_MS = 50_000;   // stay under Vercel's 60s limit
const PER_CALL_MS = 28_000; // one slow model can't eat the whole budget
const MAX_B64 = 4_000_000; // ~3MB image; Vercel's request limit is 4.5MB
const POSITIONS = ['UTG', 'UTG1', 'UTG2', 'HJ', 'CO', 'BU', 'SB', 'BB'];
const VERDICTS = ['best', 'good', 'inaccuracy', 'mistake'];

const S = (description, extra = {}) => ({ type: 'STRING', description, ...extra });
const N = description => ({ type: 'NUMBER', description });
const SCHEMA = {
  type: 'OBJECT',
  properties: {
    readable: { type: 'BOOLEAN', description: 'false if the image is not a poker hand or is too unclear to read' },
    problem: S('If not readable, one short sentence saying why'),
    site: S('Poker site or client if recognisable, else empty'),
    blinds: S('Blinds and ante as shown, e.g. "200/400 (50)"'),
    players: { type: 'INTEGER', description: 'Players dealt in' },
    heroPos: S('Hero seat', { enum: POSITIONS }),
    heroCards: { type: 'ARRAY', items: S('Card like "Ah", "Td"'), description: "Hero's two hole cards" },
    heroStackBB: N('Hero stack in big blinds at the start of the hand'),
    effStackBB: N('Effective stack in big blinds vs the main opponent'),
    board: { type: 'ARRAY', items: S('Card like "Ks"'), description: 'Board cards read LEFT TO RIGHT exactly as shown: [flop1, flop2, flop3, turn, river]. Empty if no flop.' },
    streets: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          street: S('Street', { enum: ['preflop', 'flop', 'turn', 'river'] }),
          potBB: N('Pot in bb at the start of this street'),
          actions: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                pos: S('Seat', { enum: POSITIONS }),
                act: S('Action', { enum: ['fold', 'check', 'call', 'limp', 'raise', 'bet', 'allin'] }),
                toBB: N('Total amount put in on this street in bb (raise-to / bet size), 0 for fold/check'),
                hero: { type: 'BOOLEAN' }
              },
              required: ['pos', 'act']
            }
          }
        },
        required: ['street', 'actions']
      }
    },
    decisions: {
      type: 'ARRAY',
      description: "One entry per hero decision, in order",
      items: {
        type: 'OBJECT',
        properties: {
          street: S('Street', { enum: ['preflop', 'flop', 'turn', 'river'] }),
          spot: S('The situation in under 10 words'),
          played: S('What hero did, under 6 words'),
          better: S('Best play, under 6 words (same as played if correct)'),
          verdict: S('Grade', { enum: VERDICTS }),
          why: S('Reason in one short sentence, max 20 words')
        },
        required: ['street', 'played', 'better', 'verdict', 'why']
      }
    },
    summary: S('Overall verdict in one sentence, max 20 words'),
    lessons: { type: 'ARRAY', items: S('A short rule for next time, max 15 words'), description: '1 to 3 lessons' },
    confidence: S('How sure you are of the reading', { enum: ['high', 'medium', 'low'] }),
    unclear: { type: 'ARRAY', items: S('Something you could not read, few words') }
  },
  required: ['readable', 'decisions', 'summary', 'lessons', 'confidence']
};

function prompt(ctx) {
  return `You are a poker MTT coach for micro and low stakes. The image is a screenshot of a finished No-Limit Hold'em tournament hand (a table, a replayer, or a text hand history).

1. Read it carefully: hero's cards, positions, stacks, blinds/ante, every action and the board. Convert all amounts to big blinds.
2. Board order: community cards are always dealt and shown LEFT TO RIGHT. The three leftmost cards are the flop, the 4th card from the left is the turn, the 5th (rightmost) is the river. Never read the board right to left. If the image also shows cards per street (e.g. Flop / Turn / River columns in a replayer or hand history), use those to confirm which card came on which street.
3. Name seats by distance from the button, using only: BU, CO, HJ, UTG2, UTG1, UTG, plus SB and BB. Example: at 6-handed the first seat is UTG2; at 9-handed the seat after UTG is UTG1, then UTG2.
4. Grade every hero decision against sound micro-stakes MTT strategy (chipEV early, ICM pressure near the bubble and at final tables; the pool calls too much preflop, under-bluffs big river bets, and jams tight).
   best = top play, good = fine alternative, inaccuracy = small leak, mistake = clear error.
5. Be very brief. Plain words, no jargon walls.
6. If you cannot read something, say so in "unclear" and lower confidence. Never invent cards. If it is not a poker hand, set readable=false.
${ctx ? `\nExtra context from the player (trust it over guesses): ${ctx}` : ''}`;
}

async function callGemini(model, key, body, ms) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), ms);
  let r;
  try {
    r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
      signal: ac.signal
    });
  } finally { clearTimeout(timer); }
  const text = await r.text();
  let data = null; try { data = JSON.parse(text); } catch (e) {}
  return { status: r.status, data, text };
}

function readJSON(data) {
  const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts || [];
  const txt = parts.filter(p => !p.thought && typeof p.text === 'string').map(p => p.text).join('').trim();
  if (!txt) return null;
  try { return JSON.parse(txt.replace(/^```(?:json)?\s*|\s*```$/g, '')); } catch (e) { return null; }
}

async function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  // when accounts are set up, only signed-in users may use the AI (protects your free quota)
  const SB_URL = process.env.SUPABASE_URL, SB_KEY = process.env.SUPABASE_ANON_KEY;
  if (SB_URL && SB_KEY){
    const tok = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!tok) return res.status(401).json({ error: 'Please sign in to use the screenshot check.' });
    try {
      const u = await fetch(SB_URL.replace(/\/$/, '') + '/auth/v1/user', { headers: { apikey: SB_KEY, authorization: 'Bearer ' + tok } });
      if (u.status !== 200) return res.status(401).json({ error: 'Your sign-in has expired. Reload the app and try again.' });
    } catch (e) { return res.status(502).json({ error: 'Could not check your sign-in. Try again.' }); }
  }
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: 'Screenshot review is not set up yet: add GEMINI_API_KEY in Vercel settings and redeploy.' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = null; } }
  const { image, mime, context } = body || {};
  const m = String(mime || '').toLowerCase();
  if (!image || typeof image !== 'string') return res.status(400).json({ error: 'No image received.' });
  if (!/^image\/(png|jpe?g|webp)$/.test(m)) return res.status(400).json({ error: 'Use a PNG, JPG or WebP image.' });
  if (image.length > MAX_B64) return res.status(413).json({ error: 'Image too large. Try a smaller screenshot.' });
  if (!/^[A-Za-z0-9+/=]+$/.test(image.slice(0, 200))) return res.status(400).json({ error: 'Image data is not valid.' });
  const ctx = String(context || '').slice(0, 400).replace(/[\u0000-\u001f]/g, ' ');

  const gBody = {
    contents: [{ role: 'user', parts: [{ text: prompt(ctx) }, { inline_data: { mime_type: m === 'image/jpg' ? 'image/jpeg' : m, data: image } }] }],
    generationConfig: { temperature: 0.2, responseMimeType: 'application/json', responseSchema: SCHEMA, maxOutputTokens: 4096, thinkingConfig: { thinkingLevel: 'low' } }
  };

  const t0 = Date.now();
  let lastErr = 'The AI service did not answer.', lastStatus = 502;
  for (const model of MODELS) {
    const left = BUDGET_MS - (Date.now() - t0);
    if (left < 6000) break;
    let r;
    try { r = await callGemini(model, key, gBody, Math.min(PER_CALL_MS, left)); }
    catch (e) {
      if (e.name === 'AbortError') { lastErr = 'The AI took too long. Try again, or crop the screenshot to the table and action.'; lastStatus = 504; }
      else lastErr = 'Could not reach the AI service.';
      continue;
    }
    // older/other models may not accept the thinking setting: retry once without it
    if (r.status === 400 && /thinking/i.test(r.text) && gBody.generationConfig.thinkingConfig) {
      delete gBody.generationConfig.thinkingConfig;
      const left2 = BUDGET_MS - (Date.now() - t0);
      if (left2 < 6000) break;
      try { r = await callGemini(model, key, gBody, Math.min(PER_CALL_MS, left2)); }
      catch (e) { lastErr = e.name === 'AbortError' ? 'The AI took too long. Try again.' : 'Could not reach the AI service.'; lastStatus = e.name === 'AbortError' ? 504 : 502; continue; }
    }
    if (r.status === 200) {
      const out = readJSON(r.data);
      if (out) return res.status(200).json({ model, result: out });
      const reason = r.data && r.data.candidates && r.data.candidates[0] && r.data.candidates[0].finishReason;
      lastErr = reason === 'SAFETY' ? 'The AI declined to read this image.' : 'The AI reply could not be read. Try again.';
      lastStatus = 502; continue;
    }
    if (r.status === 404 || r.status === 400 && /model/i.test(r.text)) continue; // model not available: try next
    if (r.status === 429) { lastErr = 'Free AI limit reached for now. Wait a minute (or until tomorrow) and try again.'; lastStatus = 429; continue; }
    if (r.status === 401 || r.status === 403) return res.status(500).json({ error: 'The Gemini API key was rejected. Check GEMINI_API_KEY in Vercel.' });
    if (r.status === 503 || r.status === 500) {
      // Google says the model is busy: wait a moment and retry the same model once, then move on
      lastErr = "Google's free AI is busy right now. Wait a minute and tap Analyze again."; lastStatus = 503;
      const left3 = BUDGET_MS - (Date.now() - t0);
      if (left3 > 12000) {
        await new Promise(ok => setTimeout(ok, 1500));
        try {
          const r2 = await callGemini(model, key, gBody, Math.min(PER_CALL_MS, left3 - 1500));
          if (r2.status === 200) { const out = readJSON(r2.data); if (out) return res.status(200).json({ model, result: out }); }
        } catch (e) {}
      }
      continue;
    }
    lastErr = `AI service error (${r.status}). Try again.`; lastStatus = 502;
  }
  return res.status(lastStatus).json({ error: lastErr });
}

module.exports = handler;
