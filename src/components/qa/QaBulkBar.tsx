'use client';

import { CheckCheck, Trash2, X } from 'lucide-react';
import { QA_BTN_PRIMARY, QA_BTN_TERTIARY } from './styles';

export interface QaBulkBarProps {
  selectedCount: number;
  visibleCount: number;
  allVisibleSelected: boolean;
  finishLabel: string;
  busy?: boolean;
  onToggleSelectAll: () => void;
  onClear: () => void;
  onFinish: () => void;
  onDelete: () => void;
}

export function QaBulkBar({
  selectedCount,
  visibleCount,
  allVisibleSelected,
  finishLabel,
  busy = false,
  onToggleSelectAll,
  onClear,
  onFinish,
  onDelete,
}: QaBulkBarProps) {
  if (selectedCount === 0) return null;

  return (
    <div
      role="region"
      aria-label="Bulk actions"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-hair bg-qa-s2 px-4 py-2.5"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="text-sm font-semibold tabular-nums text-qa-ink">
          {selectedCount} selected
        </span>
        {visibleCount > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={onToggleSelectAll}
            className={QA_BTN_TERTIARY}
          >
            {allVisibleSelected ? 'Deselect visible' : `Select all visible (${visibleCount})`}
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={onClear}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-md px-2.5 text-xs font-medium text-qa-ink3 transition-colors hover-fine:bg-qa-hov hover-fine:text-qa-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link disabled:opacity-50"
        >
          <X className="h-3.5 w-3.5" aria-hidden />
          Clear
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={onFinish}
          className={QA_BTN_PRIMARY}
        >
          <CheckCheck className="h-4 w-4" aria-hidden />
          {busy ? 'Working…' : finishLabel}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onDelete}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[#dc2626] px-3.5 text-sm font-semibold text-white transition-colors hover-fine:bg-[#b91c1c] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link disabled:opacity-50"
        >
          <Trash2 className="h-4 w-4" aria-hidden />
          Move to Trash
        </button>
      </div>
    </div>
  );
}
