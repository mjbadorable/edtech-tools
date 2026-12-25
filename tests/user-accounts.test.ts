import { describe, expect, it } from 'vitest';
import {
  USER_ACCOUNTS_STORAGE_KEY,
  createUserAccount,
  exportAccountsJson,
  filterAndSortAccounts,
  getSafeExternalUrl,
  importAccountsJson,
  loadUserAccounts,
  saveUserAccounts,
  type UserAccount,
} from '../src/lib/user-accounts/storage';

function makeMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe('user accounts local storage', () => {
  it('creates a normalized account record with defaults', () => {
    const account = createUserAccount({
      system: '  MasterSoft  ',
      label: '  Dean - Engineering ',
      role: '  Dean ',
      userId: '  dean.eng01  ',
      password: 'secret-value',
      url: 'https://portal.example.edu/login',
      notes: '  For UAT testing ',
      pinned: true,
    });

    expect(account.id).toBeTruthy();
    expect(account.system).toBe('MasterSoft');
    expect(account.label).toBe('Dean - Engineering');
    expect(account.role).toBe('Dean');
    expect(account.userId).toBe('dean.eng01');
    expect(account.password).toBe('secret-value');
    expect(account.url).toBe('https://portal.example.edu/login');
    expect(account.notes).toBe('For UAT testing');
    expect(account.pinned).toBe(true);
    expect(account.createdAt).toBeTruthy();
    expect(account.updatedAt).toBeTruthy();
  });

  it('persists and loads accounts safely from storage', () => {
    const storage = makeMemoryStorage();
    const first = createUserAccount({
      system: 'LMS',
      label: 'Faculty Test 1',
      role: 'Faculty',
      userId: 'fac.001',
    });

    saveUserAccounts([first], storage);
    expect(storage.getItem(USER_ACCOUNTS_STORAGE_KEY)).toBeTruthy();

    const loaded = loadUserAccounts(storage);
    expect(loaded).toHaveLength(1);
    expect(loaded[0].userId).toBe('fac.001');
    expect(loaded[0].system).toBe('LMS');
  });

  it('returns an empty list on corrupt or invalid storage JSON', () => {
    const storage = makeMemoryStorage();
    storage.setItem(USER_ACCOUNTS_STORAGE_KEY, '{not-valid-json');
    expect(loadUserAccounts(storage)).toEqual([]);

    storage.setItem(USER_ACCOUNTS_STORAGE_KEY, JSON.stringify({ wrong: true }));
    expect(loadUserAccounts(storage)).toEqual([]);
  });

  it('filters by query, system, and pinned state, sorting pinned first', () => {
    const a: UserAccount = {
      ...createUserAccount({
        system: 'MasterSoft',
        label: 'Registrar Staff',
        role: 'Staff',
        userId: 'reg.01',
        pinned: false,
      }),
      updatedAt: '2026-12-25T10:00:00.000Z',
    };
    const b: UserAccount = {
      ...createUserAccount({
        system: 'NEO LMS',
        label: 'Student Sandbox',
        role: 'Student',
        userId: 'stu.2026001',
        pinned: true,
      }),
      updatedAt: '2026-12-24T10:00:00.000Z',
    };
    const c: UserAccount = {
      ...createUserAccount({
        system: 'MasterSoft',
        label: 'Faculty Demo',
        role: 'Faculty',
        userId: 'fac.demo',
        pinned: false,
      }),
      updatedAt: '2026-12-25T12:00:00.000Z',
    };

    const allSorted = filterAndSortAccounts([a, b, c], {
      query: '',
      system: 'ALL',
      pinnedOnly: false,
    });
    expect(allSorted.map((x) => x.userId)).toEqual(['stu.2026001', 'fac.demo', 'reg.01']);

    const bySystem = filterAndSortAccounts([a, b, c], {
      query: '',
      system: 'MasterSoft',
      pinnedOnly: false,
    });
    expect(bySystem.map((x) => x.userId)).toEqual(['fac.demo', 'reg.01']);

    const byQuery = filterAndSortAccounts([a, b, c], {
      query: '2026001',
      system: 'ALL',
      pinnedOnly: false,
    });
    expect(byQuery.map((x) => x.userId)).toEqual(['stu.2026001']);

    const pinnedOnly = filterAndSortAccounts([a, b, c], {
      query: '',
      system: 'ALL',
      pinnedOnly: true,
    });
    expect(pinnedOnly.map((x) => x.userId)).toEqual(['stu.2026001']);
  });

  it('exports and imports JSON backups while rejecting malformed payloads', () => {
    const account = createUserAccount({
      system: 'Portal',
      label: 'Admin Test',
      role: 'Admin',
      userId: 'admin.qa',
      password: 'pw-123',
    });

    const json = exportAccountsJson([account]);
    const parsed = importAccountsJson(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.accounts).toHaveLength(1);
      expect(parsed.accounts[0].userId).toBe('admin.qa');
    }

    const bad = importAccountsJson('{"accounts":"nope"}');
    expect(bad.ok).toBe(false);
  });

  it('only allows http and https URLs for external links', () => {
    expect(getSafeExternalUrl('https://lms.example.edu/login')).toBe('https://lms.example.edu/login');
    expect(getSafeExternalUrl('http://localhost:3000')).toBe('http://localhost:3000/');
    expect(getSafeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(getSafeExternalUrl('data:text/html,hi')).toBeNull();
    expect(getSafeExternalUrl('')).toBeNull();
  });
});
