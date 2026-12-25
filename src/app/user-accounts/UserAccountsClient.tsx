'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  QA_BTN_ICON,
  QA_BTN_PRIMARY,
  QA_BTN_PRIMARY_SM,
  QA_BTN_SECONDARY_SM,
  QA_INPUT_SM,
  QA_PANEL,
  QA_SEGMENT,
  QA_SEGMENT_COUNT,
  QA_SEGMENT_WRAP,
} from '@/components/qa/styles';
import {
  createUserAccount,
  exportAccountsJson,
  filterAndSortAccounts,
  getSafeExternalUrl,
  importAccountsJson,
  loadUserAccounts,
  saveUserAccounts,
  updateUserAccount,
  type UserAccount,
  type UserAccountInput,
} from '@/lib/user-accounts/storage';
import { AccountModal } from './AccountModal';

interface ToastState {
  message: string;
  tone: 'ok' | 'err';
  undoAccount?: UserAccount;
}

export function UserAccountsClient() {
  const [accounts, setAccounts] = useState<UserAccount[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedSystem, setSelectedSystem] = useState('ALL');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<UserAccount | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string, tone: 'ok' | 'err' = 'ok', undoAccount?: UserAccount) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, tone, undoAccount });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, undoAccount ? 5000 : 2600);
  }, []);

  useEffect(() => {
    setAccounts(loadUserAccounts());
    setHydrated(true);
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Keyboard shortcut: "/" focuses search when not typing in an input
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (modalOpen) return;
      const target = e.target as HTMLElement | null;
      const inField =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (!inField && e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  const persist = useCallback(
    (next: UserAccount[]) => {
      setAccounts(next);
      const ok = saveUserAccounts(next);
      if (!ok) {
        showToast('Could not save to browser storage.', 'err');
      }
    },
    [showToast],
  );

  const systems = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of accounts) {
      if (a.system) {
        counts.set(a.system, (counts.get(a.system) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [accounts]);

  const existingSystemNames = useMemo(() => systems.map(([name]) => name), [systems]);

  const pinnedCount = useMemo(() => accounts.filter((a) => a.pinned).length, [accounts]);

  const visibleAccounts = useMemo(
    () =>
      filterAndSortAccounts(accounts, {
        query,
        system: selectedSystem,
        pinnedOnly,
      }),
    [accounts, query, selectedSystem, pinnedOnly],
  );

  async function copyText(key: string, value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedKey(null), 1600);
      showToast(`Copied ${label}`);
    } catch {
      showToast('Clipboard access failed. Copy manually instead.', 'err');
    }
  }

  function handleOpenAdd() {
    setEditingAccount(null);
    setModalOpen(true);
  }

  function handleOpenEdit(account: UserAccount) {
    setEditingAccount(account);
    setModalOpen(true);
  }

  function handleSave(input: UserAccountInput) {
    if (editingAccount) {
      const updated = updateUserAccount(editingAccount, input);
      persist(accounts.map((a) => (a.id === editingAccount.id ? updated : a)));
      showToast(`Updated ${updated.label || updated.userId}`);
    } else {
      const created = createUserAccount(input);
      persist([created, ...accounts]);
      showToast(`Saved ${created.label || created.userId}`);
    }
    setModalOpen(false);
    setEditingAccount(null);
  }

  function handleTogglePin(account: UserAccount) {
    const updated = {
      ...account,
      pinned: !account.pinned,
      updatedAt: new Date().toISOString(),
    };
    persist(accounts.map((a) => (a.id === account.id ? updated : a)));
  }

  function handleDelete(account: UserAccount) {
    persist(accounts.filter((a) => a.id !== account.id));
    showToast(`Deleted ${account.label || account.userId}`, 'ok', account);
  }

  function handleUndoDelete(account: UserAccount) {
    persist([account, ...accounts]);
    setToast(null);
  }

  function handleExportJson() {
    if (accounts.length === 0) {
      showToast('No accounts to export.', 'err');
      return;
    }
    const json = exportAccountsJson(accounts);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `edtech-user-accounts-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${accounts.length} account${accounts.length === 1 ? '' : 's'} (plain JSON)`);
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = importAccountsJson(text);
      if (!res.ok) {
        showToast(res.error, 'err');
        return;
      }
      const byId = new Map(accounts.map((a) => [a.id, a]));
      let added = 0;
      let updated = 0;
      for (const incoming of res.accounts) {
        if (byId.has(incoming.id)) {
          updated += 1;
        } else {
          added += 1;
        }
        byId.set(incoming.id, incoming);
      }
      persist(Array.from(byId.values()));
      showToast(`Imported backup: ${added} added, ${updated} updated`);
    } catch {
      showToast('Could not read the selected file.', 'err');
    }
  }

  function toggleReveal(id: string) {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 font-mono text-xs text-qa-ink3">
            <span className="h-2 w-2 rounded-full bg-qa-brand" aria-hidden />
            <span>edtech-tools / user-accounts</span>
          </div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-qa-ink">User Accounts</h1>
          <p className="text-sm text-qa-ink3">
            Store system User IDs and optional credentials locally in your browser for one-click copy when switching accounts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className={QA_BTN_SECONDARY_SM}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden />
            <span>Import JSON</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            disabled={accounts.length === 0}
            className={QA_BTN_SECONDARY_SM}
          >
            <Download className="h-3.5 w-3.5" aria-hidden />
            <span>Export JSON</span>
          </button>
          <button type="button" onClick={handleOpenAdd} className={QA_BTN_PRIMARY_SM}>
            <Plus className="h-4 w-4" aria-hidden />
            <span>Add Account</span>
          </button>
        </div>
      </div>

      {/* Main List Panel */}
      <section className={QA_PANEL}>
        {/* Compact Toolbar */}
        <div className="flex flex-col gap-3 border-b border-hair p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className={QA_SEGMENT_WRAP} role="tablist" aria-label="Filter by system">
              <button
                type="button"
                role="tab"
                aria-selected={selectedSystem === 'ALL' && !pinnedOnly}
                onClick={() => {
                  setSelectedSystem('ALL');
                  setPinnedOnly(false);
                }}
                className={QA_SEGMENT(selectedSystem === 'ALL' && !pinnedOnly)}
              >
                <span>All</span>
                <span className={QA_SEGMENT_COUNT(selectedSystem === 'ALL' && !pinnedOnly)}>
                  {accounts.length}
                </span>
              </button>

              {pinnedCount > 0 && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={pinnedOnly}
                  onClick={() => {
                    setPinnedOnly((v) => !v);
                    setSelectedSystem('ALL');
                  }}
                  className={QA_SEGMENT(pinnedOnly)}
                >
                  <Pin className="h-3 w-3" aria-hidden />
                  <span>Pinned</span>
                  <span className={QA_SEGMENT_COUNT(pinnedOnly)}>{pinnedCount}</span>
                </button>
              )}

              {systems.map(([sys, count]) => {
                const active = !pinnedOnly && selectedSystem === sys;
                return (
                  <button
                    key={sys}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setPinnedOnly(false);
                      setSelectedSystem(sys);
                    }}
                    className={QA_SEGMENT(active)}
                  >
                    <span>{sys}</span>
                    <span className={QA_SEGMENT_COUNT(active)}>{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="relative w-full lg:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-qa-ink4"
              aria-hidden
            />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search user ID, name, role... (/)"
              aria-label="Search saved user accounts"
              className={`${QA_INPUT_SM} pl-8 pr-8`}
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery('')}
                className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-qa-ink4 hover-fine:text-qa-ink"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            )}
          </div>
        </div>

        {/* Account List / Empty States */}
        {!hydrated ? (
          <div className="px-6 py-12 text-center font-mono text-xs text-qa-ink4">
            Loading local accounts...
          </div>
        ) : accounts.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-hair bg-qa-s2 text-qa-ink3">
              <KeyRound className="h-5 w-5" aria-hidden />
            </span>
            <div className="space-y-1">
              <p className="text-base font-semibold text-qa-ink">No saved user accounts yet</p>
              <p className="max-w-md text-sm text-qa-ink3">
                Add your system User IDs (like Admin, Dean, Faculty, or Student test accounts) so you can copy and paste them in one click.
              </p>
            </div>
            <button type="button" onClick={handleOpenAdd} className={`${QA_BTN_PRIMARY} mt-2`}>
              <Plus className="h-4 w-4" aria-hidden />
              <span>Add First Account</span>
            </button>
          </div>
        ) : visibleAccounts.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
            <p className="text-sm font-medium text-qa-ink2">No accounts match your filter.</p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSelectedSystem('ALL');
                setPinnedOnly(false);
              }}
              className="text-xs font-medium text-qa-link hover:underline"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-hair">
            {visibleAccounts.map((account) => {
              const safeUrl = getSafeExternalUrl(account.url);
              const isRevealed = Boolean(revealedIds[account.id]);
              const idCopied = copiedKey === `id:${account.id}`;
              const pwCopied = copiedKey === `pw:${account.id}`;

              return (
                <li
                  key={account.id}
                  className="flex flex-col gap-3 p-4 transition-colors hover-fine:bg-qa-rowh md:flex-row md:items-center md:justify-between"
                >
                  {/* Left: Identity & Metadata */}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {account.pinned && (
                        <Pin className="h-3.5 w-3.5 shrink-0 text-qa-brand" aria-label="Pinned" />
                      )}
                      <span className="truncate text-sm font-semibold text-qa-ink">
                        {account.label || account.userId}
                      </span>
                      {account.system && (
                        <span className="rounded border border-hair bg-qa-s2 px-2 py-0.5 font-mono text-xs text-qa-ink2">
                          {account.system}
                        </span>
                      )}
                      {account.role && (
                        <span className="rounded border border-qa-blue-t/20 bg-qa-blue-b px-2 py-0.5 font-mono text-xs text-qa-blue-t">
                          {account.role}
                        </span>
                      )}
                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-xs text-qa-link hover:underline"
                        >
                          <span>Login</span>
                          <ExternalLink className="h-3 w-3" aria-hidden />
                        </a>
                      )}
                    </div>

                    {/* Credential Chips Row */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => copyText(`id:${account.id}`, account.userId, 'User ID')}
                        title="Click to copy User ID"
                        className="inline-flex min-h-[32px] max-w-full items-center gap-2 rounded-md border border-hair bg-qa-bg px-2.5 font-mono text-xs text-qa-ink transition-colors hover-fine:border-hair-strong hover-fine:bg-qa-s2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link"
                      >
                        <span className="text-qa-ink4">ID:</span>
                        <span className="truncate">{account.userId}</span>
                        {idCopied ? (
                          <Check className="h-3.5 w-3.5 shrink-0 text-qa-green-t" aria-hidden />
                        ) : (
                          <Copy className="h-3.5 w-3.5 shrink-0 text-qa-ink4" aria-hidden />
                        )}
                      </button>

                      {account.password && (
                        <div className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-hair bg-qa-bg px-2 font-mono text-xs text-qa-ink2">
                          <span className="text-qa-ink4">PW:</span>
                          <span className="px-1">
                            {isRevealed ? account.password : '••••••••'}
                          </span>
                          <button
                            type="button"
                            aria-label={isRevealed ? 'Hide password' : 'Reveal password'}
                            onClick={() => toggleReveal(account.id)}
                            className="inline-flex h-6 w-6 items-center justify-center rounded text-qa-ink4 hover-fine:bg-qa-s2 hover-fine:text-qa-ink"
                          >
                            {isRevealed ? (
                              <EyeOff className="h-3.5 w-3.5" aria-hidden />
                            ) : (
                              <Eye className="h-3.5 w-3.5" aria-hidden />
                            )}
                          </button>
                        </div>
                      )}
                    </div>

                    {account.notes && (
                      <p className="text-xs leading-relaxed text-qa-ink3">{account.notes}</p>
                    )}
                  </div>

                  {/* Right: Quick Copy & Row Actions */}
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => copyText(`id:${account.id}`, account.userId, 'User ID')}
                      className={QA_BTN_PRIMARY_SM}
                    >
                      {idCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden />
                          <span>Copied ID</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden />
                          <span>Copy ID</span>
                        </>
                      )}
                    </button>

                    {account.password && (
                      <button
                        type="button"
                        onClick={() => copyText(`pw:${account.id}`, account.password, 'Password')}
                        className={QA_BTN_SECONDARY_SM}
                      >
                        {pwCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-qa-green-t" aria-hidden />
                            <span>Copied PW</span>
                          </>
                        ) : (
                          <>
                            <KeyRound className="h-3.5 w-3.5" aria-hidden />
                            <span>Copy PW</span>
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      aria-label={account.pinned ? 'Unpin account' : 'Pin account'}
                      title={account.pinned ? 'Unpin' : 'Pin to top'}
                      onClick={() => handleTogglePin(account)}
                      className={QA_BTN_ICON}
                    >
                      <Pin
                        className={`h-4 w-4 ${account.pinned ? 'text-qa-brand' : ''}`}
                        aria-hidden
                      />
                    </button>

                    <button
                      type="button"
                      aria-label="Edit account"
                      title="Edit"
                      onClick={() => handleOpenEdit(account)}
                      className={QA_BTN_ICON}
                    >
                      <Pencil className="h-4 w-4" aria-hidden />
                    </button>

                    <button
                      type="button"
                      aria-label="Delete account"
                      title="Delete"
                      onClick={() => handleDelete(account)}
                      className={`${QA_BTN_ICON} hover-fine:text-qa-red-t`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Local-first Privacy Note */}
      <p className="font-mono text-xs text-qa-ink4">
        Local-first vault · Accounts are stored only in this browser&apos;s localStorage and never uploaded. Exported JSON backups are plain text.
      </p>

      {/* Add / Edit Modal */}
      <AccountModal
        open={modalOpen}
        editing={editingAccount}
        existingSystems={existingSystemNames}
        onClose={() => {
          setModalOpen(false);
          setEditingAccount(null);
        }}
        onSave={handleSave}
      />

      {/* Status Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-12 right-5 z-[80] flex items-center gap-2.5 rounded-lg border border-hair-strong bg-qa-s1 px-3.5 py-2.5 text-sm text-qa-ink shadow-2xl"
        >
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: toast.tone === 'err' ? '#ff6568' : '#00bb7f' }}
            aria-hidden
          />
          <span>{toast.message}</span>
          {toast.undoAccount && (
            <button
              type="button"
              onClick={() => handleUndoDelete(toast.undoAccount!)}
              className="ml-1 font-mono text-xs font-semibold text-qa-link hover:underline"
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
