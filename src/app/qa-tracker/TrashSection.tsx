'use client';

import { useMemo, useState } from 'react';
import { RotateCcw, Search, Trash2, X } from 'lucide-react';
import { useQaConfirm } from '@/components/qa/QaConfirmDialog';
import { QA_BTN_TERTIARY, QA_PANEL, QA_TILE } from '@/components/qa/styles';
import type { QaTrashItem, QaTrashKind } from '@/lib/qa-tracker/types';
import { useQaWorkspace } from './QaWorkspaceProvider';

type TrashFilter = 'All' | QaTrashKind;

const KIND_LABELS: Record<QaTrashKind, string> = {
  testCase: 'Test case',
  bug: 'Defect',
  milestone: 'Milestone',
  meeting: 'Minutes',
};

const FILTER_OPTIONS: { value: TrashFilter; label: string }[] = [
  { value: 'All', label: 'All' },
  { value: 'testCase', label: 'Test cases' },
  { value: 'bug', label: 'Defects' },
  { value: 'milestone', label: 'Milestones' },
  { value: 'meeting', label: 'Minutes' },
];

const KIND_TONES: Record<QaTrashKind, string> = {
  testCase: 'bg-qa-blue-b text-qa-blue-t',
  bug: 'bg-qa-red-b text-qa-red-t',
  milestone: 'bg-qa-amber-b text-qa-amber-t',
  meeting: 'bg-qa-s3b text-qa-ink2',
};

function formatDeletedAt(ts: number): string {
  try {
    return new Date(ts).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function TrashSection() {
  const { trash, actions, emptyTrash } = useQaWorkspace();
  const confirm = useQaConfirm();
  const [filter, setFilter] = useState<TrashFilter>('All');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [emptying, setEmptying] = useState(false);

  const counts = useMemo(() => {
    const map: Record<TrashFilter, number> = {
      All: trash.length,
      testCase: 0,
      bug: 0,
      milestone: 0,
      meeting: 0,
    };
    for (const item of trash) map[item.kind]++;
    return map;
  }, [trash]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trash.filter((item) => {
      if (filter !== 'All' && item.kind !== filter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        (item.code?.toLowerCase().includes(q) ?? false) ||
        KIND_LABELS[item.kind].toLowerCase().includes(q)
      );
    });
  }, [trash, filter, search]);

  async function handleRestore(item: QaTrashItem) {
    setBusyId(item.id);
    try {
      await actions.restoreTrashItem(item.kind, item.id);
    } finally {
      setBusyId(null);
    }
  }

  async function handlePurge(item: QaTrashItem) {
    const label = item.code ? `${item.code} — ${item.title}` : item.title;
    const ok = await confirm({
      title: `Delete ${KIND_LABELS[item.kind].toLowerCase()} forever?`,
      description: `“${label}” will be permanently removed and cannot be recovered.`,
      confirmLabel: 'Delete forever',
      tone: 'danger',
    });
    if (!ok) return;
    setBusyId(item.id);
    try {
      await actions.purgeTrashItem(item.kind, item.id);
    } finally {
      setBusyId(null);
    }
  }

  async function handleEmptyTrash() {
    if (trash.length === 0) return;
    const ok = await confirm({
      title: `Empty Trash (${trash.length} ${trash.length === 1 ? 'item' : 'items'})?`,
      description: 'Every item in Trash for this system will be permanently deleted and cannot be recovered.',
      confirmLabel: 'Empty Trash',
      tone: 'danger',
    });
    if (!ok) return;
    setEmptying(true);
    try {
      await emptyTrash();
    } finally {
      setEmptying(false);
    }
  }

  const hasFilters = filter !== 'All' || search.trim() !== '';

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-qa-ink4" aria-hidden />
            <input
              id="qa-trash-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setSearch('');
                  e.currentTarget.blur();
                }
              }}
              placeholder="Search trash"
              aria-label="Search trash"
              className="min-h-[40px] w-56 rounded-md border border-hair bg-qa-s1 pl-9 pr-8 text-sm text-qa-ink placeholder:text-qa-ink4 focus:border-qa-link focus:outline-none sm:w-64"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2 inline-flex h-6 w-6 items-center justify-center rounded text-qa-ink3 hover-fine:text-qa-ink"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-2.5 hidden rounded border border-hair px-1.5 py-0.5 font-mono text-xs text-qa-ink4 sm:inline">
                /
              </kbd>
            )}
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 rounded-md border border-hair bg-qa-s1 p-1" role="group" aria-label="Filter trash by type">
            {FILTER_OPTIONS.map((opt) => {
              const active = filter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFilter(opt.value)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 text-xs font-medium tabular-nums transition-colors ${
                    active ? 'bg-qa-ink text-qa-bg' : 'text-qa-ink3 hover-fine:text-qa-ink'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span className="opacity-75">{counts[opt.value]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {trash.length > 0 && (
          <button
            type="button"
            disabled={emptying}
            onClick={() => void handleEmptyTrash()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[#dc2626] px-3.5 text-sm font-semibold text-white transition-colors hover-fine:bg-[#b91c1c] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
            {emptying ? 'Emptying…' : 'Empty Trash'}
          </button>
        )}
      </div>

      {/* Trash list */}
      <div className={`${QA_PANEL} p-5 sm:p-6`}>
        {trash.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-qa-s2 text-qa-ink3">
              <Trash2 className="h-5 w-5" aria-hidden />
            </span>
            <p className="text-sm font-semibold text-qa-ink">Trash is empty</p>
            <p className="max-w-sm text-xs text-qa-ink3">
              Deleted test cases, defects, milestones, and meeting minutes appear here so you can restore them anytime.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
            <p className="text-sm text-qa-ink3">No trashed items match your filter.</p>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setFilter('All');
                  setSearch('');
                }}
                className={QA_BTN_TERTIARY}
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((item) => {
              const busy = busyId === item.id;
              return (
                <div
                  key={`${item.kind}:${item.id}`}
                  className={`${QA_TILE} flex flex-wrap items-center justify-between gap-4 px-4 py-3.5`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-semibold ${KIND_TONES[item.kind]}`}
                      >
                        {KIND_LABELS[item.kind]}
                      </span>
                      {item.code && (
                        <span className="font-mono text-xs font-semibold text-qa-ink2">{item.code}</span>
                      )}
                      <span className="text-xs text-qa-ink4">
                        Deleted {formatDeletedAt(item.deletedAt)}
                      </span>
                    </div>
                    <p className="truncate text-sm font-semibold text-qa-ink">{item.title}</p>
                    {(item.subtitle || item.status) && (
                      <p className="text-xs text-qa-ink3">
                        {[item.subtitle, item.status].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      disabled={busy || emptying}
                      onClick={() => void handleRestore(item)}
                      className={QA_BTN_TERTIARY}
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                      Restore
                    </button>
                    <button
                      type="button"
                      disabled={busy || emptying}
                      onClick={() => void handlePurge(item)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-hair bg-qa-s1 px-3 text-xs font-semibold text-qa-red-t transition-colors hover-fine:bg-qa-red-b focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      Delete forever
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
