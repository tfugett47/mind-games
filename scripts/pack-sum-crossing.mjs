// Verifies and packs Sum Crossing: node scripts/pack-sum-crossing.mjs [--check] [--revision <sha>]
// Kept separate from pack-game.mjs so it works with either version of that script.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync, zipSync } from 'fflate';
import { parse, solve } from './kakuro-solver.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const slug = 'sum-crossing';
const id = `io.github.tfugett47.${slug}`;
const src = join(root, 'games', slug);
const out = join(root, 'public', 'packages', slug);
const registryPath = join(root, 'public', 'registry.json');
const sri = (b) => `sha256-${createHash('sha256').update(b).digest('base64')}`;
const json = (v) => `${JSON.stringify(v, null, 2)}\n`;

const gameJs = await readFile(join(src, 'game.js'));
const icon = await readFile(join(src, 'assets', 'icon.svg'));
const license = await readFile(join(src, 'LICENSE'));

// Solver sanity check: this 2x2 has two solutions.
assert.equal(solve(parse(['...', '.12', '.21'])).solutions.length, 2);

const block = gameJs.toString().match(/const PUZZLES = (\[[\s\S]*?\n\]);/)[1];
const puzzles = new Function(`return ${block}`)();
assert.ok(puzzles.length >= 6);
assert.equal(new Set(puzzles.map((p) => p.id)).size, puzzles.length);
for (const level of ['easy', 'medium', 'hard']) assert.ok(puzzles.some((p) => p.level === level), `missing ${level}`);
for (const p of puzzles) {
  const model = parse(p.grid);
  const { solutions } = solve(model);
  assert.equal(solutions.length, 1, `${p.name} must have exactly one solution`);
  assert.deepEqual(solutions[0], model.cells.map((c) => c.value), `${p.name} solution mismatch`);
}
console.log(`${puzzles.length} puzzles verified unique`);

const registryText = await readFile(registryPath, 'utf8');
const registry = JSON.parse(registryText);

if (process.argv.includes('--check')) {
  const zip = await readFile(join(out, 'game.zip'));
  const release = JSON.parse(await readFile(join(out, 'release.json'), 'utf8'));
  const files = unzipSync(zip);
  const manifest = JSON.parse(Buffer.from(files['game.json']).toString());
  assert.equal(release.artifact.integrity, sri(zip));
  assert.equal(manifest.entry.integrity, sri(gameJs), 'game.js changed; repack');
  assert.equal(manifest.assets[0].integrity, sri(icon), 'icon changed; repack');
  assert.deepEqual(registry.games.find((g) => g.id === id)?.release, release);
  console.log('Package and registry match');
  process.exit(0);
}

const revFlag = process.argv.indexOf('--revision');
const previous = await readFile(join(src, 'game.json'), 'utf8').then(JSON.parse).catch(() => null);
const revision = revFlag > 0 ? process.argv[revFlag + 1] : previous?.source.revision ?? '0'.repeat(40);

const manifest = {
  manifestVersion: 1,
  id,
  version: '1.0.0',
  name: 'Sum Crossing',
  summary: 'A Kakuro puzzle book where crossing runs of digits must hit every sum.',
  description: 'Sum Crossing is a Kakuro game: a crossword built from sums. Fill each run with distinct digits from 1 to 9 so they add up to its clue. Nine original puzzles span Easy, Medium, and Hard, and a solver has confirmed each has exactly one solution. Pencil in notes, undo freely, and spot conflicts as you go. Solving is worth 1,000, 2,000, or 3,000 points by difficulty, plus 500 for beating par and 250 for solving without Check.',
  categories: ['math', 'problem-solving'],
  authors: [{ name: 'Tyler Fugett', url: 'https://github.com/tfugett47' }],
  license: 'MIT',
  source: { type: 'git', url: 'https://github.com/tfugett47/mind-games', revision },
  entry: { path: 'game.js', integrity: sri(gameJs) },
  assets: [{ path: 'assets/icon.svg', type: 'image/svg+xml', integrity: sri(icon) }],
  icon: 'assets/icon.svg',
  shell: { contractVersion: 1, supportedVersions: '>=0.1.0 <2.0.0' },
  display: { orientation: 'any', minimumViewport: { width: 320, height: 480 } },
  permissions: { storage: { reason: 'Remember which puzzles you have solved and your best times.' } },
  score: { revision: 1, label: 'Kakuro score', unit: 'points', higherIsBetter: true, minimum: 0, maximum: 3750 },
};
const manifestBytes = Buffer.from(json(manifest));
await writeFile(join(src, 'game.json'), manifestBytes);

const zip = zipSync({ 'game.json': manifestBytes, 'game.js': gameJs, LICENSE: license, 'assets/icon.svg': icon }, { mtime: new Date('2027-01-01T12:00:00') });
const release = { id, version: manifest.version, sourceRevision: revision, artifact: { url: `/packages/${slug}/game.zip`, integrity: sri(zip), sizeBytes: zip.byteLength } };
await mkdir(out, { recursive: true });
await writeFile(join(out, 'game.zip'), zip);
await writeFile(join(out, 'release.json'), json(release));

const entry = {
  ...manifest,
  artwork: `/catalog/${slug}.svg`,
  screenshots: [{ path: `/catalog/${slug}.svg`, alt: 'A Kakuro grid with diagonal sum clues and crossing digits.', caption: 'Original artwork for Sum Crossing.' }],
  featured: false,
  availability: 'available',
  updatedAt: '2027-01-02T01:00:00.000Z',
  release,
};
// Splice text so the rest of the registry keeps its formatting.
const body = `    {\n${Object.entries(entry).map(([k, v]) => `      ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n    },\n`;
const marker = `    {\n      "manifestVersion": 1,\n      "id": "${id}"`;
let start = registryText.indexOf(marker), end = start;
if (start >= 0) end = registryText.indexOf('\n    },\n', start) + 8;
else start = end = registryText.lastIndexOf('    {\n', registryText.indexOf('"org.example.signal-shift"'));
assert.ok(start > 0);
const next = registryText.slice(0, start) + body + registryText.slice(end);
JSON.parse(next);
await writeFile(registryPath, next);
console.log(`Packed ${manifest.name} (${zip.byteLength} bytes)`);
