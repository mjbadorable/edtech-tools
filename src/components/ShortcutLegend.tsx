'use client';

import { useEffect } from 'react';
import { X } from 'lucide-react';

const ITEMS: { keys: string; does: string }[] = [
  { keys: '/', does: 'Search faculty (in the faculty drawer)' },
  { keys: 'P', does: 'Preview the report (drawer college or program, otherwise the full report)' },
  { keys: '?', does: 'Show or hide this list' },
  { keys: 'Esc', does: 'Close the top-most dialog' },
];

/** Compact, non-modal list of keyboard shortcuts. Esc closes it. */
export default function ShortcutLegend({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="region"
      aria-label="Keyboard shortcuts"
      className="fixed bottom-4 right-4 z-[70] w-[min(22rem,calc(100vw-2rem))] rounded-xl border border-hair bg-panel p-4 shadow-2xl"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-ink">Keyboard shortcuts</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close shortcuts"
          className="rounded-md p-1 text-ink-2 hover:bg-wash hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-focusring"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <dl className="mt-3 space-y-2 text-xs">
        {ITEMS.map((i) => (
          <div key={i.keys} className="flex items-start gap-3">
            <dt>
              <kbd className="inline-block min-w-7 rounded border border-hair-strong bg-surface px-1.5 py-0.5 text-center font-mono text-[11px] text-ink">
                {i.keys}
              </kbd>
            </dt>
            <dd className="text-ink-2">{i.does}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-[11px] text-ink-3">Shortcuts are off while you type in a field or a dialog is open.</p>
    </div>
  );
}
