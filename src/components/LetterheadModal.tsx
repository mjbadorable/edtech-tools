'use client';

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { AlertTriangle, CheckCircle2, FileImage, Loader2, RotateCcw, X } from 'lucide-react';
import {
  getActiveLetterhead,
  readLetterheadFile,
  resetToDefaultLetterhead,
  setActiveLetterhead,
  type Letterhead,
} from '@/lib/letterhead';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';
const RING = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-focusring';
const LABEL = 'text-[11px] font-mono uppercase tracking-wider text-ink-3';

/**
 * Preview, replace and reset the letterhead stamped on every exported report page.
 * Stored only in this browser (IndexedDB); the app has no accounts, so anyone using this
 * browser profile can change it.
 */
export default function LetterheadModal({ onClose }: { onClose: () => void }) {
  const [active, setActive] = useState<Letterhead | null | undefined>(undefined); // undefined = loading
  const [pending, setPending] = useState<Letterhead | null>(null);
  const [busy, setBusy] = useState<'read' | 'save' | 'reset' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let live = true;
    getActiveLetterhead().then((lh) => live && setActive(lh));
    return () => {
      live = false;
    };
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

  const choose = useCallback(async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setNotice(null);
    setBusy('read');
    try {
      setPending(await readLetterheadFile(file));
    } catch (e) {
      setPending(null);
      setError(e instanceof Error ? e.message : 'The file could not be used.');
    } finally {
      setBusy(null);
      if (inputRef.current) inputRef.current.value = '';
    }
  }, []);

  const save = async () => {
    if (!pending) return;
    setBusy('save');
    setError(null);
    try {
      await setActiveLetterhead(pending);
      setActive(pending);
      setPending(null);
      setNotice('Saved. This letterhead is now used for every exported report.');
    } catch {
      setError('Could not save in this browser (storage may be blocked). The new letterhead was not applied.');
    } finally {
      setBusy(null);
    }
  };

  const reset = async () => {
    setBusy('reset');
    setError(null);
    try {
      await resetToDefaultLetterhead();
      setPending(null);
      setActive(await getActiveLetterhead());
      setNotice('Reset to the official CICT letterhead.');
    } catch {
      setError('Could not reset the saved letterhead.');
    } finally {
      setBusy(null);
    }
  };

  const shown = pending ?? active;
  const isCustom = active?.source === 'upload';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lh-title"
      onKeyDown={trapTab}
    >
      <div className="absolute inset-0 bg-scrim backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div
        ref={panelRef}
        className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-hair bg-panel shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-hair px-5 py-4">
          <div>
            <h3 id="lh-title" className="text-base font-medium tracking-tight text-ink">
              Manage Letterhead
            </h3>
            <p className="mt-0.5 text-xs text-ink-2">Stamped behind every page of the exported VPAA report.</p>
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

        <div className="grid flex-1 gap-5 overflow-auto p-5 sm:grid-cols-[minmax(0,15rem)_1fr]">
          <div>
            <p className={`${LABEL} mb-2`}>{pending ? 'New (not saved yet)' : 'Active letterhead'}</p>
            <div className="flex aspect-[210/297] items-center justify-center overflow-hidden rounded-md border border-hair bg-white">
              {active === undefined && !pending ? (
                <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none text-ink-3" aria-hidden />
              ) : shown ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={shown.dataUrl} alt="Letterhead preview" className="h-full w-full object-contain" />
              ) : (
                <p className="px-4 text-center text-xs text-zinc-500">
                  No letterhead is available. Reports use a plain text header.
                </p>
              )}
            </div>
            {shown && (
              <p className="mt-2 truncate text-xs text-ink-2" title={shown.name}>
                {shown.name}
                <span className="font-mono text-ink-3">
                  {' '}
                  · {shown.width}×{shown.height}px
                </span>
              </p>
            )}
          </div>

          <div className="space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                choose(e.dataTransfer.files[0]);
              }}
              className={`flex flex-col items-center gap-2 rounded-lg border border-dashed px-4 py-8 text-center transition-colors duration-150 ${
                dragging ? 'border-edge-focus bg-wash' : 'border-hair-strong bg-surface'
              }`}
            >
              {busy === 'read' ? (
                <Loader2 className="h-6 w-6 animate-spin motion-reduce:animate-none text-ink-2" aria-hidden />
              ) : (
                <FileImage className="h-6 w-6 text-ink-3" aria-hidden />
              )}
              <p className="text-sm font-medium text-ink">
                {busy === 'read' ? 'Reading file…' : 'Drop a new letterhead here'}
              </p>
              <p className={LABEL}>PNG · JPG · PDF (first page) · A4 portrait · max 8 MB</p>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => inputRef.current?.click()}
                className={`mt-1 inline-flex items-center rounded-md border border-hair-strong bg-black px-4 py-2 text-xs font-medium text-white transition duration-100 hover:bg-zinc-800 active:scale-[0.98] disabled:opacity-60 dark:bg-white dark:text-black dark:hover:bg-zinc-200 ${RING}`}
              >
                Choose file
              </button>
              <input
                ref={inputRef}
                type="file"
                accept=".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf"
                className="sr-only"
                aria-label="Upload letterhead file"
                onChange={(e) => choose(e.target.files?.[0])}
              />
            </div>

            {error && (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-hair bg-surface px-3 py-2 text-xs text-ink"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-500" aria-hidden />
                {error}
              </p>
            )}
            {notice && (
              <p
                role="status"
                className="flex items-start gap-2 rounded-lg border border-hair bg-surface px-3 py-2 text-xs text-ink"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden />
                {notice}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={save}
                disabled={!pending || busy !== null}
                className={`inline-flex items-center gap-2 rounded-md border border-hair-strong bg-black px-4 py-2 text-xs font-medium text-white transition duration-100 hover:bg-zinc-800 active:scale-[0.98] disabled:opacity-40 dark:bg-white dark:text-black dark:hover:bg-zinc-200 ${RING}`}
              >
                {busy === 'save' && <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden />}
                Save and set as active
              </button>
              {pending && (
                <button
                  type="button"
                  onClick={() => setPending(null)}
                  disabled={busy !== null}
                  className={`rounded-md border border-hair bg-transparent px-3 py-2 text-xs font-medium text-ink transition duration-100 hover:bg-wash active:scale-[0.98] ${RING}`}
                >
                  Discard
                </button>
              )}
              {isCustom && !pending && (
                <button
                  type="button"
                  onClick={reset}
                  disabled={busy !== null}
                  className={`inline-flex items-center gap-1.5 rounded-md border border-hair bg-transparent px-3 py-2 text-xs font-medium text-ink transition duration-100 hover:bg-wash active:scale-[0.98] ${RING}`}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                  Reset to CICT default
                </button>
              )}
            </div>

            <p className="text-xs leading-relaxed text-ink-3">
              Report content stays between 45 mm and 250 mm from the top, clear of the header seal and the footer logos.
              The letterhead is stored only in this browser. This app has no user accounts, so anyone using this browser
              profile can change it.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
