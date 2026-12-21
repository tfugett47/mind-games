export const CATEGORY_DEFINITIONS = [
  { id: 'attention', name: 'Attention', description: 'Track changing information and act at the right moment.' },
  { id: 'speed', name: 'Speed', description: 'Make quick, accurate decisions under friendly time pressure.' },
  { id: 'memory', name: 'Memory', description: 'Hold, recognize, and recall patterns, objects, and sequences.' },
  { id: 'math', name: 'Math', description: 'Practice arithmetic, expressions, and numerical reasoning.' },
  { id: 'problem-solving', name: 'Problem Solving', description: 'Find rules, plan routes, and reason through new situations.' },
  { id: 'language', name: 'Language', description: 'Play with vocabulary, phrases, and verbal patterns.' },
  { id: 'relaxing', name: 'Relaxing', description: 'Solve tactile puzzles at your own pace.' },
] as const;

export type CategoryId = (typeof CATEGORY_DEFINITIONS)[number]['id'];
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export interface ManifestAsset {
  path: string;
  type: string;
  integrity: string;
}

export interface GameManifest {
  manifestVersion: 1;
  id: string;
  version: string;
  name: string;
  summary: string;
  description: string;
  categories: CategoryId[];
  authors: Array<{ name: string; url?: string }>;
  license: string;
  source: {
    type: 'git';
    url: string;
    revision: string;
  };
  entry: {
    path: 'game.js';
    integrity: string;
  };
  assets: ManifestAsset[];
  icon: string;
  shell: {
    contractVersion: 1;
    supportedVersions: string;
  };
  display: {
    orientation: 'portrait' | 'landscape' | 'any';
    minimumViewport: { width: number; height: number };
  };
  permissions?: {
    storage?: { reason: string };
    network?: { reason: string; hosts: string[] };
  };
  score?: {
    revision: number;
    label: string;
    unit?: string;
    higherIsBetter: boolean;
    minimum?: number;
    maximum?: number;
  };
}

export interface CatalogScreenshot {
  path: string;
  alt: string;
  caption?: string;
}

export interface ReleaseRecord {
  id: string;
  version: string;
  artifact: {
    url: string;
    integrity: string;
    sizeBytes: number;
  };
  sourceRevision: string;
}

export interface CatalogGame extends GameManifest {
  artwork: string;
  screenshots: CatalogScreenshot[];
  featured?: boolean;
  availability: 'available' | 'preview';
  updatedAt: string;
  release?: ReleaseRecord;
}

export interface StoredAsset {
  path: string;
  type: string;
  bytes: Uint8Array;
}

export interface PackagePayload {
  manifest: GameManifest;
  entry: string;
  assets: StoredAsset[];
}

export interface InstallationSource {
  kind: 'direct' | 'marketplace';
  repositoryUrl: string;
  releaseUrl: string;
  releaseApiUrl: string;
  reviewed: boolean;
}

export interface PermissionGrant {
  storage: boolean;
  networkHosts: string[];
}

export interface InstalledGame extends PackagePayload {
  installationId: string;
  artifact: ReleaseRecord['artifact'];
  installation: InstallationSource;
  granted: PermissionGrant;
  installedAt: string;
  updatedAt: string;
  previous?: PackagePayload & { artifact: ReleaseRecord['artifact'] };
}

export interface PackageCandidate extends PackagePayload {
  release: ReleaseRecord;
  source: InstallationSource;
}

export interface GameResult {
  mode?: string;
  durationMs: number;
  score?: { value: number };
  lines: Array<{
    id: string;
    label: string;
    value: string | number;
    calculation?: string;
  }>;
  stats?: Record<string, string | number | boolean | null>;
}

export interface StoredResult {
  recordId: string;
  gameId: string;
  gameVersion: string;
  scoreRevision?: number;
  attemptId: string;
  sessionId: string;
  startedAt: string;
  endedAt: string;
  activeDurationMs: number;
  result: GameResult;
}

export interface RatingRecord {
  value: 'recommended' | 'not-recommended';
  gameVersion: string;
  updatedAt: string;
}

export interface AppPreferences {
  theme: 'dark' | 'light';
  favorites: string[];
  ratings: Record<string, RatingRecord>;
  recentSearches: string[];
  recentFetches: string[];
  lastPlayed: Record<string, string>;
  audioEnabled: boolean;
  autoUpdates: boolean;
}

export interface RuntimeContext {
  gameId: string;
  gameVersion: string;
  installationId: string;
  sessionId: string;
  locale: string;
  colorScheme: 'light' | 'dark';
  reducedMotion: boolean;
  audioEnabled: boolean;
  storageQuotaBytes: number;
  networkHosts: string[];
}

export type RuntimeState = 'loading' | 'ready' | 'running' | 'paused' | 'completed' | 'exiting' | 'terminated' | 'error';

export interface RuntimeError {
  code: string;
  message: string;
  retryable?: boolean;
  details?: Record<string, string | number | boolean | null>;
}

export interface UpdateState {
  status: 'idle' | 'checking' | 'available' | 'downloading' | 'pending-permission' | 'waiting' | 'failed' | 'incompatible' | 'up-to-date';
  candidate?: PackageCandidate;
  message?: string;
  progress?: number;
}
