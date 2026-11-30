# GOLDEN SAIL — Banda 1667

[![make.fun · best-pirate-game-20261130-1000](https://make.fun/badge/best-pirate-game-20261130-1000.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)
[![rank](https://make.fun/badge/best-pirate-game-20261130-1000/edojohn42-lab/makefun-pirate-game/rank.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)
[![reward](https://make.fun/badge/best-pirate-game-20261130-1000/edojohn42-lab/makefun-pirate-game/reward.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)

A 2D canvas sailing game built for the make.fun "Make the best pirate
game" bounty. The Banda Sea, anno 1667: a brig laden with gold, a storm
on her heels, and three legs of hostile water between her and home.

## The game

Your brig leaves the south-west roads laden with **40 bars of gold** —
and Banda Neira lies three legs to the north-east. A storm is coming
behind you: five and a half minutes of sky, counted down on the clock
at the top of the screen. The nearer the storm, the richer every point
(Calm ×1, Fresh ×2, Rolling ×4, On the rail ×8) — if it catches you,
the run is over.

- **Sailing that bites:** the wind veers without asking; your point of
  sail decides your speed, the no-go wedge is drawn in red on the wind
  dial, and a clean tack through the wind's eye pays +300 × the storm
  multiplier. Press too much sail and she heels — heel is driven by
  sail, wind and the weight of the gold itself, and past the line the
  cargo starts going over the side.
- **A crew of 24, three stations:** hands on the sheets make her handy,
  hands on the guns halve the reload, hands on the pumps keep her
  afloat and patch the hull. You can never man all three at once.
- **Broadsides by the arc:** port and starboard firing cones are drawn
  on the water — *PORT ARC · READY*. Lanun Raiders and a VOC Galley
  hunt you between the islands (Nutmeg Isle, Clove Rock, Kraken Rock
  and their neighbours — this chart's own names). Sink them, or pay
  them off: bribery costs 6 bars, extra cannon cost 4, and jettisoning
  3 bars makes her lighter and quicker on her heel.
- **Reefs and roadsteads:** strike a reef and the hull opens — water in
  the bilge, pumps racing. Two trade posts divide the run; each offers
  one of three refits (New Cannons, Extra Sail, Patch & Pump) priced
  not in gold but in **seconds of storm clock**.
- **Six orders, six kinds of challenge:** the ship's orders panel tags
  each mission by its kind — VOYAGE (reach Banda Neira), CARGO (deliver
  30+ bars intact), COMBAT (sink 2 ships), PARLEY (bribe 1 enemy into
  retreat), SAILING (make 10 clean tacks), TRADE (call at both trade
  posts) — each with a live counter, and the final grade is counted
  from the orders you met. Daeng Mappa the helmsman calls the weather
  and the danger, and the results board draws the voyage log — speed
  and heel across the whole passage, with every sinking, grounding,
  dock and wind shift pinned to the line.

## Controls

- **A / D** helm — **W / S** sail — **Q / E** fire port / starboard
- **G** jettison 3 gold — **C** buy a cannon (−4 gold) — **B** bribe (−6 gold)
- **1 / 2 / 3** choose a refit at a trade post — **R** sail again
- The crew steppers, decision buttons and sail slider also answer the mouse.

## Play it

```
node serve.ts   # then open http://localhost:8080
```

An original game: its own names, art, sounds and words. No borrowed IP.
