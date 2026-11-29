# Poker MTT Trainer

Preflop/postflop trainer, charts, spot review and screenshot hand check for micro and low-stakes MTTs.

## Files
- `index.html`: the whole app
- `api/analyze.js`: Vercel function for **Hand check** (reads a screenshot with Google Gemini)
- `vercel.json`: gives the function up to 60 s

## Hand check setup (free)
1. Get a free API key at https://aistudio.google.com/apikey (sign in with Google, then "Create API key").
2. Vercel → your project → Settings → Environment Variables → add `GEMINI_API_KEY` = your key (all environments).
3. Redeploy (Deployments → ⋯ → Redeploy). That's it.

Optional: set `GEMINI_MODEL` (for example `gemini-3.5-flash-lite`) to pin one model. By default the function tries
`gemini-3.8-flash`, then `gemini-3.6-flash`, `gemini-3.5-flash-lite`, then `gemini-2.5-flash`.

Free-tier notes: requests per minute and per day are limited (the app shows a message when the limit is hit),
and Google may use free-tier inputs to improve its models. Use it for finished hands only: GGPoker bans
assistance tools while playing.
