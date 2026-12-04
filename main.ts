// Vela Deep — the hand-in program (Node 22, standard library only).
//
// The game itself is the game/ folder beside this file: plain static files a
// desktop browser opens offline. This program hands it in the way make.fun
// asks: it copies game/ and screenshots/ into the output directory and writes
// dossier.json there with the kit's vendored buildDossier, which summarises
// the entry for the judges and refuses entries that break the caps.
//
// Run it locally the same way the grader does, with an output directory:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Fail early with a readable message when the game tree is missing, instead
// of letting cpSync throw a raw ENOENT at the grader.
const gameDir = join(repoRoot, 'game');
if (!existsSync(gameDir)) {
  console.error('vela-deep: no game/ folder beside main.ts — nothing to hand in');
  process.exit(1);
}

function countFiles(dir: string): number {
  let n = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    n += entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1;
  }
  return n;
}

// The scorer's caps for a game entry: dossier text budget, at most 4
// screenshots of at most 256 KiB each, and the game tree's own limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000
};

mkdirSync(outputDir, { recursive: true });
cpSync(gameDir, join(outputDir, 'game'), { recursive: true });

const shotsDir = join(repoRoot, 'screenshots');
let shotCount = 0;
if (existsSync(shotsDir)) {
  cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });
  shotCount = readdirSync(shotsDir).filter((name) => /\.(png|jpe?g)$/i.test(name)).length;
}
console.log(
  'vela-deep: copied ' + countFiles(gameDir) + ' game file(s) and ' + shotCount + ' screenshot(s)'
);

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log('vela-deep: dossier.json written to ' + outputDir);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('vela-deep: buildDossier refused this entry: ' + err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
