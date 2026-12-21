import type { AppPreferences, InstalledGame, JsonValue, StoredResult } from '../types/game';

const DATABASE_NAME = 'brain-commons';
const DATABASE_VERSION = 1;
const DEFAULT_PREFERENCES: AppPreferences = {
  theme: 'dark',
  favorites: [],
  ratings: {},
  recentSearches: [],
  recentFetches: [],
  lastPlayed: {},
  audioEnabled: true,
  autoUpdates: true,
};

let databasePromise: Promise<IDBDatabase> | undefined;

function openDatabase(): Promise<IDBDatabase> {
  if (databasePromise) return databasePromise;
  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains('packages')) {
        database.createObjectStore('packages', { keyPath: 'manifest.id' });
      }
      if (!database.objectStoreNames.contains('results')) {
        const results = database.createObjectStore('results', { keyPath: 'recordId' });
        results.createIndex('gameId', 'gameId', { unique: false });
      }
      if (!database.objectStoreNames.contains('game-storage')) {
        database.createObjectStore('game-storage', { keyPath: ['gameId', 'key'] });
      }
      if (!database.objectStoreNames.contains('preferences')) {
        database.createObjectStore('preferences', { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open local storage.'));
    request.onblocked = () => reject(new Error('Close other Brain Commons tabs to update local storage.'));
  });
  return databasePromise;
}

async function transactionDone(transaction: IDBTransaction): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Local storage transaction failed.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Local storage transaction was interrupted.'));
  });
}

async function getAll<T>(storeName: string): Promise<T[]> {
  const database = await openDatabase();
  const transaction = database.transaction(storeName, 'readonly');
  const request = transaction.objectStore(storeName).getAll();
  const result = await new Promise<T[]>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result as T[]);
    request.onerror = () => reject(request.error);
  });
  await transactionDone(transaction);
  return result;
}

async function put<T>(storeName: string, value: T): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(storeName, 'readwrite');
  transaction.objectStore(storeName).put(value);
  await transactionDone(transaction);
}

async function remove(storeName: string, key: IDBValidKey): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(storeName, 'readwrite');
  transaction.objectStore(storeName).delete(key);
  await transactionDone(transaction);
}

export const localDatabase = {
  getPackages: () => getAll<InstalledGame>('packages'),
  savePackage: (game: InstalledGame) => put('packages', game),
  getResults: () => getAll<StoredResult>('results'),
  saveResult: (result: StoredResult) => put('results', result),

  async getPreferences(): Promise<AppPreferences> {
    const database = await openDatabase();
    const transaction = database.transaction('preferences', 'readonly');
    const request = transaction.objectStore('preferences').get('app');
    const value = await new Promise<AppPreferences | undefined>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result?.value as AppPreferences | undefined);
      request.onerror = () => reject(request.error);
    });
    await transactionDone(transaction);
    return { ...DEFAULT_PREFERENCES, ...value };
  },

  async savePreferences(preferences: AppPreferences): Promise<void> {
    await put('preferences', { key: 'app', value: preferences });
  },

  async readGameValue(gameId: string, key: string): Promise<JsonValue | undefined> {
    const database = await openDatabase();
    const transaction = database.transaction('game-storage', 'readonly');
    const request = transaction.objectStore('game-storage').get([gameId, key]);
    const result = await new Promise<JsonValue | undefined>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result?.value as JsonValue | undefined);
      request.onerror = () => reject(request.error);
    });
    await transactionDone(transaction);
    return result;
  },

  async writeGameValue(gameId: string, key: string, value: JsonValue): Promise<void> {
    await put('game-storage', { gameId, key, value });
  },

  removeGameValue: (gameId: string, key: string) => remove('game-storage', [gameId, key]),

  async listGameKeys(gameId: string): Promise<string[]> {
    const entries = await getAll<{ gameId: string; key: string }>('game-storage');
    return entries.filter((entry) => entry.gameId === gameId).map((entry) => entry.key).sort();
  },

  async clearGameStorage(gameId: string): Promise<void> {
    const keys = await localDatabase.listGameKeys(gameId);
    const database = await openDatabase();
    const transaction = database.transaction('game-storage', 'readwrite');
    for (const key of keys) transaction.objectStore('game-storage').delete([gameId, key]);
    await transactionDone(transaction);
  },

  async uninstallPackage(gameId: string, deleteStorage: boolean, deleteResults: boolean): Promise<void> {
    await remove('packages', gameId);
    if (deleteStorage) await localDatabase.clearGameStorage(gameId);
    if (deleteResults) {
      const results = await getAll<StoredResult>('results');
      const database = await openDatabase();
      const transaction = database.transaction('results', 'readwrite');
      for (const result of results.filter((entry) => entry.gameId === gameId)) {
        transaction.objectStore('results').delete(result.recordId);
      }
      await transactionDone(transaction);
    }
  },
};
