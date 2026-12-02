// NEON HARVEST — the entrypoint (Node 22, standard library only).
// It hands the game in: checks the entry's shape first, then copies game/
// and screenshots/ from beside this file to /output (or MAKEFUN_OUTPUT_DIR
// outside the grader) and writes /output/dossier.json with the vendored
// make.fun library.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const gameDir = join(here, 'game');
const shotsDir = join(here, 'screenshots');

function fail(message) {
  console.error(`main.ts: ${message}`);
  process.exitCode = 1;
  return false;
}

// Recursively make a path writable (best effort): cpSync copies preserve
// the read-only modes of their source, so a later clean step could not
// remove them without this.
function makeWritable(path) {
  let st;
  try {
    st = lstatSync(path);
  } catch {
    return;
  }
  if (st.isDirectory()) {
    for (const name of readdirSync(path)) makeWritable(join(path, name));
  }
  try {
    chmodSync(path, st.isDirectory() ? 0o755 : 0o644);
  } catch {
    // Leave it: rmSync below will report the real failure.
  }
}

// Pre-flight: the shape the gate will check, before anything is copied.
const shotNames = existsSync(shotsDir)
  ? readdirSync(shotsDir).filter((name) => !name.startsWith('.') && lstatSync(join(shotsDir, name)).isFile()).sort()
  : [];
const shapeOk =
  existsSync(join(gameDir, 'index.html')) &&
  existsSync(shotsDir) &&
  shotNames.length >= 3 &&
  shotNames.length <= 4 &&
  shotNames.every((name) => /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name));

if (!existsSync(join(gameDir, 'index.html'))) {
  fail('game/index.html is missing beside main.ts');
} else if (!existsSync(shotsDir)) {
  fail('screenshots/ is missing beside main.ts');
} else if (shotNames.length < 3 || shotNames.length > 4) {
  fail(`screenshots/ holds ${shotNames.length} images (the gate wants 3 or 4)`);
} else if (!shapeOk) {
  fail('a screenshot name breaks the gate naming rule');
} else {
  // Start from a clean output directory so a stale dossier or screenshot
  // from an earlier run can never leak into this one. Empty its contents
  // without removing the directory itself: in the grader /output is a
  // mounted volume, and deleting the mount point fails (EACCES/EBUSY,
  // exit 1). Copies made by cpSync keep their read-only source modes, so
  // make each child writable first or a re-run cannot remove them.
  if (existsSync(out)) {
    for (const name of readdirSync(out)) {
      const child = join(out, name);
      makeWritable(child);
      rmSync(child, { recursive: true, force: true });
    }
  }
  mkdirSync(out, { recursive: true });
  cpSync(gameDir, join(out, 'game'), { recursive: true });
  cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });

  const caps = {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };
  try {
    const dossier = buildDossier(out, caps);
    // buildDossier returns bytes: decode before validating, so a bad dossier
    // fails loudly here, not in the grader.
    JSON.parse(Buffer.from(dossier).toString('utf8'));
    writeFileSync(join(out, 'dossier.json'), dossier);
    console.log(`main.ts: wrote ${out}/dossier.json (${dossier.length.toLocaleString('en-US')} bytes) from game/ and ${shotNames.length} screenshots (${shotNames.join(', ')})`);
  } catch (err) {
    if (err instanceof DossierError) {
      fail(`no dossier.json written: ${err.message}`);
    } else {
      throw err;
    }
  }
}
