import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { assetDataUrl } from '../lib/integrity';
import { localDatabase } from '../lib/db';
import { fetchPackageUpdate } from '../lib/github';
import { fetchSameOriginPackage, isLocalPackageUrl } from '../lib/localPackage';
import { PackageError, validateGameResult } from '../lib/package';
import { compareVersions } from '../lib/semver';
import type {
  AppPreferences,
  CatalogGame,
  InstalledGame,
  PackageCandidate,
  PermissionGrant,
  RatingRecord,
  StoredResult,
  UpdateState,
} from '../types/game';

interface AppContextValue {
  loading: boolean;
  loadError?: string;
  online: boolean;
  catalog: CatalogGame[];
  games: CatalogGame[];
  installed: InstalledGame[];
  results: StoredResult[];
  preferences: AppPreferences;
  updates: Record<string, UpdateState>;
  activeGameId?: string;
  toast?: string;
  getGame: (id: string) => CatalogGame | undefined;
  getInstalled: (id: string) => InstalledGame | undefined;
  notify: (message: string) => void;
  updatePreferences: (patch: Partial<AppPreferences>) => void;
  toggleFavorite: (id: string) => void;
  setRating: (id: string, rating?: RatingRecord['value']) => void;
  addRecentSearch: (query: string) => void;
  addRecentFetch: (url: string) => void;
  markPlayed: (id: string) => void;
  installCandidate: (candidate: PackageCandidate, granted: PermissionGrant) => Promise<void>;
  uninstall: (id: string, deleteStorage: boolean, deleteResults: boolean) => Promise<void>;
  clearGameStorage: (id: string) => Promise<void>;
  restorePrevious: (id: string) => Promise<void>;
  recordResult: (game: InstalledGame, sessionId: string, attemptId: string, startedAt: string, result: unknown) => StoredResult;
  checkForUpdate: (id: string) => Promise<void>;
  applyUpdate: (id: string, granted?: PermissionGrant) => Promise<void>;
  setActiveGame: (id?: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function installedToCatalog(game: InstalledGame): CatalogGame {
  const icon = game.assets.find((asset) => asset.path === game.manifest.icon);
  return {
    ...game.manifest,
    artwork: icon ? assetDataUrl(icon.type, icon.bytes) : '/icons/icon.svg',
    screenshots: [],
    availability: 'available',
    updatedAt: game.updatedAt,
    release: {
      id: game.manifest.id,
      version: game.manifest.version,
      artifact: game.artifact,
      sourceRevision: game.manifest.source.revision,
    },
  };
}

function permissionChanges(game: InstalledGame, candidate: PackageCandidate): boolean {
  const beforeStorage = Boolean(game.manifest.permissions?.storage);
  const afterStorage = Boolean(candidate.manifest.permissions?.storage);
  const beforeHosts = game.manifest.permissions?.network?.hosts ?? [];
  const afterHosts = candidate.manifest.permissions?.network?.hosts ?? [];
  return afterStorage !== beforeStorage || afterHosts.some((host) => !beforeHosts.includes(host));
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string>();
  const [catalog, setCatalog] = useState<CatalogGame[]>([]);
  const [installed, setInstalled] = useState<InstalledGame[]>([]);
  const [results, setResults] = useState<StoredResult[]>([]);
  const [preferences, setPreferences] = useState<AppPreferences>({
    theme: 'dark', favorites: [], ratings: {}, recentSearches: [], recentFetches: [], lastPlayed: {}, audioEnabled: true, autoUpdates: true,
  });
  const [updates, setUpdates] = useState<Record<string, UpdateState>>({});
  const [activeGameId, setActiveGameId] = useState<string>();
  const [online, setOnline] = useState(navigator.onLine);
  const [toast, setToast] = useState<string>();

  useEffect(() => {
    const updateOnline = () => setOnline(navigator.onLine);
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    return () => {
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = preferences.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', preferences.theme === 'dark' ? '#101820' : '#eef4f5');
  }, [preferences.theme]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch('/registry.json').then((response) => {
        if (!response.ok) throw new Error('The marketplace catalog could not be loaded.');
        return response.json() as Promise<{ games: CatalogGame[] }>;
      }),
      localDatabase.getPackages(),
      localDatabase.getResults(),
      localDatabase.getPreferences(),
    ]).then(([registry, packages, storedResults, storedPreferences]) => {
      if (cancelled) return;
      setCatalog(registry.games);
      setInstalled(packages);
      setResults(storedResults);
      setPreferences(storedPreferences);
    }).catch((error: unknown) => {
      if (!cancelled) setLoadError(error instanceof Error ? error.message : 'The app could not load local data.');
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, []);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast((current) => current === message ? undefined : current), 4200);
  }, []);

