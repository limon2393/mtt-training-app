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

## Solver baselines (Dec 2026)
- **Push/fold (3–25bb):** `js/data-nash.js` holds a chip-EV push/fold equilibrium for 8-max with a BB ante,
  solved offline by fictitious play (3,000 iterations; first-in jams from every seat and every heads-up call).
  First-in jams up to 10.5bb and heads-up calls of jams up to 16.5bb use it directly; the ICM risk premium and
  villain types are applied on top. The old single 5–10bb chart was far too tight at 5–7bb.
- **Postflop library:** `data/solver/*.json` are CFR solutions (open-source b-inary postflop-solver, used only
  offline to generate data) for common flops with this app's preflop ranges, 40bb, BB ante: flop c-bet,
  facing 33%/75% c-bets, and for three turn cards a separately re-solved turn subgame (barrel, river call).
  The **Solver spots** pack grades these by EV lost and shows the pool exploit for each hand.
- **Engine calibration:** the postflop model's c-bet frequency, OOP realisation penalty, raise frequency and
  turn barrel frequency were tuned against those solves; the remaining gaps are deliberate pool exploits
  (defend a little more vs small c-bets, fold more vs big river bets).

## ICM rework + course notes (Dec 2026)
- **Every stage past the early levels now uses real ICM for all-ins** (first-in jams up to 12.5bb, calling jams, calling re-jams, and re-jamming over an open up to ~22bb). Each stage has a payout model sized to the field: near bubble, money bubble (small / medium / huge field), just in the money, deep in the money, final table. Models were tuned so the answers match the course benchmarks (bubble call vs a jam at 10-20bb: JJ+ small field, QQ+ medium, KK+ huge field; PKO early BB vs SB jam ≈ 50%; PKO final table TT+/AQs).
- **Push solver**: every player behind gets their own stack (who covers whom matters), ranges settle by fictitious play; first-in jammers you face also get an ICM jam range (blended with what players usually jam).
- **Re-steal solver** (new, `i_rest` drill): the opener's open range (wider for a big stack under ICM), their ICM calling range set against the re-jam range they expect, players still to act behind you, and a jam-vs-flat check that keeps the chart's flats when flatting is worth more. Fixes re-jams that were far too tight against wide big-stack opens, and first-in shoves that were too wide when stacks behind cover you.
- **ICM maths is ~20x faster** (forward Malmuth-Harville DP, typed equity loops), so a 50-hand simulator round builds instantly.
- **My course notes** (Learn page, owner account only): condensed study notes from the owner's course subscription, by topic, searchable, each with a "Drill this" button. Served by `api/notes.js` only to the owner's signed-in Supabase session; the notes file (`api/_course-notes.js`) is not a public route. Set `OWNER_EMAILS` in Vercel to change who can read them.

## RYE Course panel (Dec 2026)
- New **RYE Course** item in the side menu, visible only on the owner's account: Notes (13 topics, searchable), a 30-question concept **Quiz** (10 random per round, best score saved), **Drills** (course mix, bubble simulator, one drill per topic) and the **Course charts**.
- "RYE course" tips now appear beside answered trainer spots, in Spot review and under course charts, matched to the spot (stage, scenario, bounty, street). Owner only; loaded through `api/notes.js`.
- Engine: big blind defence at 10-15bb vs late min-raises widened (the short-stack fallacy lesson).

## Feature access (Dec 2026)
- The RYE Course panel, Learn (Zero to pro) and the Tournament simulator are **off by default** for everyone except the owner.
- Admin dashboard → Users → **Access**: tick RYE / Learn / Simulator per user. Stored in `profiles.features`, written only by the admin-only `admin_set_features` function (users can read but not change it). Run `supabase/features.sql` once in the Supabase SQL Editor to enable this.
- RYE course tips now also show in Learn units, built-in charts and the simulator round report.

## Pairrd update (Dec 2026)
- Built-in charts retuned at 50/30/15bb (20bb interpolated) toward the Raise Your Edge free tournament ranges: wider BB defence, SB limp strategy, more flats, fewer folds vs 3-bets, min-raise as the default open at 15bb, wider jam calls. 100bb unchanged.
- **RYE free ranges** (224 charts, RYE access only): third chart set in Charts, a trainer pack, and a link in the RYE panel. Data lives in `api/_rye-free.js`, served by `api/ryefree.js` after the same access check as the notes (`api/_rye-auth.js`).
- New trainer modes: **Daily drill** (same 20 spots for everyone each day, first run is your score, daily streak), **Streak** (until your first mistake), **Rush** (3 minutes, mistakes cost 10s). Home shows them plus leaks grouped by spot.
- **Today's mindset**: seven discipline tips a day on Home (`js/tips.js`).

## Hand-by-hand review (Dec 2026)
- My hands → after Analyze, **Every hand** lists each hand (filter: hands you played, mistakes, all; by tournament). Open one to replay it street by street: what you did at each decision, the recommended play with size and frequency, your equity, the price and why.
- Sources: preflop charts; equity vs a modelled jam range for later all-ins; rules of thumb for cold 4-bet / limp-raise spots; postflop, both ranges are walked through the real action with the postflop engine (multiway spots tightened for the extra players).
- Hands are kept on the device in IndexedDB so past sessions can be replayed; drills from your hands show what you played in the real hand.
