// Monsoon Derby — the entrypoint: hand the game in.
// Copies game/ and screenshots/ from this repository to the output directory
// and writes dossier.json there with buildDossier from vendor/makefun-game.ts.
// Node 22, standard library only; deterministic: two runs write the same bytes.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(new URL('./main.ts', import.meta.url)));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const GAME_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function copySorted(src: string, dest: string): number {
  let files = 0;
  mkdirSync(dest, { recursive: true });
  const entries = readdirSync(src, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  );
  for (const entry of entries) {
    const from = join(src, entry.name);
    const to = join(dest, entry.name);
    if (entry.isDirectory()) {
      files += copySorted(from, to);
    } else if (entry.isFile()) {
      cpSync(from, to);
      files += 1;
    }
  }
  return files;
}

function main(): void {
  const gameDir = join(repoRoot, 'game');
  const shotsDir = join(repoRoot, 'screenshots');
  if (!existsSync(gameDir)) throw new Error('game/ is missing from the repository');
  if (!existsSync(shotsDir)) throw new Error('screenshots/ is missing from the repository');

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  const gameFiles = copySorted(gameDir, join(outDir, 'game'));
  const shotFiles = copySorted(shotsDir, join(outDir, 'screenshots'));

  const dossier = buildDossier(outDir, GAME_CAPS);
  writeFileSync(join(outDir, 'dossier.json'), dossier);

  const size = statSync(join(outDir, 'dossier.json')).size;
  console.log(`Monsoon Derby: ${gameFiles} game files, ${shotFiles} screenshots, dossier.json ${size} bytes -> ${outDir}`);
}

main();