  const updatePreferences = useCallback((patch: Partial<AppPreferences>) => {
    setPreferences((current) => {
      const next = { ...current, ...patch };
      void localDatabase.savePreferences(next).catch(() => notify('Preferences could not be saved on this device.'));
      return next;
    });
  }, [notify]);

  const games = useMemo(() => {
    const map = new Map<string, CatalogGame>(catalog.map((game) => [game.id, game]));
    for (const game of installed) {
      const listing = map.get(game.manifest.id);
      map.set(game.manifest.id, listing ? { ...listing, ...installedToCatalog(game), screenshots: listing.screenshots } : installedToCatalog(game));
    }
    return [...map.values()];
  }, [catalog, installed]);

  const getGame = useCallback((id: string) => games.find((game) => game.id === id), [games]);
  const getInstalled = useCallback((id: string) => installed.find((game) => game.manifest.id === id), [installed]);

  const toggleFavorite = useCallback((id: string) => {
    updatePreferences({ favorites: preferences.favorites.includes(id) ? preferences.favorites.filter((value) => value !== id) : [...preferences.favorites, id] });
  }, [preferences.favorites, updatePreferences]);

  const setRating = useCallback((id: string, value?: RatingRecord['value']) => {
    const ratings = { ...preferences.ratings };
    if (value) {
      const version = installed.find((game) => game.manifest.id === id)?.manifest.version ?? getGame(id)?.version ?? 'unknown';
      ratings[id] = { value, gameVersion: version, updatedAt: new Date().toISOString() };
    } else {
      delete ratings[id];
    }
    updatePreferences({ ratings });
  }, [getGame, installed, preferences.ratings, updatePreferences]);

  const addRecentSearch = useCallback((query: string) => {
    const value = query.trim();
    if (!value) return;
    updatePreferences({ recentSearches: [value, ...preferences.recentSearches.filter((item) => item !== value)].slice(0, 6) });
  }, [preferences.recentSearches, updatePreferences]);

  const addRecentFetch = useCallback((url: string) => {
    updatePreferences({ recentFetches: [url, ...preferences.recentFetches.filter((item) => item !== url)].slice(0, 6) });
  }, [preferences.recentFetches, updatePreferences]);

  const markPlayed = useCallback((id: string) => {
    updatePreferences({ lastPlayed: { ...preferences.lastPlayed, [id]: new Date().toISOString() } });
  }, [preferences.lastPlayed, updatePreferences]);

  const installCandidate = useCallback(async (candidate: PackageCandidate, granted: PermissionGrant) => {
    const existing = installed.find((game) => game.manifest.id === candidate.manifest.id);
    const now = new Date().toISOString();
    const next: InstalledGame = {
      manifest: candidate.manifest,
      entry: candidate.entry,
      assets: candidate.assets,
      installationId: existing?.installationId ?? crypto.randomUUID(),
      artifact: candidate.release.artifact,
      installation: candidate.source,
      granted,
      installedAt: existing?.installedAt ?? now,
      updatedAt: now,
      previous: existing ? {
        manifest: existing.manifest,
        entry: existing.entry,
        assets: existing.assets,
        artifact: existing.artifact,
      } : undefined,
    };
    await localDatabase.savePackage(next);
    setInstalled((current) => [...current.filter((game) => game.manifest.id !== next.manifest.id), next]);
    notify(`${next.manifest.name} ${existing ? `updated to ${next.manifest.version}` : 'installed'}.`);
  }, [installed, notify]);

  const uninstall = useCallback(async (id: string, deleteStorage: boolean, deleteResults: boolean) => {
    await localDatabase.uninstallPackage(id, deleteStorage, deleteResults);
    setInstalled((current) => current.filter((game) => game.manifest.id !== id));
    if (deleteResults) setResults((current) => current.filter((result) => result.gameId !== id));
    notify('Game uninstalled.');
  }, [notify]);

  const clearGameStorage = useCallback(async (id: string) => {
    await localDatabase.clearGameStorage(id);
    notify('Saved game data cleared. Result history was kept.');
  }, [notify]);

  const restorePrevious = useCallback(async (id: string) => {
    const current = installed.find((game) => game.manifest.id === id);
    if (!current?.previous) return;
    const previous = current.previous;
    const restored: InstalledGame = {
      ...current,
      manifest: previous.manifest,
      entry: previous.entry,
      assets: previous.assets,
      artifact: previous.artifact,
      updatedAt: new Date().toISOString(),
      previous: {
        manifest: current.manifest,
        entry: current.entry,
        assets: current.assets,
        artifact: current.artifact,
      },
    };
    await localDatabase.savePackage(restored);
    setInstalled((items) => items.map((item) => item.manifest.id === id ? restored : item));
    setUpdates((items) => ({ ...items, [id]: { status: 'idle', message: `Restored ${previous.manifest.version}.` } }));
    notify(`Restored ${previous.manifest.name} ${previous.manifest.version}.`);
  }, [installed, notify]);

