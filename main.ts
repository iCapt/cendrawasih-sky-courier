// Cendrawasih Sky Courier — entry program (Node 22, standard library only).
// Hands the game in: copies game/ and screenshots/ from beside this file
// into the output directory and writes /output/dossier.json with the
// vendored make.fun library, so the judge reads exactly what was built.
//
// Run outside the grader with MAKEFUN_OUTPUT_DIR standing in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps, from the competition's RULES.txt: game/ holds at most
// 993 files and 48 MiB, screenshots/ at most 4 files of 256 KiB each,
// and the dossier text is capped at 160 KiB. Enforce them here so a
// local run fails exactly where the scorer would.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function countEntries(dir) {
  let total = 0;
  for (const name of readdirSync(dir)) {
    total += 1;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) total += countEntries(path);
  }
  return total;
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const gameEntries = countEntries(join(out, 'game'));
if (gameEntries > caps.game_max_files) {
  throw new Error(`game/ holds ${gameEntries} entries, over the ${caps.game_max_files} cap`);
}

writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
console.log(`handed in ${gameEntries} game entries to ${out}`);
