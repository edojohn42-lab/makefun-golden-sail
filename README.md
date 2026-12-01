# GILTWAKE — a privateer's ledger in ten seas, in true 3D

[![make.fun · best-pirate-game-20261130-1000](https://make.fun/badge/best-pirate-game-20261130-1000.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)
[![rank](https://make.fun/badge/best-pirate-game-20261130-1000/edojohn42-lab/makefun-golden-sail/rank.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)
[![reward](https://make.fun/badge/best-pirate-game-20261130-1000/edojohn42-lab/makefun-golden-sail/reward.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)

A pirate game for make.fun's *Make the best pirate game* bounty
(`best-pirate-game-20261130-1000`), built fresh for this competition.

You are a privateer with a letter of marque, a brigantine, 300 doubloons
and one storm season — 600 seconds — to make your fortune across ten
seas before the monsoon breaks. Sail a real 3D ocean (Three.js, vendored
under `game/vendor/`), work the wind through every point of sail, trade
fifteen goods between thirty ports, fulfil letters of marque against
named ships, cross broadsides with fourteen named captains and seven
sea lords — each sailing under his own signature sky — board prizes
in three rounds of orders, dispose of every prize four ways, keep
your standings with the Reach's four powers, find twelve buried
treasures the surveyor's way, by compass bearings crossed from
charted isles, and fit twenty refits and six officers — while your
wake inks the chart behind you.

## The systems, as the HUD counts them

- **14 ship classes**, from Pinnace to Sovereign of the Seas — take a bigger hull by boarding her
- **7 shot types** — round, chain, grape, fire pot, bar, canister and heated shot, each striking differently
- **10 seas, 30 ports, 150 named charted isles, 15 goods** with prices that differ at every factors' office
- **84 letters of marque** with named targets and deadlines in days
- **14 named captains, 7 sea lords** — every sea lord under his own sky: the Green Gale, the Gilt Haze, the Blood Dusk, the Storm Wrack, the Ashen Glare, the Pearl Calm, the Ember Dark
- **Boarding actions in orders**: a point-blank raking before the grapples, then three rounds of countering orders — storm the sterncastle, hold the main deck, sever the shrouds — with the crews massed on both decks and every round written into the log
- **A prize screen for every capture**: her plunder manifest by the ton and its worth, four ways to dispose of her — plunder her, take her, sink her, or sail her in consort, and a consort fights beside you
- **4 factions with standings** — the Larkspur Factors, the Reach Company, the Free Anchorages, the Admiralty Court — warmed and cooled by everything you sink, take, free and fulfil, read hostile to friendly
- **A notoriety ladder of 8 ranks** with the points to the next rung counted, a gunnery ledger (broadsides, hits, longest hit in yards) and the feats in a row of seals
- **The great chart (C)**: all ten seas on one sheet — named ports, wanted captains pinned with their bounties, wind arrows with their knots, the letter's mark with her bearing, and every sea's character with its teeth in the sailing: shoal water, fog banks, reef teeth, tide races, squall lines, ash on the wind, the great calm, the long guns
- **The Rolling Broadside** — the gunnery cycle is animated, not read off a dial: the hull heels and pitches on real sampled waves, the roll gauge's needle sweeps with her, the broadside leaves in flash and dotted arc, and the firing hull kicks with the recoil
- **12 treasure charts, dug by bearings**: take a compass bearing from each of two charted landmark isles, cross the lines on the chart, and dig where the fix is inked
- **20 refits, 6 officers, 20 feats, 8 ranks**, a day-and-bells clock, and a storm clock
- Crew stations (sails / guns / repair), per-side gun readiness, the roll
  of the hull timed for the up-roll, cargo that costs speed, victuals that run out

## Play

`node serve.ts`, then open http://localhost:8080 — or open `game/`
behind any static server. W/S canvas, A/D helm, mouse drags the camera,
SPACE fires a broadside, G changes shot, 1/2/3 move crew between
stations, F changes the sail plan, E makes port, B boards, T takes a
bearing at a charted isle, X digs where the bearings cross, L lets a
beaten ship go, C opens the great chart. In a boarding, 1/2/3 give the
order; over a prize, ENTER plunders, T takes, K sinks, O consorts.

## Layout

- `main.ts` — the entrypoint: copies `game/` and `screenshots/` out and seals the dossier
- `game/index.html` — the page and the paper HUD
- `game/src/world.mjs` — the manifest: seas, ports, isles, goods, captains, sea lords and their skies, refits, officers, feats
- `game/src/wind.mjs` — weather and the points of sail
- `game/src/state.mjs` — a run's state and the sails it spawns
- `game/src/sailing.mjs` — how a hull moves
- `game/src/combat.mjs` — broadsides, damage, enemy helms, boarding
- `game/src/economy.mjs` — trade, refits, officers, letters, treasure by bearings, feats
- `game/src/game.mjs` — the tick that binds them
- `game/src/render3d.mjs` — the Three.js sea, ships, shot, weather and the sea lords' skies
- `game/src/hud.mjs` — chart, compass, panels, port office, results
- `game/src/audio.mjs` — procedural WebAudio sound, no audio files
- `game/vendor/three.min.js` — Three.js r128, vendored (MIT, © Three.js Authors)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

MIT licensed; see LICENSE.
