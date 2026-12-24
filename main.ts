// Senja Archipelago — hand-in program for the make.fun open-world bounty.
//
// The game itself is the static site under game/ (plain HTML, CSS and
// classic JavaScript, no build step, no network requests). This program
// copies game/ and screenshots/ beside this file into the output
// directory and writes dossier.json there with the vendored make.fun
// library, which is the summary the judge reads.
//
// Serve the game locally with any static server, for example:
//   python3 -m http.server --directory game 8080
// then open http://localhost:8080 — add ?shot=start|play|end&seed=1 for
// the reproducible screenshot scenes.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: dossier text budget, at most 4 screenshots of at
// most 256 KiB each, and generous bounds on the game tree itself.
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
  console.log(`Senja Archipelago handed in: game/, screenshots/ and dossier.json (${dossier.length} bytes) in ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    console.error('Check that game/index.html exists and screenshots/ holds 3-4 JPEG/PNG files under 256 KiB each.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
