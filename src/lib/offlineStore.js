import Dexie from 'dexie';

const isBrowser = typeof window !== 'undefined' && typeof indexedDB !== 'undefined';

export const db = isBrowser ? new Dexie('EduManageOfflineDB') : null;

if (db) {
  db.version(1).stores({
    apiCache: 'url, data, timestamp',
    syncQueue: '++id, url, method, data, timestamp',
  });
}

export const cacheApiResponse = async (url, data) => {
  if (!db) return;
  try {
    await db.apiCache.put({ url, data, timestamp: Date.now() });
  } catch (e) {
    console.error('Failed to cache API response', e);
  }
};

export const getCachedApiResponse = async (url) => {
  if (!db) return null;
  try {
    const cached = await db.apiCache.get(url);
    return cached ? cached.data : null;
  } catch (e) {
    console.error('Failed to get cached API response', e);
    return null;
  }
};

export const addToSyncQueue = async (url, method, data) => {
  if (!db) return;
  try {
    await db.syncQueue.add({ url, method, data, timestamp: Date.now() });
  } catch (e) {
    console.error('Failed to add to sync queue', e);
  }
};

export const getSyncQueue = async () => {
  if (!db) return [];
  return db.syncQueue.toArray();
};

export const removeFromSyncQueue = async (id) => {
  if (!db) return;
  await db.syncQueue.delete(id);
};
