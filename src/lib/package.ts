import { unzipSync } from 'fflate';
import { verifyIntegrity } from './integrity';
import { supportsVersion } from './semver';
import {
  CATEGORY_DEFINITIONS,
  type GameManifest,
  type GameResult,
  type InstallationSource,
  type PackageCandidate,
  type ReleaseRecord,
} from '../types/game';

export const SHELL_VERSION = '0.1.0';
export const CONTRACT_VERSION = 1;
export const STORAGE_QUOTA_BYTES = 1_048_576;
const MAX_ARCHIVE_BYTES = 25 * 1024 * 1024;
const MAX_EXTRACTED_BYTES = 50 * 1024 * 1024;
const MAX_FILES = 100;
const PACKAGE_ID = /^[a-z0-9][a-z0-9-]*(\.[a-z0-9][a-z0-9-]*)+$/;
const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const SRI_SHA256 = /^sha256-[A-Za-z0-9+/]{43}=$/;
const HOSTNAME = /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/;
const CATEGORIES = new Set<string>(CATEGORY_DEFINITIONS.map((category) => category.id));
const MANIFEST_FIELDS = new Set([
  'manifestVersion', 'id', 'version', 'name', 'summary', 'description', 'categories', 'authors',
  'license', 'source', 'entry', 'assets', 'icon', 'shell', 'display', 'permissions', 'score',
]);

export class PackageError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly field?: string,
  ) {
    super(message);
    this.name = 'PackageError';
  }
}

function assert(condition: unknown, message: string, field?: string, code = 'PACKAGE_INVALID'): asserts condition {
  if (!condition) throw new PackageError(code, message, field);
}

function record(value: unknown, field: string): Record<string, unknown> {
  assert(typeof value === 'object' && value !== null && !Array.isArray(value), `${field} must be an object.`, field);
  return value as Record<string, unknown>;
}

function string(value: unknown, field: string, maximum: number): string {
  assert(typeof value === 'string' && value.length > 0 && value.length <= maximum, `${field} must contain 1–${maximum} characters.`, field);
  return value;
}

function safePath(value: unknown, field: string): string {
  const path = string(value, field, 260);
  assert(
    !path.startsWith('/') && !path.includes('\\') && !path.includes('\0') &&
      path.split('/').every((segment) => segment && segment !== '.' && segment !== '..') &&
      path.normalize('NFC') === path,
    `${field} is not a safe, normalized relative path.`,
    field,
  );
  return path;
}

