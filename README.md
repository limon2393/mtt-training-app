# Poker MTT Trainer

A free, exploit-first training app for micro and low-stakes tournament players: from zero to pro.

## What's inside
- **Home**: your progress dashboard: spots, average score, streak, daily goal, units passed, leaks due, a 14-day practice chart and every skill rating.
- **Settings**: timer, chart set, daily goal, theme, card colours, start page, side menu, backup/restore and reset.
- **Learn**: a 7-level, 22-unit path (short stacks → defending → aggression → player types → postflop → ICM & bounties → pro exam). Each unit has a short lesson and a drill with a pass mark. Daily goal, streak, per-skill ratings and a spaced-repetition **leak queue** (missed spots come back after 1, 3, 7 and 21 days).
- **Trainer**: 10-spot packs, including Exploit lab (fish / nit / maniac / reg), ICM & bounties, and Fix my leaks.
- **Charts**: exploit chart book at six stack depths (100bb to 5bb), including the facing-a-3-bet charts.
- **Spot review**: any preflop or postflop spot, with villain type, ICM payouts and PKO bounty inputs. All-in calls and short-stack jams are solved exactly (preflop equity table + Malmuth-Harville ICM + bounty value).
- **My hands → Session review** (post-session coach): import GGPoker PokerCraft / PokerStars tournament hand histories (.txt or .zip). Every preflop decision the charts cover is graded, plus heads-up postflop decisions (flop c-bet, facing a c-bet incl. check-raises, turn barrel, river call) through the postflop engine, with a you-vs-charts frequency panel; the costliest ones are ranked in big blinds (exact chipEV for all-in calls and short-stack jams, an estimate otherwise); misses join the leak queue; each session is saved to a history with a trend chart. In Chrome/Edge you can link your PokerCraft download folder so new files are picked up when you open the page. Runs in the browser, nothing uploaded. A screenshot tab checks a single hand with AI.
- **Tournament simulator** (Trainer): rounds of 50, 75 or 100 hands in one tournament situation: stage (early, near bubble, bubble, in the money, Day 2, final table), entrants and players left, format (NLH, PKO, Mystery bounty), stack buckets (5-10 … 50+bb) and field type. Hands are dealt preflop to river and graded with a stack- and stage-dependent risk premium, bounty coverage (negative risk premium), exact ICM/bounty maths for all-ins, and villain types from the chosen field. End-of-round report by street and spot, with a trend per setup.
- **Check-raise lab**: big blind vs flop c-bets, dealt toward hands that should check-raise.
- **Pre-session warm-up** (Home): 12 spots from due leaks, last session's costliest hands and your weakest skills.

## Files
```
index.html            page shell
css/app.css           styles
js/core.js            constants, RNG, range model
js/data-book.js       exploit chart book
js/data-course.js     course charts (private study copy)
js/data-eq169.js      preflop all-in equity table, 169x169 (generated)
js/engine-pre.js      preflop engine
js/engine-post.js     postflop engine + hand evaluator
js/icm.js             ICM, bounties, exact all-in decisions
js/profiles.js        villain profiles (exploit layer)
js/trainer.js         trainer UI
js/guide.js           Spot review UI
js/charts.js          Charts UI
js/settings.js        settings, keys
js/handcheck.js       screenshot hand check
js/templates-extra.js extra drill types
js/progress.js        skills, leak queue, daily goal
js/path.js            Learn tab and the zero-to-pro path
js/hhimport.js        hand-history import and leak report
js/home.js            Home dashboard
js/shell.js           side menu, Settings page
js/auth.js            Google sign-in, cloud progress sync
js/config.js          Supabase keys (empty = no sign-in)
js/admin.js           admin dashboard (admin.html)
js/main.js            start-up
api/analyze.js        Vercel function for screenshot hand check (Gemini)
vercel.json           function time limit
```
No build step: Vercel serves the files as they are.

## Screenshot hand check setup (free)
1. Get a free API key at https://aistudio.google.com/apikey.
2. Vercel → project → Settings → Environment Variables → add `GEMINI_API_KEY`.
3. Redeploy.

Optional `GEMINI_MODEL` pins one model. Free-tier limits apply; Google may use free-tier inputs to improve its models.

## Notes
Charts and models are exploit-leaning estimates for micro/low-stakes pools, not solver output.
Study between sessions only: GGPoker bans charts and assistance tools while playing.

## Range audit (Dec 2026)
Charts were checked against published solver benchmarks for 8-max big-blind-ante MTTs and pool data.
Big blind defence, small-blind and in-position continues, mid/deep opens and short-stack calls were
tighter than both, so `WIDEN` in `js/data-book.js` sets floors (share of hands played). River calls now
assume the pool under-bluffs big river bets, and flop c-bet sizing goes small on dry boards.
