import type { Letterhead } from './types';

// The active letterhead is kept in this browser's IndexedDB. It never leaves the machine.
const DB = 'edtech-tools';
const STORE = 'letterhead';
const KEY = 'active';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB is not available.'));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Could not open storage.'));
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Storage request failed.'));
    });
  } finally {
    db.close();
  }
}

/** The saved custom letterhead, or null (also null when storage is blocked). */
export async function loadStoredLetterhead(): Promise<Letterhead | null> {
  try {
    return ((await run('readonly', (s) => s.get(KEY))) as Letterhead | undefined) ?? null;
  } catch {
    return null;
  }
}

export async function saveLetterhead(lh: Letterhead): Promise<void> {
  await run('readwrite', (s) => s.put(lh, KEY));
}

export async function clearStoredLetterhead(): Promise<void> {
  await run('readwrite', (s) => s.delete(KEY));
}
