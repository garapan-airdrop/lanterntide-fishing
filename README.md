# Moonwater Atlas — Four Waters

[![make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/garapan-airdrop/lanterntide-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/garapan-airdrop/lanterntide-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

A complete, original fishing game that plays offline in a desktop browser —
no build step, no network, no assets. Every fish, lantern and raindrop is
drawn in canvas code; every sound is synthesized live with WebAudio.

You have seven days until the Lantern Festival. Earn **2,600 coins** for
grade **S**, fill the atlas, keep your promises, and maybe — on the one
exact night the sky is right — meet a legend.

## The game

- **Four waters to unlock** — Lantern Lake, Reedmouth Estuary, Cloudpine
  Tarn and Saltpier Deep, each with its own landmarks, palette and twelve
  species (48 total), unlocked by earning better boats.
- **A living sky** — full day/night cycle, four seasons, and dynamic
  weather (clear, rain, fog, wind, storm with lightning) that all change
  which fish bite, where, and how hard.
- **Casting with intent** — mouse aim, hold-and-release power with a
  deep-shelf sweet spot, and shallow/mid/deep depth selection. Six baits,
  from garden worms to the reusable Brass Lure and the gilded Goldfly.
- **Reading the bite** — small bobber dips are nibbles (hook one and the
  fish is gone); the real plunge opens a short hook window, with a
  **perfect-hook** bonus for the fastest hands.
- **Fights you out-think** — tension in the green zone drains stamina;
  species surge (release!), dive (steady pressure), zigzag (steer with
  A/D against the dart) or sit stubborn. Red-line too long snaps you off;
  total slack lets them shake free.
- **Shiny variants and legends** — 1-in-42 shiny fish worth 5×, and four
  legendary fish that only bite in one exact mood of sky, depth and bait.
- **People and promises** — a branching quest chain from Mira, Tobin,
  Sella and Captain Wren: your choices write the next quest and its reward.
- **The Lantern Cup** — a 100-second tournament against four rival anglers,
  heaviest creel wins.
- **Gear ladder** — five rods, five reels, four boats; gear genuinely
  changes cast reach, fight strength and which waters open.
- **Journal & day ledger** — an atlas of silhouettes that fill in as you
  discover species, best weights, shiny counts, and a ledger of what each
  day was worth. Festival grades S/A/B/C/D at day 7, then endless fishing.
- **Polish** — parallax hills, animated water with sun/moon glitter,
  floating lanterns, fireflies, herons, gulls, a sweeping lighthouse beam,
  ambient fish that jump, splash particles, an interactive tutorial,
  title/help/pause/mute, and keyboard + mouse + touch controls.

## How to play

| Action | Input |
| --- | --- |
| Aim | Mouse, or ← → |
| Cast | Hold + release **Space** / mouse / touch |
| Depth | **Q** shallower · **E** deeper (wheel works too) |
| Bait | **1–6** pick · **B** cycles |
| Hook | **Space** / click the instant the bobber plunges |
| Reel | Hold **Space**; release on SURGE; **A/D** steer a zigzag |
| Travel / Shop / Journal / Quests | **T** / **S** / **J** / **K** |
| Tournament / Rest / Help / Pause / Mute | **U** / **N** / **H** / **P** / **M** |

## Run it

Serve `game/` with any static server, or use the bundled one:

```sh
node serve.ts        # then open http://localhost:8080
```

Hand in the entry (copies `game/` + `screenshots/` and writes the dossier):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of the game itself, posed via
`?shot=title|cast|fight|journal&seed=1` (see `shots.json`).

## Layout

- `game/index.html`, `game/style.css` — page shell
- `game/src/data-species.js` — the 48 fish and the conditions they bite in
- `game/src/data-world.js` — waters, gear, bait, people, branching quests
- `game/src/fishing-logic.js` — pure, seeded rules (bites, fights, grades)
- `game/src/render-scene.js` — sky, water, landmarks, angler, line
- `game/src/render-fish.js` — procedural fish portraits
- `game/src/render-panels.js` — HUD, title, shop, journal, quests, ledger
- `game/src/audio-synth.js` — WebAudio synthesis, no audio files
- `game/src/game.js` — state machine and input
- `game/src/main.js` — bootstrap and screenshot presets
- `main.ts` — hand-in program; `vendor/makefun-game.ts` — kit library

## License

MIT — see [LICENSE](LICENSE).

---

Built for the make.fun best-fishing-game bounty. Join in: https://make.fun/?ref=jjqnkn84
