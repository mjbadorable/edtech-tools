'use client';

import { useMemo, useState } from 'react';
import { Activity, Search, X } from 'lucide-react';
import { QA_BTN_TERTIARY, QA_PANEL, QA_TILE } from '@/components/qa/styles';
import type { QaActivityCategory } from '@/lib/qa-tracker/types';
import { useQaWorkspace } from './QaWorkspaceProvider';

type ActivityFilter = 'All' | QaActivityCategory;

const CATEGORY_META: Record<QaActivityCategory, { label: string; tone: string }> = {
  phase: { label: 'Phase / UAT', tone: 'bg-qa-green-b text-qa-green-t' },
  testCase: { label: 'Test case', tone: 'bg-qa-blue-b text-qa-blue-t' },
  bug: { label: 'Defect', tone: 'bg-qa-red-b text-qa-red-t' },
  milestone: { label: 'Milestone', tone: 'bg-qa-amber-b text-qa-amber-t' },
  meeting: { label: 'Minutes', tone: 'bg-qa-s3b text-qa-ink2' },
  trash: { label: 'Trash', tone: 'bg-qa-s3 text-qa-ink3' },
  import: { label: 'Import', tone: 'bg-qa-blue-b text-qa-blue-t' },
  system: { label: 'System', tone: 'bg-qa-s3b text-qa-ink2' },
};

const FILTERS: { value: ActivityFilter; label: string }[] = [
  { value: 'All', label: 'All' },
  { value: 'phase', label: 'Phase / UAT' },
  { value: 'testCase', label: 'Test cases' },
  { value: 'bug', label: 'Defects' },
  { value: 'milestone', label: 'Milestones' },
  { value: 'trash', label: 'Trash' },
];

function formatTimestamp(ts: number): string {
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

export function ActivitySection() {
  const { activityLogs } = useQaWorkspace();
  const [filter, setFilter] = useState<ActivityFilter>('All');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activityLogs.filter((entry) => {
      if (filter !== 'All' && entry.category !== filter) return false;
      if (!q) return true;
      return (
        entry.summary.toLowerCase().includes(q) ||
        CATEGORY_META[entry.category].label.toLowerCase().includes(q)
      );
    });
  }, [activityLogs, filter, search]);

  const hasFilters = filter !== 'All' || search.trim() !== '';

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-qa-ink4" aria-hidden />
          <input
            id="qa-activity-search"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setSearch('');
                e.currentTarget.blur();
              }
            }}
            placeholder="Search activity"
            aria-label="Search activity"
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

        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-md border border-hair bg-qa-s1 p-1"
          role="group"
          aria-label="Filter activity by category"
        >
          {FILTERS.map((opt) => {
            const active = filter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setFilter(opt.value)}
                className={`inline-flex min-h-[36px] items-center rounded-md px-3 text-xs font-medium transition-colors ${
                  active ? 'bg-qa-ink text-qa-bg' : 'text-qa-ink3 hover-fine:text-qa-ink'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Feed */}
      <div className={`${QA_PANEL} p-5 sm:p-6`}>
        {activityLogs.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-qa-s2 text-qa-ink3">
              <Activity className="h-5 w-5" aria-hidden />
            </span>
            <p className="text-sm font-semibold text-qa-ink">No activity recorded yet</p>
            <p className="max-w-sm text-xs text-qa-ink3">
              Phase moves, UAT sign-offs, test results, defect closures, imports, and Trash actions will appear here automatically.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
            <p className="text-sm text-qa-ink3">No activity entries match your filter.</p>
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
          <ol className="space-y-2.5">
            {filtered.map((entry) => {
              const meta = CATEGORY_META[entry.category];
              return (
                <li
                  key={entry.id}
                  className={`${QA_TILE} flex flex-wrap items-center justify-between gap-3 px-4 py-3`}
                >
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
                    <span className={`inline-flex shrink-0 items-center rounded px-2 py-0.5 text-xs font-semibold ${meta.tone}`}>
                      {meta.label}
                    </span>
                    <span className="text-sm text-qa-ink">{entry.summary}</span>
                  </div>
                  <time className="shrink-0 font-mono text-xs text-qa-ink4 tabular-nums">
                    {formatTimestamp(entry.createdAt)}
                  </time>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}
