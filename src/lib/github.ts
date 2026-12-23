import { extractPackage, PackageError } from './package';
import type { InstallationSource, PackageCandidate, ReleaseRecord } from '../types/game';

interface GitHubAsset {
  name: string;
  browser_download_url: string;
}

interface GitHubRelease {
  id: number;
  url: string;
  html_url: string;
  tag_name: string;
  draft: boolean;
  prerelease: boolean;
  published_at: string | null;
  body: string | null;
  assets: GitHubAsset[];
}

export interface GitHubTarget {
  repositoryUrl: string;
  releaseApiUrl?: string;
}

export type FetchProgress = (received: number, total?: number) => void;

async function fetchJson<T>(url: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Accept: 'application/vnd.github+json' },
      credentials: 'omit',
      cache: 'no-store',
    });
  } catch {
    throw new PackageError('NETWORK_UNAVAILABLE', 'GitHub could not be reached. Check your connection and try again.');
  }
  if (!response.ok) {
    if (response.status === 404) {
      throw new PackageError('NOT_FOUND', 'The repository or release was not found. Only public GitHub repositories are supported.');
    }
    const message = response.status === 403
      ? 'GitHub rate-limited the request. Try again later or open the release in your browser.'
      : `GitHub returned HTTP ${response.status}.`;
    throw new PackageError('NETWORK_UNAVAILABLE', message);
  }
  return response.json() as Promise<T>;
}

export function parseGitHubTarget(input: string): GitHubTarget {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new PackageError('PACKAGE_INVALID', 'Enter a complete HTTPS GitHub repository or release URL.', 'url');
  }
  if (url.protocol !== 'https:' || url.hostname !== 'github.com') {
    throw new PackageError('PACKAGE_INVALID', 'Only public HTTPS github.com repository or release URLs are supported.', 'url');
  }
  const parts = url.pathname.split('/').filter(Boolean);
  if (parts.length < 2) throw new PackageError('PACKAGE_INVALID', 'The URL must include both a repository owner and name.', 'url');
  const owner = parts[0];
  const repository = parts[1].replace(/\.git$/, '');
  if (!owner || !repository) throw new PackageError('PACKAGE_INVALID', 'The repository URL is incomplete.', 'url');
  const repositoryUrl = `https://github.com/${owner}/${repository}`;
  if (parts.length >= 4 && parts[2] === 'releases' && parts[3] === 'tag' && parts[4]) {
    const tag = decodeURIComponent(parts.slice(4).join('/'));
    return {
      repositoryUrl,
      releaseApiUrl: `https://api.github.com/repos/${owner}/${repository}/releases/tags/${encodeURIComponent(tag)}`,
    };
  }
  if (parts.length > 2) throw new PackageError('PACKAGE_INVALID', 'Use a repository root URL or a /releases/tag/ URL.', 'url');
  return { repositoryUrl };
}

function repositoryFromApiUrl(apiUrl: string): string {
  const match = /^https:\/\/api\.github\.com\/repos\/([^/]+)\/([^/]+)\/releases\/(?:\d+|tags\/[^/]+)$/.exec(apiUrl);
  if (!match) throw new PackageError('PACKAGE_INVALID', 'The saved GitHub release source is invalid.');
  return `https://github.com/${match[1]}/${match[2]}`;
}

async function resolveRelease(target: GitHubTarget): Promise<GitHubRelease> {
  if (target.releaseApiUrl) {
    const release = await fetchJson<GitHubRelease>(target.releaseApiUrl);
    if (release.draft) throw new PackageError('PACKAGE_INVALID', 'Draft releases cannot be installed.');
    return release;
  }
  const repository = new URL(target.repositoryUrl).pathname.split('/').filter(Boolean);
  const releases = await fetchJson<GitHubRelease[]>(`https://api.github.com/repos/${repository[0]}/${repository[1]}/releases?per_page=100`);
  const release = releases.find((candidate) => !candidate.draft && !candidate.prerelease);
  if (!release) throw new PackageError('PACKAGE_INVALID', 'This repository has no public, non-prerelease GitHub release.');
  return release;
}

