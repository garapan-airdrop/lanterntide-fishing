// Tidebound Atlas — Six Waters: hand-in program (Node 22+, standard library only).
//
// The game itself is the static site under game/ (game/index.html plus its ES modules,
// no build step, no network request at play time). This program hands the entry in:
// it copies game/ and screenshots/ from beside this file into the output directory
// (/output inside the grader, MAKEFUN_OUTPUT_DIR elsewhere) and writes dossier.json
// with buildDossier from the vendored make.fun library, so the dossier the judge
// reads is byte for byte the one the gate rebuilds.
//
// Run locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally: serve game/ with any static file server and open index.html.
//
// The copy is deliberately boring and deterministic: same input tree, same output
// bytes, every run. The output directory is created if missing and its previous
// contents are left alone except for the paths this program owns (game/,
// screenshots/, dossier.json), which are overwritten in place.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, mirrored so a local run refuses exactly what the gate would:
// at most 4 screenshots of 256 KiB, at most 993 entries and 48 MiB under game/,
// paths under game/ at most 1000 UTF-8 bytes, dossier text capped at 160 KiB.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Copy one tree from beside this file into the output, creating parents. */
function copyTree(name: string): void {
  const from = join(here, name);
  if (!existsSync(from)) {
    throw new Error(`missing ${name}/ beside main.ts — nothing to hand in`);
  }
  mkdirSync(join(out, name), { recursive: true });
  cpSync(from, join(out, name), { recursive: true });
}

function handIn(): void {
  mkdirSync(out, { recursive: true });
  copyTree('game');
  copyTree('screenshots');
  const dossier = buildDossier(out, CAPS);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`tidebound-atlas: game/ + screenshots/ copied to ${out}`);
  console.log(`tidebound-atlas: dossier.json written (${dossier.length} bytes)`);
}

try {
  handIn();
} catch (err) {
  if (err instanceof DossierError) {
    // The gate would refuse this entry; say why in plain words locally,
    // where the output is visible, then fail the run.
    console.error(`tidebound-atlas: dossier refused: ${err.message}`);
    console.error('tidebound-atlas: check screenshot count/size and game/ file caps, then re-run.');
  } else {
    console.error(`tidebound-atlas: hand-in failed: ${(err as Error).message}`);
  }
  process.exitCode = 1;
}
