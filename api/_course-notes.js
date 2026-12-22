// Private study notes, condensed in my own words from the owner's Raise Your Edge
// Tournament Masterclass subscription (video captions). Served only to the owner's
// signed-in account by api/notes.js — files starting with "_" are not public routes.
module.exports = {
  updated: '2026-12-22',
  source: 'Raise Your Edge — The Tournament Masterclass (owner subscription). Condensed study notes, not transcripts.',
  quiz: [
    { sec: 'bubble', q: 'Medium-field money bubble (~200 left), you have 15bb, shorter stacks at the table. MP jams 15bb. Which is closest to your calling range?', o: ['TT+, AQ+', 'QQ+ (QQ is about the line), AKs', 'Any pair, AJ+', '88+, AT+'], a: 1, e: 'Busting costs far more than doubling gains here. JJ and AKo are usually folds; QQ is the border.' },
    { sec: 'bubble', q: 'Same spot, but the field has thousands of players and the money is a long way from the big prizes. What happens to your calling range?', o: ['It gets wider: more money to win', 'It stays the same', 'It gets tighter: it plays like a satellite (sometimes even fold KK)', 'Call any pair to build a stack'], a: 2, e: 'In huge fields the next pay jumps are tiny, so doubling up is worth little and keeping your stack is worth a lot.' },
    { sec: 'bubble', q: 'Bubble: a big stack opens ~50% and only calls a re-jam with TT+/AQs/AKo. You have 12bb on the button. How wide can you re-jam?', o: ['Only premiums: JJ+ and AK', 'About TT+/AQ', 'Very wide — fold equity is huge', 'Never re-jam on the bubble'], a: 2, e: 'He folds over 90% of the time and you still have ~30-35% when called, so the re-jam prints. Re-jamming too tight vs chip leaders is the classic bubble leak.' },
    { sec: 'bubble', q: 'Against a tight bubble calling range (TT+, AQ+), which re-jam is better?', o: ['99', 'A9s', 'A5s', '88'], a: 2, e: 'A5s blocks AA and AK (his calls) and does not block his raise-fold 9x/8x hands. Small pairs make it more likely he has a calling hand.' },
    { sec: 'bubble', q: 'You are a big stack on the bubble and the big blind is also a big stack (40-50bb). Your opening range should be…', o: ['Wider than usual: everyone is scared', 'Somewhat tighter: the BB can 3-bet you', 'Exactly the chart', 'Any two'], a: 1, e: 'Open widest when the stacks behind you are medium and short; a big stack in the BB can apply pressure back.' },
    { sec: 'bubble', q: 'At a final table with 18bb you 3-bet A2o. A shorter-stack-rich table, you need 25% in chipEV and ~35% with ICM. He jams; you have ~28%. Correct play?', o: ['Call: you are committed', 'Fold: ICM says you are not committed', 'It depends on the bounty only', 'Call if you are on the button'], a: 1, e: '3-bet/fold works under ICM even at ~15-22bb: the risk premium raises the equity you need above what you have.' },
    { sec: 'pko', q: 'PKO, early levels. SB (0.6 starting stacks, one starting bounty) jams 20bb into your big blind. Roughly how wide should you call?', o: ['~15%', '~30%', '~50-60%', 'Any two'], a: 2, e: 'You risk about one starting stack to win a starting bounty: the bounty cuts the equity you need a lot. Non-KO you would call ~17%.' },
    { sec: 'pko', q: 'Two otherwise identical BTN jams of 20bb: in one the BTN has 1 starting stack + 1 bounty, in the other 2 starting stacks + 2 bounties. How do your calling ranges compare?', o: ['Twice as wide with two bounties', 'About the same', 'Tighter with two bounties', 'Call any two with two bounties'], a: 1, e: 'What matters is bounty compared with chips risked. Two for two is the same price as one for one.' },
    { sec: 'pko', q: 'PKO final table, you are the chip leader. Versus non-KO, how should your opening, 3-betting and calling change?', o: ['Tighter: you have the most to lose', 'About the same', 'Much wider: the bounty cuts your risk premium a lot', 'Only wider vs the second stack'], a: 2, e: 'The chip leader covers everyone, so bounties drop his ICM pressure sharply — open, 3-bet and call very wide.' },
    { sec: 'pko', q: 'PKO final table, a 2.5bb short stack. Compared with a normal final table, your strategy is…', o: ['Much wider: bounties everywhere', 'Basically the same ICM strategy: you cover nobody', 'Fold everything', 'Jam any two'], a: 1, e: 'A short stack cannot win bounties from stacks that cover it, so it plays standard ICM.' },
    { sec: 'open', q: 'You are in the CO. Which player matters most when you decide how wide to open?', o: ['The small blind', 'The button', 'UTG', 'The big blind only'], a: 1, e: 'Check the BTN first, then BB, then SB. A tight BTN lets you open much wider.' },
    { sec: 'open', q: 'Your BTN opens are about 45-50%. The BB is a super-nit and the SB is a normal player. How wide can you open?', o: ['Stay at 45-50%', 'About 60-70%', '30%', 'Any two'], a: 1, e: 'Late positions make the biggest adjustments: +10-30% against tight blinds.' },
    { sec: 'vsopen', q: 'A recreational opens from MP and you are in the HJ with KJs. Against a fish, how do you 3-bet?', o: ['Polarized: premiums plus suited connectors', 'Linear for value: KJs/KTs/QJs/KQo/suited aces', 'Never 3-bet a fish', 'Only AA/KK'], a: 1, e: 'Against fish 3-bet thin for value (isolation) and skip pure bluffs; they call with worse.' },
    { sec: 'vsopen', q: 'UTG opens 15%, MP calls. In the SB, which hand is a better bluff squeeze?', o: ['JTs', 'T9s', 'A4s', 'K7o'], a: 2, e: 'Low suited aces are not dominated by the caller\'s suited broadways (AJs, KQs, KJs) and still have equity; JTs/T9s are often dominated.' },
    { sec: 'vsopen', q: 'The flatter\'s VPIP-PFR gap is 12 (e.g. 30/18). How should you squeeze?', o: ['Add lots of bluffs', 'No bluffs; widen your value range and flat more', 'Never squeeze', 'Squeeze only AA'], a: 1, e: 'A gap of 10+ usually means a recreational: go for value, not bluffs.' },
    { sec: 'vsopen', q: 'At 25bb effective, BTN vs an MP open. Which hand is the worst flat?', o: ['KQs', 'AJs', '65s', 'QJs'], a: 2, e: 'Short stacks want broadway/high-card flats; small suited connectors need implied odds you do not have at 25bb.' },
    { sec: 'vs3b', q: '30bb, CO open, BTN 3-bets ~8% (with some bluffs). Which is the WORST 4-bet jam?', o: ['99', 'AQs', 'ATo', 'KQs'], a: 2, e: 'AJo/ATo are dominated by his calling range (AK, AQ, pairs); even K8s or KJo do better.' },
    { sec: 'vs3b', q: 'Which is a better cold 4-bet bluff vs a 5%+ MP 3-bettor at 100bb?', o: ['QJo', 'A5s', '76s', 'KJo'], a: 1, e: 'A5s blocks AA and AK; QJ blocks his bluffs (QJs, JTs, QTs) instead of his value.' },
    { sec: 'resteal', q: '30bb, CO opens and the BTN flats. In the SB with 96s, flatting is worth ~0.7bb; jamming ~1bb against realistic calling ranges. What do you do?', o: ['Flat', 'Jam', 'Fold', 'Min 3-bet'], a: 1, e: 'Compare EV: once the jam beats the flat (~1bb+), jam. Real openers raise-call far tighter than GTO and flatters rarely trap.' },
    { sec: 'bbdef', q: 'You have 11bb in the BB. The BTN min-raises. How wide should you defend compared with 35bb?', o: ['Much tighter: protect your stack', 'Roughly the same, maybe slightly tighter', 'Much wider', 'Only jam or fold'], a: 1, e: 'The short-stack fallacy: short stacks realise equity well (they can check-jam), so keep defending hands like 76o, 64s, Q8o.' },
    { sec: 'xr', q: 'CO opens, you defend the BB, flop Q93 rainbow, CO c-bets 1/3. You have Q6o. Best default?', o: ['Call', 'Check-raise for value', 'Fold', 'Check-raise as a bluff'], a: 1, e: 'Top pair has 70%+ against his continuing range (JJ, TT, KJ, KT, AJ...). Raise thin for value.' },
    { sec: 'xr', q: 'Same Q93 board. Which bottom-pair hand is the better protection raise?', o: ['K3o', 'A3o', '43s', 'J3s'], a: 2, e: 'Raise bottom pairs with a low kicker; with A/K/J kickers you block the hands you want to fold and can call down instead.' },
    { sec: 'xr', q: 'BB vs UTG c-bet on TT5 two-tone, ~25bb. Which is the better check-raise bluff?', o: ['K9o (no backdoors)', 'J9s with a backdoor flush draw', 'A2o', '43o'], a: 1, e: 'Pick bluffs that can keep barrelling many turns: straight and flush backdoors.' },
    { sec: 'short', q: 'BTN open vs BB, 18bb, flop J95 two-tone, BB checks. Which hand should you CHECK BACK?', o: ['K8o (overcard + backdoors)', '87s (double gutter)', 'QTs (open-ender)', 'AJ'], a: 1, e: 'Weak draws you cannot stack off with should be checked: bet-folding 87s wastes 8 outs. K8o loses little to a jam; QT dominates draws and can go broke.' },
    { sec: 'short', q: 'Short-stacked OOP as PFA, flop K85. With 98s (second pair, big gap to the top card), you should…', o: ['Check-call', 'Bet', 'Check-fold', 'Check-raise all-in'], a: 1, e: 'With a gap of 4+ ranks between the top and middle card, bet second pair: it denies many 6-outers.' },
    { sec: 'deep', q: 'You checked back the flop on K82 rainbow as the BTN; the BB checks the turn 7. Why is a delayed c-bet strong here?', o: ['The BB is always strong', 'The pool rarely leads after a check-back on dry boards, so their range is weak and folds K/Q-high', 'Because of ICM', 'It never is'], a: 1, e: 'Delayed c-bets attack a weak check-check range with no backdoors left.' },
    { sec: 'deep', q: 'River: you want a reg to fold top pair. Which size?', o: ['25% pot', '40% pot', '3/4 pot to overbet', 'Check'], a: 2, e: 'Small bets only fold air and weak pairs; to fold top/second pair you must bet big.' },
    { sec: 'river', q: 'A recreational player bets big on a brick river. You have a bluff-catcher that beats none of his value hands. Default?', o: ['Call: he could be bluffing', 'Fold: fish rarely bluff rivers', 'Raise', 'Call only if the pot is big'], a: 1, e: 'Step one of the river scheme: against fish, fold everything that does not beat value.' },
    { sec: 'hu', q: 'Heads-up from the SB at 22bb with K7o. Best default action?', o: ['Limp', 'Raise (often raise-fold to a 3-bet)', 'Fold', 'Jam'], a: 1, e: 'Raise hands that do well against his calling range; limp weak offsuit junk (T4o, 94o) that wants a small pot.' },
    { sec: 'pool', q: 'Low-stakes regs fold to 3-bets far too often at 18-40bb. What is the right adjustment, and what should you avoid?', o: ['3-bet more; then play one-and-done postflop, no fancy bluffs', '3-bet more and barrel every street', 'Never 3-bet', 'Only 4-bet'], a: 0, e: 'Make the money preflop; if called, c-bet once and continue only with equity.' }
  ],
  sections: [
    {
      id: 'bubble', title: 'Money bubble & ICM', icon: '🫧', drills: ['i_bub', 'i_rest', 'i_call', 'i_push'],
      cards: [
        { t: 'The two big bubble leaks', k: ['bub', 'jamcall', 'resteal'], b: [
          'Re-jamming far too tight against chip-lead openers: they open a lot and can only call a small part of it.',
          'Calling all-ins far too loose: when your tournament life is on the line, call very tight.',
          'Exception: if the opener is an ICM punter who calls wide, stop re-jamming light.'] },
        { t: 'Calling a jam on the bubble (10–20bb, shorter stacks around)', k: ['bub', 'jamcall'], b: [
          'Medium field (~200 players): QQ is about the line; JJ and AKo usually fold; KK+ and AKs call.',
          'Small field (pay jump every bust, big money close): a bit wider, about JJ+.',
          'Huge field (thousands paid): plays like a satellite. Even tighter — sometimes fold KK.',
          'Why: in a big field doubling up is worth little (next pay jumps are tiny) while keeping your stack and locking the first jump is worth a lot.'] },
        { t: 'Re-jamming against a wide big-stack open', k: ['bub', 'resteal', 'ft'], b: [
          'Opener ~50-60% who calls only TT+/AQ: a 10-15bb stack can re-jam extremely wide (fold equity >90%).',
          'Each hand you add to his calling range (99, AQ, AJs) cuts the EV a lot — know your opponent.',
          'Opener at 35-40%: re-jams tighten to about TT+/AQ plus suited aces.',
          'Suited wheel aces (A5s, A4s, even A5o) beat A9s/A8s and 88-99 here: they block AA/AK and unblock his raise-fold 9x/8x hands. Small pairs make it MORE likely he has a calling hand.',
          'No reads? Be safe: fold into the money, but still re-jam AQ+ against a wide opener.'] },
        { t: 'How big stacks should play the bubble', k: ['bub', 'rfi', 'push'], b: [
          'Openers should be tighter when the big blind is also big (it can 3-bet them); wider when the BB is short.',
          'When others re-jam a lot against you, open tighter (that is the equilibrium answer).',
          'Against short stacks a big stack should mostly open-jam instead of min-raising: wide min-raises invite profitable re-jams.',
          'High-card offsuit hands (K5o) beat small suited connectors for opens and re-jams in ICM spots.',
          'Not every big stack is wide: some are money-scared and open ~30%. Get reads; do not assume.'] },
        { t: 'ICM tricks', k: ['ft', '3b', 'bub', 'jamcall'], b: [
          'You can 3-bet and fold to a jam even with 15-22bb at a final table: chipEV says committed, ICM says not. Example: need 25% in chips, +10% risk premium = 35%; A2o vs 88+/AQ has ~28% -> 3-bet/fold.',
          'Medium stacks with shorter stacks behind can need +15-25% equity: go broke only with JJ+/KK+ until the shorties bust.',
          'Before analysing a bubble spot, note players left, payouts, average stack and the stacks on other tables — missing a 2bb stack elsewhere gives wrong results.'] }
      ]
    },
    {
      id: 'pko', title: 'Bounties (PKO)', icon: '🎯', drills: ['k_call', 'k_push'],
      cards: [
        { t: 'Bounty = negative risk premium', k: ['pko', 'jamcall', 'push'], b: [
          'What matters is BOUNTY vs CHIPS YOU RISK, measured in starting bounties vs starting stacks — not the raw $.',
          'Two bounties for two starting stacks is the same price as one for one: call ranges barely change.',
          'Early (1 starting stack for 1-2 starting bounties): call very wide. BB vs a 20bb SB jam with a starting bounty: call about 50-60% (non-KO ~17%).',
          'Late/final table: stacks are 80-200 starting stacks, regular prize pool >> bounty pool, so ICM wins. Add about one hand class to the non-KO call (e.g. TT, AQs marginal).'] },
        { t: 'Who covers whom at a PKO final table', k: ['pko', 'ft'], b: [
          'Short stack (covers nobody): play standard ICM.',
          'Medium stacks: almost non-KO vs stacks that cover you; much wider (bubble factor ~0.2 lower) vs stacks you cover.',
          'Chip leader: can open, 3-bet and call extremely wide (vs the 2nd stack ~7.6% risk premium vs ~16.6% non-KO — that is JJ-call vs QQ-fold).',
          'If the chip leader folds, the second stack can attack too.'] },
        { t: 'PKO ranges are stable', k: ['pko', 'resteal', 'ft'], b: [
          'Your re-jam range barely shrinks when someone calls too wide (the bounty stabilises it). In non-KO the same over-call can halve your range.',
          'Raise/fold gaps matter little at final tables.',
          'Chip leader at a PKO FT opens ~46% from HJ (non-KO ~31%), and earns about twice the EV with wide opens.'] },
        { t: 'SB covering BB (13-20bb)', k: ['pko', 'sbpush'], b: [
          'Jam instead of limp with hands that realise equity badly OOP (74s, K4s, 85s, Q3o) when jam EV ≈ limp EV.',
          'High-stakes pool calls ~optimally: jam ~46-51% (keep traps like AA as limps).',
          'Low/mid pool under-calls (~27%: pairs, suited Kx to ~K6s, rarely Q9/J9/8xs): jam up to ~75%.',
          'BB correct call vs a 35% jam needs ~46%: K3s/K2s and K6o are folds; card bunching makes it tighter.',
          'Vs a very tight BB that only jams the nuts and over-folds to raises: small-raise weak hands instead of jamming.'] }
      ]
    },
    {
      id: 'open', title: 'Opening ranges', icon: '🚪', drills: ['g_rfi', 'u_sb'],
      cards: [
        { t: 'Look behind you', k: ['rfi'], b: [
          'Order of importance: BTN, then BB, then SB.',
          'EP: barely adjust (6-8 players behind). Never go tighter than the base ranges; looser only in very soft line-ups (fish in the blinds).',
          'MP/HJ: loosen when BTN/CO are tight and/or a fish is in the blinds (HJ 30% -> 40-45%, CO 32% -> 40-50%).',
          'CO/BTN: big moves: BTN 45-50% -> 60-70% vs a super-nit BB.',
          'Tighten vs a sticky BTN or strong/aggressive blinds. Vs aggressive 3-bettors just stick to the ranges — they lose by over-bluffing.'] },
        { t: 'Stats to read fast (VPIP/PFR/3B)', k: ['rfi', 'prof'], b: [
          '24/20/7 is reasonable, slightly tight. Tighter than that = open wider into him.',
          'BTN 22/18 or BB 20-21/16-18 with 3-bet <=5% defends too little: open wider.',
          'If a tight player DOES defend, his range is stronger: fewer thin c-bets and barrels.',
          'Loose-passive 50/20 with position on you: open tighter and more playable. Whale in the blinds: open wider.'] },
        { t: 'Short-stack opens (30bb and less)', k: ['rfi', 'push'], b: [
          '30bb: avoid big set-ups. AQo gains value (3-bets get blocker-heavy); vs a very tight UTG-type 3-bet you can fold it.',
          '~15bb: some hands are better jammed than raised (HJ KQo, QTs, AKo) to fold out small pairs/suited aces that would re-jam. Open-jam pairs from about 44-55+.',
          'Vs aggressive blinds avoid raising small pairs (44 MP, 33 HJ at 20bb): open blocker hands.',
          'Add K2s/Q5s/Q4s (blockers) when the blinds and BTN are tight.'] },
        { t: 'SB and BvB', k: ['sbpush', 'limp', 'bvb'], b: [
          'BB 3-bets vs SB are often junk (Q6o, K5o): small 4-bet (~2.5x) for value and bluffs.',
          'BB isolates vs SB limp with junk (53o, T5o): small limp-raise.',
          'Pool BB iso-raises only ~34% vs SB limp and folds to limp-3bets ~71%: raise first-in more, limp-3bet bluff a lot.'] }
      ]
    },
    {
      id: 'vsopen', title: 'Flatting, 3-betting, squeezing', icon: '🔁', drills: ['g_cold', 'g_sb', 'g_bb'],
      cards: [
        { t: 'When to 3-bet', k: ['vsopen', 'bb'], b: [
          'Earlier seat (MP vs UTG) 3-bets less: 4-6 players behind can 4-bet (~20-25% of the time you face one).',
          'Aggressive fish/spewers behind: fewer 3-bet bluffs, play straightforward.',
          'Widen 3-bet bluffs vs loose RFI: BTN >50-55%, CO >32%, MP >25%.',
          'Isolate fish linearly: 3-bet KJs/KTs/QJs/KQo/suited aces for value, no pure bluffs.',
          'Bigger opens (2.5-3x): 3-bet the borderline hands (Q9s/QTs). Exception: a nit opening 3x is strong — fold more.',
          'Sizing: ~3x IP, ~3.5x+ OOP, +1bb per caller, smaller as stacks shrink.'] },
        { t: 'When to flat', k: ['vsopen'], b: [
          'Fish behind: flat wider, 3-bet less. Regs who squeeze light behind: 3-bet more, flat less.',
          'QJs vs a 13% UTG open has only ~40% equity — from MP 3-bet or fold; vs a 20% open (from CO/BTN) it is an easy flat.',
          'Short stacks (20-30bb): flat broadway/high-card hands, NOT 65s or small pairs (spewy at 25bb vs an MP open).',
          'Deep: suited/connected speculative hands gain. Short: continue on many flops, play many small pots.'] },
        { t: 'Squeezing', k: ['squeeze', 'vsopen'], b: [
          'Vs UTG ~15% + caller: squeeze value (QQ+/AK, JJ/TT/AQ at ~30bb) and few strong bluffs (ATo, KQo, suited A).',
          'Caller VPIP-PFR gap 8-10 = reg who flats too wide -> add bluffs (AJo/KQo/KJo/ATo). Gap 10+ = recreational -> no bluffs, widen value, flat more multiway.',
          'Squeeze bluffs: hands too weak to call but with equity vs the caller — low suited aces (A2s-A5s) beat JTs/T9s (dominated). Equity > blockers.',
          'Don\'t bluff-squeeze OOP against a fish: just call good hands like A2s.',
          'Squeeze lighter vs stacks whose tournament life is at risk (jam-or-fold for them).'] },
        { t: 'Low-stakes pool vs 3-bets & squeezes', k: ['vsopen', '3b', 'bb'], b: [
          'Folds to 3-bets far too much, esp. 18-40bb (60-75%): 3-bet more, esp. CO opens (offsuit A9-A5, K4s/K3s, Q8s/J8s from BTN/blinds at <=40bb).',
          '18-20bb raise-folders: small 3-bets from the BB with junk (J4o, K4o, Q5o) that unblock their folds.',
          '4-bets are very tight (QQ+/AK): fold 3-bet bluffs to 4-bets.',
          'Pool calls squeezes too much vs EP/MP opens (60% vs ~75-79% correct): squeeze value-heavy, zero bluffs. Vs BTN/CO opens they over-fold: squeeze those.'] }
      ]
    },
    {
      id: 'vs3b', title: 'Facing 3-bets & 4-bet jams', icon: '⚔️', drills: ['g_3b', 'g_ojam'],
      cards: [
        { t: 'Read the 3-bet', k: ['3b'], b: [
          'Low/mid-stakes BB 3-bets have few bluffs: give them credit.',
          'Earlier 3-bettor = stronger range, even his bluffs (KQs/KJs/ATs dominate your KTs/JTs/QTs).',
          'Bigger 3-bet = stronger, defend less. Vs min 3-bets defend almost everything.',
          '<40bb: no set-mining; small pairs only on equity vs loose 3-bettors.',
          'No 4-bet bluffs vs nits, fish or maniacs.'] },
        { t: '4-bet jamming (~30bb, late-position battles)', k: ['3b', 'ojam'], b: [
          'Start from what villain CALLS (99+/AQ at 30bb), then vary how many bluffs he 3-bets.',
          'No bluffs from him: jam only AK. ~8% 3-bet: 99+, AQ, KQs. 10%+: pairs, QTs/JTs, some suited aces.',
          'AJo/ATo are the worst jams (dominated). Even K8s/K5s, KJo, QJo do better. 54s jams better than 98s vs a TT/99-heavy calling range.',
          'Need ~50% fold equity to jam KQs/KJs/small pairs; skip jams worth less than ~0.2bb.',
          'Judge value:bluff ratio, not the overall 3-bet %.'] },
        { t: 'Cold 4-bet bluffs', k: ['3b'], b: [
          'MP 3-bets 5%+ vs UTG at 100bb+ (regs flat AK/JJ there) -> bluff-heavy: cold 4-bet A5s / Kx blockers from the blinds.',
          'QJ is a bad 4-bet bluff (blocks his bluffs, not his value).'] }
      ]
    },
    {
      id: 'resteal', title: 'Re-jamming over open + call', icon: '💣', drills: ['g_bb', 'g_sb', 'i_rest'],
      cards: [
        { t: '30-40bb: SB/BB vs LP open + flat', k: ['squeeze', 'resteal'], b: [
          'Compare EV(flat) vs EV(jam): weak suited gappers, low suited Kx/Qx and offsuit broadways flat for ~0.5-0.8bb; if the jam is worth >1bb, jam.',
          'Real players raise-call much tighter than GTO and rarely trap when they flat: re-jam very wide (96s, JTo, K5s, J8s at 30bb; any pair, suited aces, K9s/K8s, A9o-A8o at 40bb vs non-trapping flatters).',
          'At 40bb small pairs 22-55 prefer flatting (set-mine); jam KTs/QTs/JTs, AJo, 77+.',
          'Skip jams that earn <~5% of AA\'s EV (Q5s for 0.6bb) — flat or 3-bet instead.',
          'Not vs EP/MP openers (much tighter).'] },
        { t: 'Your own flats', k: ['vsopen', 'squeeze'], b: [
          'Flatters widen (K4s, A9o) but 3-bet every strong hand: their range is unprotected — attack it.',
          'As the flatter vs the pool: keep 3-betting overpairs; balance only matters vs the top 2%.'] }
      ]
    },
    {
      id: 'bbdef', title: 'Big blind defence', icon: '🛡️', drills: ['g_bb', 'g_jam'],
      cards: [
        { t: 'The shortstack fallacy', k: ['bb'], b: [
          'Short stacks REALISE equity better (you can check-jam any decent pair or draw). At 10-12bb defend roughly like at 30-40bb, maybe slightly tighter.',
          'Still defend 76o, 64s, 63s, Q8o vs CO/BTN/HJ min-raises.',
          'Counterweight: stack protection, keep fold equity for first-in jams, you have 2-4 orbits to find a hand.'] },
        { t: 'What to consider', k: ['bb'], b: [
          'Judge the opener by his RFI, not his seat: UTG at 20% is an MP range; MP at 15-18% is an UTG range.',
          'Defend wider vs fish (higher realisation), tighter vs good regs.',
          'Mistakes: over-calling offsuit high-card junk (Kxo/Qxo/weak Axo) vs EP/MP; over-playing offsuit hands vs bigger opens; under-defending suited/connected hands multiway.'] }
      ]
    },
    {
      id: 'xr', title: 'Check-raising (BB)', icon: '⤴', drills: ['p_xr', 'p_vcbet'],
      cards: [
        { t: 'For value', k: ['xr'], b: [
          'Leak: afraid to raise thin. Vs a late-position c-bet on Q93-type boards raise ALL top pairs (QJ, QT, Q7-Q4, KQ, AQ) — TP has >70% vs his continuing range (JJ/TT/KJ/KT/AJ never fold).',
          'Don\'t fear A-high / KQx / JTx "PFR boards": raise TPs vs BTN/CO/HJ (K45: raise flop, bet turn, mostly check-fold river).',
          'Rule: raise for value if the hand gets ~2 streets (>~50% vs his calls). Skip A9 / Q2 by default; raise them vs passive barrelers.',
          'Stats: c-bet 90% but barrel 30-40% -> raise thin and barrel; c-bet 100% + barrel 50-70% -> call more.'] },
        { t: 'For protection', k: ['xr'], b: [
          'Bottom pair with a LOW kicker (43s/53 on Q93; 53/52 on 932), ideally with backdoors: raise to fold overcards.',
          'NOT bottom pair with A/K/Q/J/T kicker on unpaired boards (blocks his folds, can call down).',
          'UTG c-bets 932: raise all 9x, two pairs, bottom pairs, QT/JT/J8/T8/98 with BDFD, K5/K4; call overcards and strong A-highs.',
          'Q/K turns favour the PFR: he barrels 70-80%, you must over-fold some.'] },
        { t: 'As a bluff', k: ['xr'], b: [
          'Backdoor pattern for short stacks: one high card + low kicker connected to the low board cards + BDFD (K4s/K5s on J45 or 923, K6/K7 on K76, A2/A3/A6 on A76, Q3-Q6).',
          'Pick bluffs that barrel many turns: J9s+BDFD on TT5 yes, K9o on TT5 no. Hold the nut-suit blocker so you have bluffs when the flush comes.',
          'Paired boards (885, 882, 993): you have more trips — raise almost all pairs incl. A2 on 882, low Ax with gutters, overcards with backdoors (97, T9), even QJ. Call AT/A7.',
          'At ~25bb the minimum draw to raise-and-stack is FD+gutter or K-high FD+. Weak FDs (J4s, 63s) just call.',
          'Raise draws he won\'t 3-bet-jam (65 on A74); just call weak draws on very dynamic boards (98 on J98). No raise-broke with OESD when a FD is present.'] }
      ]
    },
    {
      id: 'short', title: 'Postflop as a short stack (15-30bb)', icon: '📏', drills: ['p_cbet', 'p_vcbet', 'p_barrel'],
      cards: [
        { t: 'Core ideas', k: ['short', 'cbet', 'vcbet'], b: [
          'It is a protection game: never bet-fold a high-equity hand.',
          'Caller\'s range is capped (he jams AQ/AK/TT-77/AJ/KQs preflop): c-bet small (30-40%) and often.',
          'SPR ~3-4: stack off lighter — any top pair, often 2nd pair on low boards. Opponents check-jam draws more.',
          'Low disconnected boards (8-high) miss broadway callers: c-bet wide. JT3-type boards hit them: bluff less.'] },
        { t: 'PFA in position', k: ['short', 'cbet'], b: [
          'Bet polarized: hands that lose little to a jam (overcards + backdoors: K8o on J95) and strong draws that stack off (QT on J95).',
          'Check back medium draws you can\'t stack (87s/T8s gutters, weak OESDs) and 2nd pair when top+middle are high cards (KQ on AKx).',
          'Dry boards with no draws for you (842r): bet almost everything, but check back AK/AQ/AJ with backdoors (can\'t bet-call a check-jam).',
          'Paired boards: check medium hands; the pool fast-plays trips and under-bluffs paired boards; double-check by him on the turn = bluff.'] },
        { t: 'PFA out of position', k: ['short', 'cbet'], b: [
          'Always bet decent TP on low/mid boards and stack off; overpairs; WEAK FDs/OESDs (no A/K blocker -> his floats are A/K-high you fold on the turn); 2nd pair with a gap of 4+ ranks to the top card (98s on K85).',
          'Check-call weakest TPs on broadway boards (QJ on J74, KT on K53) and 2nd pair with a small gap (QJ on KJ5) — even on drawy boards.',
          'Strong draws at 20-25bb: bet big + jam turn, or (better) check-call / check-jam.'] },
        { t: 'Cold-caller IP / OOP', k: ['short', 'vcbet', 'xr'], b: [
          'IP: bet only if strong enough to go broke; weak TP that doesn\'t need protection -> check back (JT on J85). Avoid raising PFR bets except on very draw-heavy boards.',
          'Multiway: bet small with a vulnerable 2nd pair on low boards to deny equity.',
          'BB: the more vulnerable the hand, the more check-raise/check-jam. Check-jam TP on drawy boards at ~20bb; check-jam OESD/FD when the pot is big vs your stack.',
          'Read stats: c-bet 87% = any A-high -> fold weak pairs on A turns; c-bet ~50% = A turn is a good card for you.'] }
      ]
    },
    {
      id: 'deep', title: 'Postflop with deeper stacks', icon: '🌊', drills: ['p_cbet', 'p_barrel', 'p_rcall', 'p_solv'],
      cards: [
        { t: 'C-bet IP as PFA', k: ['deep', 'cbet'], b: [
          'Lowest c-bet: UTG vs UTG+1 (25-45%). Highest: UTG vs BB. More equity advantage = more c-bets.',
          'Caller capped (no AA/KK/AK on AK8) -> bet more and thinner.',
          'Protection c-bet vs the BB on dry/paired boards (KTo/QJ on 422).',
          'Check: no fold equity + no equity + board hits caller; pot-control 2-street hands that need no protection (K8s on K52).',
          'Always bet vulnerable low top pairs (A6 on 652). Never balance vs fish.'] },
        { t: 'Sizing', k: ['deep', 'cbet', 'barrel'], b: [
          '1/3 pot: deny equity / fold air on dry boards (also fine with strong hands there).',
          '2/3+: wet boards with value and draws (Q98 two-tone) to fold 8x/AJ.',
          'River: fold Q/K/A-high -> small (40-55%); fold top/2nd pair -> big (3/4, pot, overbet).'] },
        { t: 'Turns', k: ['barrel'], b: [
          'Bluff-barrel cards that weaken his range and help your perceived range; barrel with real equity.',
          'Big turn bet as a 2-street plan instead of a triple barrel.',
          'Delayed c-bets on dry boards (A-high, paired, K82r): the pool rarely leads after you check back — their check-check range is weak and folds K/Q-high on the turn.'] },
        { t: 'OOP as PFA', k: ['deep', 'cbet'], b: [
          'MP open vs HJ/CO flat at 80bb: similar ranges -> c-bet only ~25% (mostly big). CO vs BTN flat ~40-45%. SB vs BB up to ~100%.',
          'Plan sizes so a pot-size river jam remains (<=75bb).',
          'Check-call showdown value + draws (nut FD, KQ on JT) — disguised.',
          'A-high with a gutter: bet on low dynamic boards (23T, 248); check-call on high connected boards (JT/QJ/T9).',
          'Small "freeze raises" (<3x) are weak value — don\'t hero-fold. Big raises vs EP ranges are strong.'] },
        { t: '3-bet pots', k: ['3bp'], b: [
          'High fold-to-3bet players who call = strong: c-bet and bluff less there.',
          'As 3-bettor: c-bet ~45-60% (rule of thumb 55%), barrel ~50% turn and river.',
          'Raise flops/turns in 3-bet pots mainly when SPR is short (<=30-40bb).',
          'At <=40bb check back weak draws (can\'t call a check-jam); deep, barrel them. Deep: QJs triple-barrels T73 (blocks QQ/JJ).'] },
        { t: 'Multiway', k: ['mw'], b: [
          'Weak draws get weaker: check back T9/JT/J9 flush draws; bet A-high FDs, KQ/KJ FDs, strong combo draws.',
          'Raise/bet hands you go broke with + strongest draws + a few blocker hands (AJ with A of suit). Check-raise ~6-8% multiway vs ~15% HU.',
          'If the runout leaves him no natural bluffs and he jams, fold even two pair.',
          'Limped pots = weak field: ABC poker, size by hand strength.'] }
      ]
    },
    {
      id: 'river', title: 'River decisions', icon: '🏁', drills: ['p_rcall'],
      cards: [
        { t: 'Scheme', k: ['river'], b: [
          '1) Fish or reg? Fish rarely bluff rivers: fold everything that doesn\'t beat value.',
          '2) Where am I in my range? Always fold the weakest part (vs pot bet defend ~50%, vs 2/3 ~60%).',
          '3) Can his range even contain bluffs? If not, over-fold.',
          '4) Specific reads (tight-passive 17/11 -> fold more).',
          '5) Otherwise defend near the GTO frequency, then slightly over-fold because the pool under-bluffs. Avoid marginal spots in soft fields.'] },
        { t: 'Mindset', k: ['river'], b: [
          'No sunk cost: "I called the turn so I must call the river" is wrong. Brick rivers after strong lines = he is still strong.',
          '"I fired the turn so I must fire the river" is wrong too: give up the weakest part.',
          'Take your time on tough rivers — fast impulse decisions protect your ego, not your stack.',
          'Hands that beat no value (QQ = A9 on a 9-high board) are interchangeable: keep the ones with blockers.'] }
      ]
    },
    {
      id: 'hu', title: 'Heads-up', icon: '🤝', drills: ['g_bb', 'u_sb'],
      cards: [
        { t: 'Big blind', k: ['hu'], b: [
          'Vs min-raises defend very wide (near any two at 25bb). Bigger opens are usually recreationals.',
          '25-30bb: 3-bet bluff high-card offsuit or suited connectors; 3-bet-call 77+.',
          'Opponent folds a lot to 3-bets -> more bluffs; sticky -> 3-bet value; passive walk-giver -> don\'t bluff, grind.',
          '50-75bb: 3-bet suited hands and peel 4-bets with 65s-45s; AQo about the only 3-bet/stack-off at ~75bb.'] },
        { t: 'Small blind', k: ['hu'], b: [
          '20-25bb: play ~95-100%. Raise (often raise-fold) hands that beat his calls (K8o, K7o, Q8o, 93s); limp weak offsuit junk that wants a small pot (T4o, 94o).',
          '35-50bb: more raise-only; non-all-in 4-bet bluff with high-card blockers (people jam AJ/AK/88 instead of 4-bet-calling).',
          'Psychology: don\'t over-exploit a tight passive player — give occasional walks so he doesn\'t start fighting back.'] }
      ]
    },
    {
      id: 'pool', title: 'Population tendencies (low stakes)', icon: '👥', drills: ['x_pre', 'x_post', 'x_fish', 'x_nit'],
      cards: [
        { t: 'Preflop (regs, $16 and below)', k: ['vsopen', 'rfi', 'prof'], b: [
          'Opens: EP/MP fine; HJ/CO a bit tight (CO ~36% vs ~40%, missing weak offsuit like Q9o/J9o); SB raise-first-in ~30% but limps playable hands.',
          'Fold to 3-bet way too high everywhere -> 3-bet more, then one-and-done c-bet; don\'t spew postflop.',
          'Use these vs unknown regs / no HUD; not vs recreationals (play straightforward) or regs whose stats show they defend.',
          'Re-3-betting the same player a lot: by the 3rd-4th 3-bet, have it.'] },
        { t: 'Postflop habits to exploit', k: ['vcbet', 'river', 'prof'], b: [
          'The pool c-bets too often and rarely check-raises; under-bluffs big river bets; folds its big blind too much.',
          'Bet/raise value straightforward on wet boards: the pool under-bluffs and under-semi-bluffs.',
          'Paired boards are under-bluffed: call down lighter there; bluff when they check twice.'] }
      ]
    }
  ]
};
