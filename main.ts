// Mrs. Abernathy's Lost-Property Office, Platform 9, 1953 — entry hand-in program.
//
// The game itself is the static site under game/ (one canvas page, no build step,
// no network): the same railway lost-property office painted at 8:59 and again at
// 9:01, the two minutes in which the express departed and a dozen lost things
// changed hands. This program's only job is delivery. It copies game/ and
// screenshots/ from beside itself into the output directory and asks the vendored
// make.fun library to summarise the result as dossier.json for the judges.
//
// Two delivery rules shape everything below:
//   1. The output directory is written first and is the only place written. In the
//      grader that is /output; locally MAKEFUN_OUTPUT_DIR stands in for it. The
//      repository this file sits in is read-only there, so nothing is ever written
//      beside main.ts.
//   2. A refusal from the dossier builder is reported, not hidden: the message
//      names the cap that was crossed and the process exits non-zero, while the
//      copied game and screenshots stay in place for inspection.
//
// Run it the way the grader does, or locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this competition: at most four screenshots, each at most
// 256 KiB, a bounded game tree, and a bounded dossier text. Passing them here
// means a local run refuses exactly what the grader would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Output first: create it, then copy the playable game and its screenshots in.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Then the dossier the judges read, written into the same output directory.
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  const shots = readdirSync(join(out, 'screenshots')).filter(n => !n.startsWith('.'));
  console.log(`lost-property-office: game, ${shots.length} screenshots (${shots.join(', ')}) ` +
    `and dossier.json written to ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`lost-property-office: dossier refused (${err.message})`);
  process.exitCode = 1;
}