export function validateManifest(input: unknown): GameManifest {
  const manifest = record(input, 'game.json');
  for (const key of Object.keys(manifest)) assert(MANIFEST_FIELDS.has(key), `Unknown manifest field: ${key}.`, key);
  assert(manifest.manifestVersion === 1, 'manifestVersion must be 1.', 'manifestVersion');
  const id = string(manifest.id, 'id', 160);
  assert(PACKAGE_ID.test(id), 'id must be a lowercase reverse-DNS identifier.', 'id');
  const version = string(manifest.version, 'version', 80);
  assert(SEMVER.test(version), 'version must be a semantic version.', 'version');
  string(manifest.name, 'name', 60);
  string(manifest.summary, 'summary', 160);
  string(manifest.description, 'description', 4000);
  assert(Array.isArray(manifest.categories) && manifest.categories.length > 0, 'At least one category is required.', 'categories');
  for (const category of manifest.categories) {
    assert(typeof category === 'string' && CATEGORIES.has(category), `Unsupported category: ${String(category)}.`, 'categories');
  }
  assert(Array.isArray(manifest.authors) && manifest.authors.length > 0, 'At least one author is required.', 'authors');
  for (const [index, authorValue] of manifest.authors.entries()) {
    const author = record(authorValue, `authors[${index}]`);
    string(author.name, `authors[${index}].name`, 100);
    if (author.url !== undefined) {
      const url = new URL(string(author.url, `authors[${index}].url`, 500));
      assert(url.protocol === 'https:', 'Author URLs must use HTTPS.', `authors[${index}].url`);
    }
  }
  string(manifest.license, 'license', 80);

  const source = record(manifest.source, 'source');
  assert(source.type === 'git', 'source.type must be git.', 'source.type');
  const sourceUrl = new URL(string(source.url, 'source.url', 500));
  assert(sourceUrl.protocol === 'https:' && sourceUrl.hostname === 'github.com', 'source.url must be a public HTTPS GitHub URL.', 'source.url');
  assert(typeof source.revision === 'string' && /^[a-f0-9]{40}$/.test(source.revision), 'source.revision must be a full Git commit hash.', 'source.revision');

  const entry = record(manifest.entry, 'entry');
  assert(entry.path === 'game.js', 'The version 1 entry path must be game.js.', 'entry.path');
  assert(typeof entry.integrity === 'string' && SRI_SHA256.test(entry.integrity), 'entry.integrity must be a SHA-256 SRI hash.', 'entry.integrity');
  assert(Array.isArray(manifest.assets), 'assets must be an array.', 'assets');
  const paths = new Set<string>();
  for (const [index, assetValue] of manifest.assets.entries()) {
    const asset = record(assetValue, `assets[${index}]`);
    const path = safePath(asset.path, `assets[${index}].path`);
    const normalizedKey = path.normalize('NFKC').toLowerCase();
    assert(!paths.has(normalizedKey), `Duplicate or colliding asset path: ${path}.`, `assets[${index}].path`);
    paths.add(normalizedKey);
    string(asset.type, `assets[${index}].type`, 120);
    assert(!/(?:javascript|ecmascript|wasm|html)/i.test(String(asset.type)), 'Assets cannot contain executable code or HTML.', `assets[${index}].type`);
    assert(!/\.(?:html?|m?js|cjs|wasm)$/i.test(path), 'Assets cannot contain executable code or HTML.', `assets[${index}].path`);
    assert(typeof asset.integrity === 'string' && SRI_SHA256.test(asset.integrity), 'Asset integrity must be a SHA-256 SRI hash.', `assets[${index}].integrity`);
  }
  const icon = safePath(manifest.icon, 'icon');
  assert(manifest.assets.some((asset) => record(asset, 'assets[]').path === icon), 'icon must reference a declared asset.', 'icon');

  const shell = record(manifest.shell, 'shell');
  assert(shell.contractVersion === CONTRACT_VERSION, `This package requires runtime contract ${String(shell.contractVersion)}.`, 'shell.contractVersion', 'UNSUPPORTED_SHELL');
  assert(typeof shell.supportedVersions === 'string' && shell.supportedVersions.length <= 120, 'shell.supportedVersions must be a semver range.', 'shell.supportedVersions');
  try {
    assert(supportsVersion(shell.supportedVersions, SHELL_VERSION), `This package does not support shell ${SHELL_VERSION}.`, 'shell.supportedVersions', 'UNSUPPORTED_SHELL');
  } catch (error) {
    if (error instanceof PackageError) throw error;
    throw new PackageError('PACKAGE_INVALID', 'shell.supportedVersions is invalid.', 'shell.supportedVersions');
  }

  const display = record(manifest.display, 'display');
  assert(['portrait', 'landscape', 'any'].includes(String(display.orientation)), 'display.orientation is invalid.', 'display.orientation');
  const viewport = record(display.minimumViewport, 'display.minimumViewport');
  for (const key of ['width', 'height']) {
    assert(typeof viewport[key] === 'number' && Number.isInteger(viewport[key]) && viewport[key] >= 240 && viewport[key] <= 4096, `minimumViewport.${key} must be a supported CSS-pixel size.`, `display.minimumViewport.${key}`);
  }

  if (manifest.permissions !== undefined) {
    const permissions = record(manifest.permissions, 'permissions');
    for (const key of Object.keys(permissions)) assert(['storage', 'network'].includes(key), `Unknown permission: ${key}.`, `permissions.${key}`);
    if (permissions.storage !== undefined) string(record(permissions.storage, 'permissions.storage').reason, 'permissions.storage.reason', 500);
    if (permissions.network !== undefined) {
      const network = record(permissions.network, 'permissions.network');
      string(network.reason, 'permissions.network.reason', 500);
      assert(Array.isArray(network.hosts) && network.hosts.length > 0, 'Network permission requires at least one host.', 'permissions.network.hosts');
      for (const [index, host] of network.hosts.entries()) {
        assert(typeof host === 'string' && HOSTNAME.test(host) && host === host.toLowerCase(), 'Network hosts must be lowercase DNS hostnames without wildcards.', `permissions.network.hosts[${index}]`);
      }
    }
  }

  if (manifest.score !== undefined) {
    const score = record(manifest.score, 'score');
    assert(typeof score.revision === 'number' && Number.isInteger(score.revision) && score.revision > 0, 'score.revision must be a positive integer.', 'score.revision');
    string(score.label, 'score.label', 100);
    if (score.unit !== undefined) string(score.unit, 'score.unit', 40);
    assert(typeof score.higherIsBetter === 'boolean', 'score.higherIsBetter must be a boolean.', 'score.higherIsBetter');
    for (const key of ['minimum', 'maximum']) {
      if (score[key] !== undefined) assert(typeof score[key] === 'number' && Number.isFinite(score[key]), `score.${key} must be finite.`, `score.${key}`);
    }
  }
  return manifest as unknown as GameManifest;
}

