import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const gameId = process.argv[2] ?? 'train-of-thought';
const sourceDir = join(root, 'games', gameId);
const outDir = join(root, 'public', 'packages', gameId);

function sri(bytes) {
  return `sha256-${createHash('sha256').update(bytes).digest('base64')}`;
}

const gameJs = await readFile(join(sourceDir, 'game.js'));
const license = await readFile(join(sourceDir, 'LICENSE'));
const existingManifest = JSON.parse(await readFile(join(sourceDir, 'game.json'), 'utf8'));

const assets = [];
const archiveFiles = {
  'game.js': gameJs,
  LICENSE: license,
};

for (const asset of existingManifest.assets ?? []) {
  const bytes = await readFile(join(sourceDir, asset.path));
  archiveFiles[asset.path] = bytes;
  assets.push({
    path: asset.path,
    type: asset.type,
    integrity: sri(bytes),
  });
}

const manifest = {
  ...existingManifest,
  entry: {
    path: 'game.js',
    integrity: sri(gameJs),
  },
  assets,
};

const manifestBytes = Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`);
await writeFile(join(sourceDir, 'game.json'), manifestBytes);
archiveFiles['game.json'] = manifestBytes;

const archive = zipSync(archiveFiles);

await mkdir(outDir, { recursive: true });
await writeFile(join(outDir, 'game.zip'), archive);

const release = {
  id: manifest.id,
  version: manifest.version,
  sourceRevision: manifest.source.revision,
  artifact: {
    url: `/packages/${gameId}/game.zip`,
    integrity: sri(archive),
    sizeBytes: archive.byteLength,
  },
};

await writeFile(join(outDir, 'release.json'), `${JSON.stringify(release, null, 2)}\n`);
console.log(`Packed ${manifest.name} ${manifest.version} (${archive.byteLength} bytes)`);
console.log(JSON.stringify(release, null, 2));
