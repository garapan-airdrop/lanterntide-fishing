# Lanterntide: One Quiet Cast

A dusk fishing game on a lantern-lit lake. You have one evening — 18:00 to
midnight — to land **500 coins** of catch before the clock strikes twelve.
The sky melts from ember dusk to deep night, the weather turns, and the
rarest fish only rise after dark, in the circle of your lantern light.

Everything is procedural: every fish is drawn in canvas code (body, fins,
wagging tail, species patterns, two glowing legendaries), and every sound —
splash, bite ding, reel clicks, catch jingle, water ambience — is synthesized
with WebAudio. No assets, no network, no build step.

## How to play

1. **Charge & cast** — hold `Space` or the mouse; a power meter oscillates.
   Release to throw. Farther casts reach deeper water and bigger fish.
2. **Strike the bite** — watch the bobber and the fish gathering below.
   When it dips and the `!` pops, press within the window to hook.
3. **Mind the tension** — hold to reel in, release to ease off. Keep the
   needle in the green zone while the fish surges: red for too long snaps
   the line, too slack and it slips off.

Each catch shows a card (species, weight, coin value, rarity) and fills your
**catch log** — 14 species to discover, from the Ember Minnow and the soggy
boot up to the Aurora Salmon and The Lanternkeeper, who carries a lit lantern
through the deep. Spend coins in the **shop** (`B`) on a longer rod, a
smoother reel, glow bait that draws rare fish, and a brighter lantern for
night fishing. Weather (clear / drizzle / fog) changes bite rates and rarity.

Keys: `Space`/mouse cast-strike-reel · `B` shop · `L` log · `P`/`Esc` pause ·
`M` mute · `R` restart. In the shop, `1`–`4` buy upgrades.

## Run it

Serve the `game/` folder with any static HTTP server and open `index.html`
in desktop Chrome — it plays fully offline. `main.ts` hands the entry in:
it copies `game/` and `screenshots/` to `/output` (or `MAKEFUN_OUTPUT_DIR`)
and writes `dossier.json`.

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/garapan-airdrop/lanterntide-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/garapan-airdrop/lanterntide-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

Bounty: https://make.fun/bounty/best-fishing-game-20261213-1200?ref=jjqnkn84