export async function extractPackage(
  archive: Uint8Array,
  release: ReleaseRecord,
  source: InstallationSource,
): Promise<PackageCandidate> {
  assert(archive.byteLength <= MAX_ARCHIVE_BYTES, 'The package exceeds the 25 MB archive limit.', undefined, 'PACKAGE_INVALID');
  assert(archive.byteLength === release.artifact.sizeBytes, `The downloaded archive is ${archive.byteLength} bytes, but release.json lists ${release.artifact.sizeBytes} bytes.`, 'artifact.sizeBytes');
  assert(await verifyIntegrity(archive, release.artifact.integrity), 'The downloaded archive does not match release.json.', 'artifact.integrity', 'INTEGRITY_MISMATCH');
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(archive);
  } catch {
    throw new PackageError('PACKAGE_INVALID', 'game.zip is not a readable ZIP archive.');
  }
  const entries = Object.entries(files).filter(([path]) => !path.endsWith('/'));
  assert(entries.length > 0 && entries.length <= MAX_FILES, `The package must contain 1–${MAX_FILES} files.`);
  assert(entries.reduce((total, [, bytes]) => total + bytes.byteLength, 0) <= MAX_EXTRACTED_BYTES, 'The package exceeds the 50 MB extracted-size limit.');
  const fileMap = new Map<string, Uint8Array>();
  for (const [rawPath, bytes] of entries) {
    const path = safePath(rawPath, 'archive');
    const key = path.normalize('NFKC').toLowerCase();
    assert(![...fileMap.keys()].some((existing) => existing.normalize('NFKC').toLowerCase() === key), `Duplicate or colliding package path: ${path}.`);
    fileMap.set(path, bytes);
  }
  const manifestBytes = fileMap.get('game.json');
  const entryBytes = fileMap.get('game.js');
  assert(manifestBytes && entryBytes, 'game.json and game.js must be at archive root.');
  let rawManifest: unknown;
  try {
    rawManifest = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(manifestBytes));
  } catch {
    throw new PackageError('PACKAGE_INVALID', 'game.json must be valid UTF-8 JSON.', 'game.json');
  }
  const manifest = validateManifest(rawManifest);
  assert(release.id === manifest.id && release.version === manifest.version && release.sourceRevision === manifest.source.revision, 'release.json does not match the embedded manifest.', 'release.json');
  if (source.repositoryUrl) {
    assert(manifest.source.url.replace(/\/$/, '') === source.repositoryUrl.replace(/\/$/, ''), 'The package source repository does not match the fetched repository.', 'source.url');
  }
  assert(await verifyIntegrity(entryBytes, manifest.entry.integrity), 'game.js does not match its manifest hash.', 'entry.integrity', 'INTEGRITY_MISMATCH');

  const allowedPaths = new Set(['game.json', 'game.js', 'LICENSE', 'NOTICE', ...manifest.assets.map((asset) => asset.path)]);
  for (const path of fileMap.keys()) assert(allowedPaths.has(path), `Undeclared package file: ${path}.`, path);
  assert(fileMap.has('LICENSE'), 'The package must include its open-source LICENSE text.', 'LICENSE');
  const assets = [] as PackageCandidate['assets'];
  for (const asset of manifest.assets) {
    const bytes = fileMap.get(asset.path);
    assert(bytes, `Declared asset is missing: ${asset.path}.`, asset.path);
    assert(await verifyIntegrity(bytes, asset.integrity), `${asset.path} does not match its manifest hash.`, asset.path, 'INTEGRITY_MISMATCH');
    assets.push({ path: asset.path, type: asset.type, bytes });
  }
  let entry: string;
  try {
    entry = new TextDecoder('utf-8', { fatal: true }).decode(entryBytes);
  } catch {
    throw new PackageError('PACKAGE_INVALID', 'game.js must be valid UTF-8.', 'entry.path');
  }
  return { manifest, entry, assets, release, source };
}

