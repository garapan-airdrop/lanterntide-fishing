// Moonwater Atlas — hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ into the output directory
// (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and writes dossier.json
// with the vendored make.fun library, byte-identical on every run.

import { cpSync, existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Clear the output's contents (never the directory itself) so a rerun in the
// same container cannot leave stale files beside the fresh entry.
if (existsSync(out)) {
  for (const entry of readdirSync(out)) {
    rmSync(join(out, entry), { recursive: true, force: true });
  }
}

cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps for this bounty: dossier text, screenshot count/size, and
// the game tree's file count, total bytes and path length.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`Moonwater Atlas: game/ + screenshots/ copied, dossier.json written (${dossier.length} chars).`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`Moonwater Atlas: dossier refused — ${err.message}`);
    console.error('Check screenshots/ holds 3-4 PNG/JPEG images, each at most 256 KiB,');
    console.error('long side at most 1280px and short side at least 480px.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
