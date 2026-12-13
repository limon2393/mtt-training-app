# Solver audit (December 2026)

## Push/fold (3–25bb)
Equilibrium computed offline (tools/nash). The old single "5–10bb" chart was compared with it:

| Spot | Old app | Equilibrium |
|---|---|---|
| UTG jam, 5bb | 16% | 40% |
| BU jam, 8bb | 40% | 47% |
| SB jam, 10bb | 49% (+20% limp) | 74% |
| BB call vs UTG jam, 6bb | 14% | 59% |
| BB call vs SB jam, 10bb | 46% | 57% |
| SB call vs BU jam, 10bb | 18% | 31% |
| BB call vs BU jam, 14bb | 17% | 28% |

The app now uses the equilibrium for first-in jams up to 10.5bb and heads-up calls up to 16.5bb,
with ICM pressure and villain types applied on top.

## Postflop (32 solved flops, 96 turn subgames)
CFR solves with the app's own preflop ranges (BU/CO/UTG vs BB single-raised pots, BU vs CO 3-bet pots),
40bb, BB ante; flop at ≤1.5% pot exploitability, turn subgames at ≤0.4%.

| Node | Solver | App model before | App model now |
|---|---|---|---|
| Flop c-bet frequency | 63.6% | 69.3%* | 67.7% |
| Share of c-bets that are big (75%) | 28.8% | 30.4%* | 29.1% |
| Fold vs 33% c-bet | 42.4% | 33.2%* | 36.0% |
| Raise vs 33% c-bet | 21.1% | 11.8%* | 17.9% |
| Fold vs 75% c-bet | 55.4% | 57.7%* | 58.8% |
| Turn barrel frequency | 50.0% | 34.6%* | 52.1% |
| Fold vs river bet (bluff-catch) | 38–48%† | 63.7%* | 58.7% |

\* first 7 flops only. † River nodes are reached rarely; their frequencies converge less than their EVs,
so the solver figure is a range (EV-purified vs raw frequency).

Deliberate gaps kept as pool exploits: c-bet slightly more (the micro pool overfolds and rarely
check-raises), defend a little more vs small c-bets (the pool c-bets too often), fold more vs big
river bets (the pool under-bluffs them). Hand-by-hand agreement with the solver on flop nodes is
about 55–75%, so the solved spots themselves are available as the **Solver spots** pack, graded by EV.