export function validateGameResult(input: unknown, manifest: GameManifest): GameResult {
  const result = record(input, 'result');
  assert(Number.isInteger(result.durationMs) && Number(result.durationMs) >= 0, 'durationMs must be a non-negative integer.', 'durationMs', 'INVALID_RESULT');
  if (result.mode !== undefined) string(result.mode, 'mode', 80);
  if (manifest.score) {
    const score = record(result.score, 'score');
    assert(typeof score.value === 'number' && Number.isFinite(score.value), 'A finite score.value is required.', 'score.value', 'INVALID_RESULT');
    if (manifest.score.minimum !== undefined) assert(score.value >= manifest.score.minimum, 'The score is below its declared minimum.', 'score.value', 'INVALID_RESULT');
    if (manifest.score.maximum !== undefined) assert(score.value <= manifest.score.maximum, 'The score is above its declared maximum.', 'score.value', 'INVALID_RESULT');
  } else {
    assert(result.score === undefined, 'This game did not declare a primary score.', 'score', 'INVALID_RESULT');
  }
  assert(Array.isArray(result.lines), 'lines must be an array.', 'lines', 'INVALID_RESULT');
  for (const [index, lineValue] of result.lines.entries()) {
    const line = record(lineValue, `lines[${index}]`);
    string(line.id, `lines[${index}].id`, 100);
    string(line.label, `lines[${index}].label`, 200);
    assert(['string', 'number'].includes(typeof line.value), 'Result line values must be strings or numbers.', `lines[${index}].value`, 'INVALID_RESULT');
    if (line.calculation !== undefined) string(line.calculation, `lines[${index}].calculation`, 200);
  }
  if (result.stats !== undefined) {
    const stats = record(result.stats, 'stats');
    for (const [key, value] of Object.entries(stats)) {
      assert(key.length <= 100 && (value === null || ['string', 'number', 'boolean'].includes(typeof value)), 'Stats must contain scalar JSON values.', `stats.${key}`, 'INVALID_RESULT');
      if (typeof value === 'number') assert(Number.isFinite(value), 'Numeric stats must be finite.', `stats.${key}`, 'INVALID_RESULT');
    }
  }
  return result as unknown as GameResult;
}
