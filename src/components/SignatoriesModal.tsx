'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { BTN_PRIMARY } from '@/components/buttonStyles';
import {
  DEFAULT_SIGNATORIES,
  loadSignatories,
  normalizeSignatories,
  resetSignatories,
  saveSignatories,
  type ReportSignatories,
} from '@/lib/vpaa-report/signatories';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';
const RING = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-focusring';
const LABEL = 'text-[11px] font-mono uppercase tracking-wider text-ink-3';
const INPUT =
  'mt-1 w-full rounded border border-hair bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-3 focus:border-edge-focus focus:outline-none';

type Who = keyof ReportSignatories;
const SECTIONS: { key: Who; heading: string }[] = [
  { key: 'preparedBy', heading: 'Prepared by' },
  { key: 'notedBy', heading: 'Noted by' },
];

/** Edit who signs the exported VPAA report. Saved in this browser only (localStorage). */
export default function SignatoriesModal({ onClose }: { onClose: () => void }) {
  const [value, setValue] = useState<ReportSignatories>(DEFAULT_SIGNATORIES);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setValue(loadSignatories()); // localStorage only exists in the browser, so read after mount
  }, []);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const trapTab = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !panelRef.current) return;
    const items = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const edit = (who: Who, field: 'name' | 'title', v: string) => {
    setSaved(false);
    setValue((cur) => ({ ...cur, [who]: { ...cur[who], [field]: v } }));
  };

  const save = () => {
    const clean = normalizeSignatories(value); // blank fields fall back to the defaults
    if (saveSignatories(clean)) {
      setValue(clean);
      setError(null);
      setSaved(true);
    } else {
      setError('This browser blocked saving. The details will be lost when the page closes.');
    }
  };

  const reset = () => {
    resetSignatories();
    setValue(DEFAULT_SIGNATORIES);
    setError(null);
    setSaved(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sig-title"
      onKeyDown={trapTab}
    >
      <div className="absolute inset-0 bg-scrim backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div
        ref={panelRef}
        className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-lg border border-hair bg-panel shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-hair px-5 py-4">
          <div>
            <h3 id="sig-title" className="text-base font-medium tracking-tight text-ink">
              Signatories
            </h3>
            <p className="mt-0.5 text-xs text-ink-2">Printed at the bottom of page 1 of the VPAA report.</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close (Esc)"
            className={`rounded-md p-1.5 text-ink-2 transition duration-100 hover:bg-wash hover:text-ink active:scale-[0.98] ${RING}`}
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <form
          className="flex-1 space-y-5 overflow-auto p-5"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          {SECTIONS.map(({ key, heading }) => (
            <fieldset key={key} className="space-y-3">
              <legend className={`${LABEL} mb-1`}>{heading}</legend>
              <label className="block text-xs text-ink-2">
                {heading} name
                <input
                  className={INPUT}
                  value={value[key].name}
                  maxLength={120}
                  onChange={(e) => edit(key, 'name', e.target.value)}
                />
              </label>
              <label className="block text-xs text-ink-2">
                {heading} title
                <input
                  className={INPUT}
                  value={value[key].title}
                  maxLength={120}
                  onChange={(e) => edit(key, 'title', e.target.value)}
                />
              </label>
            </fieldset>
          ))}

          {error && (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
          {saved && !error && (
            <p role="status" className="text-xs text-emerald-700 dark:text-emerald-400">
              Saved. The next export uses these details.
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={reset}
              className={`inline-flex items-center gap-1.5 rounded-md border border-hair bg-transparent px-3 py-2 text-xs font-medium text-ink transition duration-100 hover:bg-wash active:scale-[0.98] ${RING}`}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden />
              Reset to defaults
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className={`rounded-md border border-hair bg-transparent px-3 py-2 text-xs font-medium text-ink transition duration-100 hover:bg-wash active:scale-[0.98] ${RING}`}
              >
                Close
              </button>
              <button type="submit" className={BTN_PRIMARY}>
                Save
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