  const recordResult = useCallback((game: InstalledGame, sessionId: string, attemptId: string, startedAt: string, input: unknown) => {
    const result = validateGameResult(input, game.manifest);
    const now = new Date().toISOString();
    const stored: StoredResult = {
      recordId: crypto.randomUUID(),
      gameId: game.manifest.id,
      gameVersion: game.manifest.version,
      scoreRevision: game.manifest.score?.revision,
      attemptId,
      sessionId,
      startedAt,
      endedAt: now,
      activeDurationMs: result.durationMs,
      result,
    };
    void localDatabase.saveResult(stored).then(() => {
      setResults((current) => [...current.filter((entry) => entry.recordId !== stored.recordId), stored]);
    }).catch(() => notify('The result could not be saved on this device.'));
    return stored;
  }, [notify]);

  const checkForUpdate = useCallback(async (id: string) => {
    const game = installed.find((item) => item.manifest.id === id);
    if (!game) return;
    setUpdates((current) => ({ ...current, [id]: { status: 'checking' } }));
    try {
      if (game.installation.releaseUrl === 'local-file') {
        setUpdates((current) => ({ ...current, [id]: { status: 'up-to-date', message: 'This package was installed from a local file. Fetch a new zip to update it.' } }));
        return;
      }
      const candidate = isLocalPackageUrl(game.installation.releaseUrl)
        ? await fetchSameOriginPackage(game.installation.releaseUrl, game.installation.reviewed)
        : await fetchPackageUpdate(game.installation);
      if (compareVersions(candidate.manifest.version, game.manifest.version) <= 0) {
        setUpdates((current) => ({ ...current, [id]: { status: 'up-to-date', candidate } }));
        return;
      }
      if (permissionChanges(game, candidate)) {
        setUpdates((current) => ({ ...current, [id]: { status: 'pending-permission', candidate } }));
        return;
      }
      if (!preferences.autoUpdates) {
        setUpdates((current) => ({ ...current, [id]: { status: 'available', candidate } }));
        return;
      }
      if (activeGameId === id) {
        setUpdates((current) => ({ ...current, [id]: { status: 'waiting', candidate } }));
        return;
      }
      await installCandidate(candidate, game.granted);
      setUpdates((current) => ({ ...current, [id]: { status: 'up-to-date', candidate, message: `Updated to ${candidate.manifest.version}.` } }));
    } catch (error) {
      const incompatible = error instanceof PackageError && error.code === 'UNSUPPORTED_SHELL';
      setUpdates((current) => ({
        ...current,
        [id]: {
          status: incompatible ? 'incompatible' : 'failed',
          message: error instanceof Error ? error.message : 'The update could not be checked.',
        },
      }));
    }
  }, [activeGameId, installed, installCandidate, preferences.autoUpdates]);

  const applyUpdate = useCallback(async (id: string, granted?: PermissionGrant) => {
    const game = installed.find((item) => item.manifest.id === id);
    const candidate = updates[id]?.candidate;
    if (!game || !candidate) {
      await checkForUpdate(id);
      return;
    }
    setUpdates((current) => ({ ...current, [id]: { ...current[id], status: 'downloading', progress: 100 } }));
    try {
      await installCandidate(candidate, granted ?? game.granted);
      setUpdates((current) => ({ ...current, [id]: { status: 'up-to-date', candidate, message: `Updated to ${candidate.manifest.version}.` } }));
    } catch (error) {
      setUpdates((current) => ({ ...current, [id]: { ...current[id], status: 'failed', message: error instanceof Error ? error.message : 'Update failed.' } }));
    }
  }, [checkForUpdate, installCandidate, installed, updates]);

  useEffect(() => {
    if (loading || !preferences.autoUpdates || !online || installed.length === 0) return;
    let cancelled = false;
    void (async () => {
      for (const game of installed) {
        if (cancelled) break;
        await checkForUpdate(game.manifest.id);
      }
    })();
    return () => { cancelled = true; };
  }, [loading]);

  const value: AppContextValue = {
    loading, loadError, online, catalog, games, installed, results, preferences, updates, activeGameId, toast,
    getGame, getInstalled, notify, updatePreferences, toggleFavorite, setRating, addRecentSearch, addRecentFetch,
    markPlayed, installCandidate, uninstall, clearGameStorage, restorePrevious, recordResult, checkForUpdate, applyUpdate,
    setActiveGame: setActiveGameId,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider.');
  return context;
}
