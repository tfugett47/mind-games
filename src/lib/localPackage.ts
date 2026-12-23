import { sha256Sri } from './integrity';
import { extractPackage, PackageError } from './package';
import type { InstallationSource, PackageCandidate, ReleaseRecord } from '../types/game';
import type { FetchProgress } from './github';

export function isLocalPackageUrl(url: string): boolean {
  if (url.startsWith('/') && !url.startsWith('//')) return true;
  try {
    return new URL(url, window.location.origin).origin === window.location.origin;
  } catch {
    return false;
  }
}

export function siblingReleaseUrl(artifactUrl: string): string {
  return artifactUrl.replace(/game\.zip(?:$|\?)/, 'release.json');
}

async function readBytes(url: string, expectedSize?: number, onProgress?: FetchProgress): Promise<Uint8Array> {
  let response: Response;
  try {
    response = await fetch(url, { credentials: 'omit', cache: 'no-store' });
  } catch {
    throw new PackageError('NETWORK_UNAVAILABLE', 'The local package could not be read.');
  }
  if (response.status === 404) throw new PackageError('NOT_FOUND', 'The local package file was not found.', url);
  if (!response.ok) throw new PackageError('NETWORK_UNAVAILABLE', `The local package returned HTTP ${response.status}.`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  onProgress?.(bytes.byteLength, expectedSize ?? bytes.byteLength);
  if (expectedSize !== undefined && bytes.byteLength !== expectedSize) {
    throw new PackageError('PACKAGE_INVALID', `The downloaded archive is ${bytes.byteLength} bytes, but release.json lists ${expectedSize} bytes.`, 'artifact.sizeBytes');
  }
  return bytes;
}

function parseReleaseRecord(value: unknown): ReleaseRecord {
  const record = value as ReleaseRecord;
  if (!record || typeof record !== 'object' || typeof record.id !== 'string' || typeof record.version !== 'string' ||
    typeof record.sourceRevision !== 'string' || !record.artifact || typeof record.artifact.url !== 'string' ||
    typeof record.artifact.integrity !== 'string' || !Number.isInteger(record.artifact.sizeBytes) || record.artifact.sizeBytes <= 0) {
    throw new PackageError('PACKAGE_INVALID', 'release.json is missing a valid ID, version, source revision, or artifact record.', 'release.json');
  }
  return record;
}

export async function fetchSameOriginPackage(releaseUrl: string, reviewed: boolean, onProgress?: FetchProgress): Promise<PackageCandidate> {
  let raw: unknown;
  try {
    const response = await fetch(releaseUrl, { credentials: 'omit', cache: 'no-store' });
    if (response.status === 404) throw new PackageError('NOT_FOUND', 'The local release record was not found.', 'release.json');
    if (!response.ok) throw new PackageError('NETWORK_UNAVAILABLE', 'The local release record could not be loaded.');
    raw = await response.json();
  } catch (error) {
    if (error instanceof PackageError) throw error;
    throw new PackageError('PACKAGE_INVALID', 'release.json is not valid JSON.', 'release.json');
  }
  const release = parseReleaseRecord(raw);
  if (!isLocalPackageUrl(release.artifact.url)) {
    throw new PackageError('PACKAGE_INVALID', 'A same-origin install requires a local game.zip URL.', 'artifact.url');
  }
  const archive = await readBytes(release.artifact.url, release.artifact.sizeBytes, onProgress);
  const source: InstallationSource = {
    kind: reviewed ? 'marketplace' : 'direct',
    repositoryUrl: '',
    releaseUrl,
    releaseApiUrl: releaseUrl,
    reviewed,
  };
  const candidate = await extractPackage(archive, release, { ...source, repositoryUrl: '' });
  return {
    ...candidate,
    source: { ...source, repositoryUrl: candidate.manifest.source.url },
  };
}

async function synthesizeRelease(archive: Uint8Array): Promise<ReleaseRecord> {
  const { unzipSync } = await import('fflate');
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(archive);
  } catch {
    throw new PackageError('PACKAGE_INVALID', 'game.zip is not a readable ZIP archive.');
  }
  const manifestBytes = files['game.json'];
  if (!manifestBytes) throw new PackageError('PACKAGE_INVALID', 'game.json must be at archive root.', 'game.json');
  let manifest: { id?: string; version?: string; source?: { revision?: string } };
  try {
    manifest = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(manifestBytes)) as typeof manifest;
  } catch {
    throw new PackageError('PACKAGE_INVALID', 'game.json must be valid UTF-8 JSON.', 'game.json');
  }
  if (!manifest.id || !manifest.version || !manifest.source?.revision) {
    throw new PackageError('PACKAGE_INVALID', 'game.json is missing id, version, or source.revision.', 'game.json');
  }
  return {
    id: manifest.id,
    version: manifest.version,
    sourceRevision: manifest.source.revision,
    artifact: {
      url: 'local:game.zip',
      integrity: await sha256Sri(archive),
      sizeBytes: archive.byteLength,
    },
  };
}

export async function packageFromLocalFiles(archive: Uint8Array, releaseJson?: unknown): Promise<PackageCandidate> {
  const release = releaseJson === undefined ? await synthesizeRelease(archive) : parseReleaseRecord(releaseJson);
  const extracted = await extractPackage(archive, { ...release, artifact: { ...release.artifact, sizeBytes: archive.byteLength, integrity: release.artifact.integrity } }, {
    kind: 'direct',
    repositoryUrl: '',
    releaseUrl: 'local-file',
    releaseApiUrl: 'local-file',
    reviewed: false,
  });
  return {
    ...extracted,
    release: { ...extracted.release, artifact: { ...extracted.release.artifact, sizeBytes: archive.byteLength } },
    source: {
      kind: 'direct',
      repositoryUrl: extracted.manifest.source.url,
      releaseUrl: 'local-file',
      releaseApiUrl: 'local-file',
      reviewed: false,
    },
  };
}
