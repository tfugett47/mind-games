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
const icon = await readFile(join(sourceDir, 'assets', 'icon.svg'));
const license = await readFile(join(sourceDir, 'LICENSE'));

const manifest = {
  manifestVersion: 1,
  id: 'io.github.tfugett47.train-of-thought',
  version: '1.0.0',
  name: 'Train of Thought',
  summary: 'Route yard trains to Tide, Grove, Kiln, and Peak before the two-minute clock ends.',
  description: 'A night yard sends marked trains toward four platforms. Tap the brass switches to set each route. A correct platform is worth 100. If every needed switch was already set before the train entered that approach, the route is planned ahead and worth 50 more. Every 5 correct routes in a row pays a 250 streak bonus. A miss scores 0, resets the streak, and never subtracts points. Rounds last two minutes, and later trains arrive faster.',
  categories: ['attention'],
  authors: [{ name: 'Tyler Fugett', url: 'https://github.com/tfugett47' }],
  license: 'MIT',
  source: {
    type: 'git',
    url: 'https://github.com/tfugett47/mind-games',
    revision: '3a4937ef76dafdda7604379e91d0893d24392f74',
  },
  entry: {
    path: 'game.js',
    integrity: sri(gameJs),
  },
  assets: [
    {
      path: 'assets/icon.svg',
      type: 'image/svg+xml',
      integrity: sri(icon),
    },
  ],
  icon: 'assets/icon.svg',
  shell: {
    contractVersion: 1,
    supportedVersions: '>=0.1.0 <2.0.0',
  },
  display: {
    orientation: 'any',
    minimumViewport: { width: 320, height: 480 },
  },
  permissions: {
    storage: {
      reason: 'Reserved for later tutorial and layout preferences.',
    },
  },
  score: {
    revision: 1,
    label: 'Route score',
    unit: 'points',
    higherIsBetter: true,
    minimum: 0,
  },
};

const manifestBytes = Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`);
await writeFile(join(sourceDir, 'game.json'), manifestBytes);

const archive = zipSync({
  'game.json': manifestBytes,
  'game.js': gameJs,
  LICENSE: license,
  'assets/icon.svg': icon,
});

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