function parseReleaseRecord(value: unknown, release: GitHubRelease): ReleaseRecord {
  const record = value as ReleaseRecord;
  if (!record || typeof record !== 'object' || typeof record.id !== 'string' || typeof record.version !== 'string' ||
    typeof record.sourceRevision !== 'string' || !record.artifact || typeof record.artifact.url !== 'string' ||
    typeof record.artifact.integrity !== 'string' || !Number.isInteger(record.artifact.sizeBytes) || record.artifact.sizeBytes <= 0) {
    throw new PackageError('PACKAGE_INVALID', 'release.json is missing a valid ID, version, source revision, or artifact record.', 'release.json');
  }
  const archive = release.assets.find((asset) => asset.name === 'game.zip');
  const metadata = release.assets.find((asset) => asset.name === 'release.json');
  if (!archive || !metadata) throw new PackageError('PACKAGE_INVALID', 'The GitHub release must contain both game.zip and release.json.', 'release.json');
  if (record.artifact.url !== archive.browser_download_url) {
    throw new PackageError('PACKAGE_INVALID', 'release.json must point to game.zip on the same GitHub release.', 'artifact.url');
  }
  return record;
}

async function download(url: string, expectedSize: number, onProgress?: FetchProgress): Promise<Uint8Array> {
  let response: Response;
  try {
    response = await fetch(url, { credentials: 'omit', cache: 'no-store' });
  } catch {
    throw new PackageError('NETWORK_UNAVAILABLE', 'The package download failed. Check your connection and try again.');
  }
  if (response.status === 404) throw new PackageError('NOT_FOUND', 'The repository or release was not found. Only public GitHub repositories are supported.');
  if (!response.ok) throw new PackageError('NETWORK_UNAVAILABLE', `The package download returned HTTP ${response.status}.`);
  const total = Number(response.headers.get('content-length')) || expectedSize;
  let bytes: Uint8Array;
  if (!response.body) {
    bytes = new Uint8Array(await response.arrayBuffer());
  } else {
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;
    onProgress?.(0, total);
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.byteLength;
      onProgress?.(received, total);
    }
    bytes = new Uint8Array(received);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
  }
  if (bytes.byteLength !== expectedSize) {
    throw new PackageError('PACKAGE_INVALID', `The downloaded archive is ${bytes.byteLength} bytes, but release.json lists ${expectedSize} bytes.`, 'artifact.sizeBytes');
  }
  return bytes;
}

async function packageFromRelease(release: GitHubRelease, repositoryUrl: string, reviewed: boolean, onProgress?: FetchProgress): Promise<PackageCandidate> {
  const metadata = release.assets.find((asset) => asset.name === 'release.json');
  if (!metadata) throw new PackageError('PACKAGE_INVALID', 'The selected release does not contain release.json.', 'release.json');
  let rawRecord: unknown;
  try {
    rawRecord = await fetchJson<unknown>(metadata.browser_download_url);
  } catch (error) {
    if (error instanceof PackageError && (error.code === 'NETWORK_UNAVAILABLE' || error.code === 'NOT_FOUND')) throw error;
    throw new PackageError('PACKAGE_INVALID', 'release.json is not valid JSON.', 'release.json');
  }
  const releaseRecord = parseReleaseRecord(rawRecord, release);
  const archive = await download(releaseRecord.artifact.url, releaseRecord.artifact.sizeBytes, onProgress);
  const source: InstallationSource = {
    kind: reviewed ? 'marketplace' : 'direct',
    repositoryUrl,
    releaseUrl: release.html_url,
    releaseApiUrl: release.url,
    reviewed,
  };
  return extractPackage(archive, releaseRecord, source);
}

export async function fetchGitHubPackage(input: string, reviewed = false, onProgress?: FetchProgress): Promise<PackageCandidate> {
  const target = parseGitHubTarget(input);
  const release = await resolveRelease(target);
  return packageFromRelease(release, target.repositoryUrl, reviewed, onProgress);
}

export async function fetchPackageUpdate(source: InstallationSource, onProgress?: FetchProgress): Promise<PackageCandidate> {
  const release = await resolveRelease({ repositoryUrl: source.repositoryUrl });
  return packageFromRelease(release, source.repositoryUrl, source.reviewed, onProgress);
}

export async function fetchCatalogPackage(repositoryUrl: string, releaseApiUrl: string, onProgress?: FetchProgress): Promise<PackageCandidate> {
  const release = await fetchJson<GitHubRelease>(releaseApiUrl);
  return packageFromRelease(release, repositoryUrl || repositoryFromApiUrl(releaseApiUrl), true, onProgress);
}
