# Tidebound Atlas — Six Waters

[![make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?ref=jjqnkn84)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/garapan-airdrop/lanterntide-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?ref=jjqnkn84)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/garapan-airdrop/lanterntide-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?ref=jjqnkn84)

A complete offline fishing game for the browser. Fourteen days, six waters,
seventy-five species, one blank Atlas to fill. Everything — art, sound,
weather, fish — is drawn and synthesised in code; the game loads no network
resources at all.

## The Six Waters

- **Lantern Lake** — paper lanterns on still water, ember perch and one very old catfish.
- **Brine Estuary** — mudflats, oyster beds, and a channel with a tyrant in it.
- **High Tarn** — a glacier-fed mirror under snow peaks.
- **Salt Pier** — gulls, tar, deep harbour water and a lighthouse.
- **Mangrove Maze** — root labyrinths, archerfish and ambushes.
- **Aurora Lagoon** — coral gardens under a dancing sky.

Each water has its own palette, parallax shore, fauna, ambience, boat
requirement and license.

## Features

- **75 species** (common → uncommon → rare → epic → legendary → mythic, plus
  3 named boss fish with multi-phase fights), each with habitat, favoured
  time/weather/season/depth, size range, fight pattern, palette, shape and a
  journal note. Shiny (1/110) and prismatic (1/660) variants.
- **Exact legendary omens** printed in the Atlas: the right water, hour,
  weather, season and depth — or it simply cannot bite.
- **Living world**: full day–night cycle, four seasons across the 14-day
  campaign, dynamic weather (clear, rain, fog, wind, storm with lightning,
  aurora) that changes bite rates, cast drift, visibility and fight physics,
  plus a daily event (golden hour, silver migration, night market, feeding
  frenzy, glass calm, lantern festival, cup day).
- **Cast craft**: aim, a power meter with a golden sweet-spot, three depth
  bands, 8 baits and 5 lures that steer the odds table.
- **Reading the bite**: fake bobber dips vs the real plunge, with
  perfect/good/late hook grading.
- **A real fight**: tension green-zone, fish stamina and distance, slack
  escapes, line snaps, adjustable drag, Reel Burst (Q) and Steady Hand (E)
  skills with cooldowns, and five fight patterns — calm, zigzag, surge,
  dive, stubborn — escalating through named boss phases.
- **Economy & progression**: coins, 5-tier rod/reel/line/boat upgrades, bait
  shop, location licenses, crafting (special baits and buff dishes), and a
  living aquarium for displaying prize catches.
- **Story & competition**: six NPCs with four-quest chains each (24 quests),
  90-minute Atlas Cup heats against six rival anglers with distinct styles
  and a live leaderboard, boss challenges at dusk/night.
- **Campaign structure**: 14 days, day ledger, full season statistics,
  24 achievements, Atlas journal with silhouettes and collection progress,
  final grade S/A/B/C/D, localStorage save/continue/reset.
- **Feel**: interactive step-by-step tutorial, animated water with glitter
  paths and lantern reflections, jumping fish, splash particles, floating
  text, screen shake, synthesised WebAudio (cast, splash, reel, creaks,
  rarity-scaled catch jingles, per-location ambience), keyboard + mouse +
  touch, responsive 16:9 stage.

## How to play

Aim with the mouse or ←/→, press **SPACE** to start the power meter and
**SPACE** again inside the golden sweet-spot. Cast distance chooses the depth
band. Ignore small bobber dips (fake bites); when it plunges and **STRIKE!**
flashes, hit **SPACE** fast. In the fight, hold **SPACE** to reel and release
to give line, keeping tension in the green. **Q** = Reel Burst, **E** =
Steady Hand, **A/D** = drag. Keys **1–8 / B** switch bait, **T** travel,
**S** shop, **J** Atlas, **Esc** pause, **M** mute. Touch works too: tap to
cast/hook, hold to reel.

Sell fish, upgrade gear, buy licenses and boats, follow quests, enter the
Cup — and be somewhere legendary when the omen lines up.

## Run locally

The game is static files under `game/` with no build step:

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

Any static file server works. It also runs from the make.fun hand-in:
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` and
`screenshots/` to the output directory and writes `dossier.json`.

Deterministic screenshot staging: `game/index.html?shot=title|fight|journal|shop&seed=20261214`.

## Layout

- `game/index.html` — stage, HUD, panels markup and CSS
- `game/src/main.js` — game controller / state machine / input
- `game/src/sim.js` — pure rules: odds, sizes, fight model, quests, cup, grading
- `game/src/render.js` — canvas painter: sky, weather, shores, water, boat
- `game/src/fishart.js` — procedural fish painter (shape + palette per species)
- `game/src/ui.js` — DOM panels: shop, Atlas, quests, cup, aquarium, ledger
- `game/src/data-species.js` — the 75-species catalogue
- `game/src/data-world.js` — six waters, seasons, weather, bait, lures, gear
- `game/src/data-story.js` — NPC quest chains, rivals, recipes, events, achievements
- `game/src/audio.js` — WebAudio synthesis, no audio files
- `game/src/save.js` — season state + localStorage
- `tests/smoke.mjs` — headless logic simulation with assertions

## License

MIT — see `LICENSE`.

---

Built for make.fun. Join with my referral: https://make.fun/r/jjqnkn84
