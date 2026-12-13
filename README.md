# Lanterntide — One Quiet Cast

[![make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?ref=jjqnkn84)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/garapan-airdrop/lanterntide-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?ref=jjqnkn84)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/garapan-airdrop/lanterntide-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?ref=jjqnkn84)

A lantern-lit lake, 22 species, one night. You fish from a wooden dock as
dusk deepens into night and thins toward dawn, trying to earn **600 coins
before first light** — then the night grades you S, A, B or C.

Built for the make.fun bounty
[Make the best fishing game](https://make.fun/bounty/best-fishing-game-20261213-1200?ref=jjqnkn84).
Pure static files, no network, no assets: every fish, lantern and ripple is
drawn procedurally on canvas, and every sound is synthesised with WebAudio.

## How to play

- **Aim** with the mouse (or ← →): the Shallows are safe, the Reedbed is
  busy, The Deep hides giants — and occasionally something legendary.
- **Cast**: hold mouse / Space / touch to charge power, release to throw.
  Land in the gold ring for a perfect cast that draws bites faster.
- **Bait** (keys 1·2·3): Worm is steady, Glow Moth is slow but rare fish
  cannot resist it, Corn Pearl bites fast and saves your combo.
- **Read the bite**: small dips are nibbles — striking then spooks the
  fish. Strike the real plunge, fast, for a PERFECT hook that tires it.
- **Fight**: hold to reel while the tension needle is green, ease off in
  the red or the line snaps, and never let it go slack. Surge fish burst,
  dive fish pull steady, zigzag fish swing the needle — read, don't mash.
- **The night**: dusk, night and dawn feed different species; mist, rain
  and breeze change who bites. Quests, combos and six tackle-shop upgrades
  (rod, reel, line, bait box, lantern, creel) all feed the coin goal.
- `S` shop · `J` journal · `H` help · `P` pause · `M` mute.

## Run it

Open `game/index.html` in a desktop browser, or serve `game/` with any
static file server.

Hand-in (writes `out/game`, `out/screenshots`, `out/dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of the game via its `?shot=` showcase states
(see `shots.json`): `?shot=cover|play|catch|shop&seed=7`.

## Layout

- `game/index.html` — the page; loads `game/src/main.js`
- `game/src/species.js` — 22 species, baits, upgrades, quests, the picker
- `game/src/engine.js` — night state machine: cast, bite, fight, quests
- `game/src/scenery.js` — layered sky/shore/cutaway lake, particles
- `game/src/fishart.js` — procedural painter for every species
- `game/src/hud.js` — HUD, title, catch card, shop, journal, dawn grade
- `game/src/audio.js` — WebAudio synthesis: water, bites, chimes, pad
- `game/src/main.js` — boot, input, render order, event → sound/particles
- `main.ts` + `vendor/makefun-game.ts` — the make.fun hand-in program

## License

MIT — see `LICENSE`.
