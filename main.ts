// Elang Ridge Run — the entrypoint (Node 22, standard library only).
//
// The game itself lives in game/ as plain static files a desktop browser
// loads offline. This program hands it in: it copies game/ and screenshots/
// from beside this file into the output directory and seals the dossier the
// judge reads, using the vendored make.fun library.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The run is deterministic: the same repository always writes the same
// bytes, so the grader's two runs agree.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

/** The repository root: this file sits beside game/ and screenshots/. */
const ROOT = fileURLToPath(new URL('.', import.meta.url));

/** The gate's own caps, from the kit: only text_max_bytes shapes the bytes. */
const DOSSIER_OPTIONS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** A dossier image name: letters, digits and . _ -, 1 to 128 characters. */
const SHOT_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** Stop with a message on stderr and the given exit code. */
function fail(message: string, code: number): never {
  process.stderr.write(`elang ridge run: ${message}\n`);
  process.exit(code);
}

/** The staged screenshots must be three or four well-named images. */
function checkShots(dir: string): void {
  if (!existsSync(dir)) fail('screenshots/ is missing: hand in 3 images', 1);
  const names = readdirSync(dir)
    .filter((name) => !name.startsWith('.') && statSync(join(dir, name)).isFile())
    .sort();
  if (names.length < 3 || names.length > 4) {
    fail(`screenshots/ holds ${names.length} images: hand in 3 or 4`, 1);
  }
  for (const name of names) {
    if (!SHOT_NAME.test(name)) fail(`screenshots/${name}: bad image name`, 1);
  }
}

/** Stage the game and seal the dossier. */
function main(): void {
  const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  const gameDir = join(ROOT, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    fail('game/index.html is missing', 1);
  }
  mkdirSync(out, { recursive: true });
  cpSync(gameDir, join(out, 'game'), { recursive: true });
  const shotsDir = join(ROOT, 'screenshots');
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(shotsDir)) cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });
  checkShots(join(out, 'screenshots'));

  writeFileSync(join(out, 'dossier.json'), buildDossier(out, DOSSIER_OPTIONS));
  process.stdout.write(`elang ridge run: game/ and screenshots/ staged in ${out}\n`);
}

main();
