# Offline solver tools

These generate the solver data the app ships. They are not part of the web app.

## Push/fold equilibrium (`nash/`)
```
python3 make_eqdata.py ../../js/data-eq169.js
gcc -O3 -march=native -o nash nash.c -lm
./nash chip 10 3000 > chip_10.json      # mode: chip | ft | bub, stack in bb, iterations
```
8-max, SB 0.5 / BB 1 / BB ante 1. First-in jams from every seat and the calls behind them
(first caller only, card removal ignored), solved by fictitious play. `js/data-nash.js` packs
the chip-EV results for 3–25bb. (The ICM modes use equal stacks for everyone, which pushes the
solution to near any-two jams; the app instead applies ICM with real stack spreads.)

## Postflop (`postflop/`)
`mtt.rs` is a driver for the open-source [b-inary postflop-solver](https://github.com/b-inary/postflop-solver)
(AGPL-3.0; used only offline, the app ships only the solved numbers). Copy it into the solver's
`examples/` and build with
`RUSTFLAGS="--cap-lints warn" cargo build --release --no-default-features --features rayon --example mtt`.
`ranges.json` holds this app's preflop ranges; `batch.py` solves the spot list, `convert.py` writes
`data/solver/*.json`, `compare.py` compares the app's postflop model with the solves.
