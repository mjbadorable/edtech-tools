import { z } from 'zod';

export const USER_ACCOUNTS_STORAGE_KEY = 'edtech-user-accounts-v1';
export const MAX_USER_ACCOUNTS = 500;

export const userAccountSchema = z.object({
  id: z.string().min(1).max(120),
  system: z.string().max(120).default(''),
  label: z.string().max(160).default(''),
  role: z.string().max(80).default(''),
  userId: z.string().min(1).max(200),
  password: z.string().max(200).default(''),
  url: z.string().max(500).default(''),
  notes: z.string().max(1000).default(''),
  pinned: z.boolean().default(false),
  createdAt: z.string().min(1).max(60),
  updatedAt: z.string().min(1).max(60),
});

export type UserAccount = z.infer<typeof userAccountSchema>;

export interface UserAccountInput {
  system?: string;
  label?: string;
  role?: string;
  userId: string;
  password?: string;
  url?: string;
  notes?: string;
  pinned?: boolean;
}

export interface UserAccountFilter {
  query: string;
  system: string;
  pinnedOnly: boolean;
}

const storedPayloadSchema = z.object({
  version: z.literal(1),
  accounts: z.array(userAccountSchema).max(MAX_USER_ACCOUNTS),
});

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `acct-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function resolveStorage(storage?: Storage | null): Storage | null {
  if (storage !== undefined) return storage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function createUserAccount(input: UserAccountInput): UserAccount {
  const now = new Date().toISOString();
  return userAccountSchema.parse({
    id: generateId(),
    system: (input.system ?? '').trim(),
    label: (input.label ?? '').trim(),
    role: (input.role ?? '').trim(),
    userId: input.userId.trim(),
    password: input.password ?? '',
    url: (input.url ?? '').trim(),
    notes: (input.notes ?? '').trim(),
    pinned: Boolean(input.pinned),
    createdAt: now,
    updatedAt: now,
  });
}

export function updateUserAccount(existing: UserAccount, patch: UserAccountInput): UserAccount {
  return userAccountSchema.parse({
    ...existing,
    system: (patch.system ?? '').trim(),
    label: (patch.label ?? '').trim(),
    role: (patch.role ?? '').trim(),
    userId: patch.userId.trim(),
    password: patch.password ?? '',
    url: (patch.url ?? '').trim(),
    notes: (patch.notes ?? '').trim(),
    pinned: patch.pinned !== undefined ? Boolean(patch.pinned) : existing.pinned,
    updatedAt: new Date().toISOString(),
  });
}

export function loadUserAccounts(storage?: Storage | null): UserAccount[] {
  const store = resolveStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(USER_ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = storedPayloadSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data.accounts : [];
  } catch {
    return [];
  }
}

export function saveUserAccounts(accounts: UserAccount[], storage?: Storage | null): boolean {
  const store = resolveStorage(storage);
  if (!store) return false;
  try {
    const payload = storedPayloadSchema.parse({
      version: 1,
      accounts: accounts.slice(0, MAX_USER_ACCOUNTS),
    });
    store.setItem(USER_ACCOUNTS_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function filterAndSortAccounts(
  accounts: UserAccount[],
  filter: UserAccountFilter,
): UserAccount[] {
  const q = filter.query.trim().toLowerCase();
  const sys = filter.system;

  return accounts
    .filter((account) => {
      if (filter.pinnedOnly && !account.pinned) return false;
      if (sys && sys !== 'ALL' && account.system !== sys) return false;
      if (!q) return true;
      return (
        account.userId.toLowerCase().includes(q) ||
        account.label.toLowerCase().includes(q) ||
        account.system.toLowerCase().includes(q) ||
        account.role.toLowerCase().includes(q) ||
        account.notes.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
}

export function getSafeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function exportAccountsJson(accounts: UserAccount[]): string {
  const payload = storedPayloadSchema.parse({
    version: 1,
    accounts: accounts.slice(0, MAX_USER_ACCOUNTS),
  });
  return JSON.stringify(payload, null, 2);
}

export function importAccountsJson(
  raw: string,
): { ok: true; accounts: UserAccount[] } | { ok: false; error: string } {
  try {
    const json: unknown = JSON.parse(raw);
    const parsed = storedPayloadSchema.safeParse(json);
    if (!parsed.success) {
      return { ok: false, error: 'Invalid account backup format. Expected an EdTech User Accounts JSON export.' };
    }
    return { ok: true, accounts: parsed.data.accounts };
  } catch {
    return { ok: false, error: 'Could not parse JSON file.' };
  }
}
