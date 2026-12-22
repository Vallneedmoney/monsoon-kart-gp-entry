[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/Vallneedmoney/monsoon-kart-gp-entry/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/Vallneedmoney/monsoon-kart-gp-entry/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

# Monsoon Kart GP — 6 tracks, 8 racers, 10 items, 4 kart builds, 3 modes

Entry for the make.fun bounty [Make the best kart racer game](https://make.fun/bounty/best-kart-racer-game-20261222-1600) — a top-down kart racer that runs in a desktop browser from static files, no network, keyboard and mouse.

Race 4 laps against 7 AI rivals with personalities: they drift the hairpins, cut the dirt shortcuts, dodge oil and spend items with intent. Drift with intent too — hold SHIFT through a corner, watch the sparks turn blue, orange, then pink, and release for a tiered boost. Items are position-weighted, so leaders draw defence (oil, peel traps, bubble shield) while last place draws the comeback arsenal (Storm Lantern zaps the leader, Comet Star, Triple Nitro).

- **6 tracks** — Lantern Harbor Loop, Ember Rim Circuit, Frostbite Serpentine, Monsoon Jungle GP, Neon Docks Night GP, Canyon Mesa Run; each with a dirt shortcut, boost pads, item-box rows and coin lines
- **8 racers** in 8 colours, **4 kart builds** (Dart, Mule, Gecko, Boulder) with real speed/accel/grip/drift trade-offs
- **10 items** — Nitro, Triple Nitro, Homing Firefly, Oil Slick, Bubble Shield, Storm Lantern, Coin Magnet, Smoke Bomb, Peel Trap, Comet Star
- **3 modes** — Grand Prix Cup (6 races, points decide the champion), Single Race, Time Trial against a recorded ghost of your best run
- **Race feel** — countdown lights and rocket starts, lap counter, live standings tower, minimap, slipstream tow, coins that raise top speed, spin-exactly-once hits, wrong-way warning, stuck rescue, synthesized engine and item audio

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`. Play it locally with `node serve.ts`, then open http://localhost:8080.
