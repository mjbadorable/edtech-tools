'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronDown, ImagePlus, RotateCcw, Trash2, X } from 'lucide-react';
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
const LABEL = 'text-xs font-mono uppercase tracking-wider text-ink-3';
const INPUT =
  'mt-1 w-full rounded-md border border-hair bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-3 focus:border-edge-focus focus:outline-none';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const TARGET_W = 480;
const TARGET_H = 126; // Same 480:126 aspect as the 49mm x 12.9mm stamp box in the PDF

type Who = keyof ReportSignatories;
const SECTIONS: { key: Who; heading: string }[] = [
  { key: 'preparedBy', heading: 'Prepared by' },
  { key: 'notedBy', heading: 'Noted by' },
];

/** Normalizes any uploaded PNG/JPEG/WebP signature onto a crisp transparent 480x126 PNG canvas. */
function normalizeSignatureFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please choose a PNG, JPEG, or WebP signature image.'));
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      reject(new Error('Signature image must be under 5 MB.'));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = TARGET_W;
        canvas.height = TARGET_H;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas is unavailable in this browser.');
        const scale = Math.min(TARGET_W / img.naturalWidth, TARGET_H / img.naturalHeight, 1);
        const drawW = img.naturalWidth * scale;
        const drawH = img.naturalHeight * scale;
        // Align slightly left/bottom-centered so the signature rests naturally above the PDF line.
        const dx = (TARGET_W - drawW) / 2;
        const dy = TARGET_H - drawH;
        ctx.clearRect(0, 0, TARGET_W, TARGET_H);
        ctx.drawImage(img, dx, dy, drawW, drawH);
        resolve(canvas.toDataURL('image/png'));
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Could not process signature image.'));
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read that image file.'));
    };
    img.src = url;
  });
}

/** Edit who signs the exported VPAA report (plus optional e-signatures). Saved in this browser only (localStorage). */
export default function SignatoriesModal({ onClose }: { onClose: () => void }) {
  const [value, setValue] = useState<ReportSignatories>(DEFAULT_SIGNATORIES);
  const [openSig, setOpenSig] = useState<Record<Who, boolean>>({ preparedBy: false, notedBy: false });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const fileRefs = useRef<Record<Who, HTMLInputElement | null>>({ preparedBy: null, notedBy: null });

  useEffect(() => {
    const loaded = loadSignatories();
    setValue(loaded);
    setOpenSig({
      preparedBy: Boolean(loaded.preparedBy.signatureDataUrl),
      notedBy: Boolean(loaded.notedBy.signatureDataUrl),
    });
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

  const handleSignaturePick = async (who: Who, file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await normalizeSignatureFile(file);
      setError(null);
      setSaved(false);
      setValue((cur) => ({ ...cur, [who]: { ...cur[who], signatureDataUrl: dataUrl } }));
      setOpenSig((cur) => ({ ...cur, [who]: true }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load signature image.');
    }
  };

  const removeSignature = (who: Who) => {
    setSaved(false);
    setValue((cur) => {
      const next = { ...cur[who] };
      delete next.signatureDataUrl;
      return { ...cur, [who]: next };
    });
  };

  const save = () => {
    const clean = normalizeSignatories(value);
    if (saveSignatories(clean)) {
      setValue(clean);
      setError(null);
      setSaved(true);
    } else {
      setError('This browser blocked saving (storage quota or private mode). Try a smaller signature image.');
    }
  };

  const reset = () => {
    resetSignatories();
    setValue(DEFAULT_SIGNATORIES);
    setOpenSig({ preparedBy: false, notedBy: false });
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
      <div className="absolute inset-0 bg-scrim" onClick={onClose} aria-hidden />
      <div
        ref={panelRef}
        className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-hair bg-panel shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-hair px-5 py-4">
          <div>
            <h3 id="sig-title" className="text-base font-semibold tracking-tight text-ink">
              Signatories
            </h3>
            <p className="mt-0.5 text-xs text-ink-2">Printed at the bottom of page 1 of the VPAA report.</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close (Esc)"
            className={`inline-flex h-9 w-9 items-center justify-center rounded-md text-ink-2 transition duration-100 hover:bg-wash hover:text-ink active:scale-[0.98] ${RING}`}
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
          {SECTIONS.map(({ key, heading }) => {
            const sigUrl = value[key].signatureDataUrl;
            const expanded = openSig[key];
            return (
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

                {/* Collapsible E-Signature Dropdown */}
                <div className="overflow-hidden rounded-lg border border-hair bg-surface">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setOpenSig((cur) => ({ ...cur, [key]: !cur[key] }))}
                    className={`flex min-h-[40px] w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-wash ${RING}`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <ImagePlus className="h-3.5 w-3.5 text-ink-3" aria-hidden />
                      <span>E-Signature image</span>
                      {sigUrl ? (
                        <span className="rounded bg-qa-green-b px-1.5 py-0.5 font-mono text-xs text-qa-green-t">
                          Added
                        </span>
                      ) : (
                        <span className="font-mono text-xs text-ink-3">Optional</span>
                      )}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 text-ink-3 transition-transform duration-150 ${expanded ? 'rotate-180' : ''}`}
                      aria-hidden
                    />
                  </button>

                  {expanded && (
                    <div className="space-y-3 border-t border-hair p-3">
                      {sigUrl ? (
                        <div className="flex items-center justify-center rounded-md border border-hair bg-white px-3 py-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={sigUrl}
                            alt={`${heading} signature preview`}
                            className="max-h-14 w-auto object-contain"
                          />
                        </div>
                      ) : (
                        <p className="text-xs text-ink-3">
                          Add a transparent PNG or JPEG signature. It stays in this browser only and stamps above the
                          signature line on Page 1.
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          ref={(el) => {
                            fileRefs.current[key] = el;
                          }}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="sr-only"
                          aria-label={`Choose ${heading.toLowerCase()} signature image`}
                          onChange={(e) => {
                            void handleSignaturePick(key, e.target.files?.[0]);
                            e.target.value = '';
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => fileRefs.current[key]?.click()}
                          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-hair bg-qa-s2 px-3 text-xs font-medium text-ink transition-colors hover:bg-qa-s3 ${RING}`}
                        >
                          <ImagePlus className="h-3.5 w-3.5" aria-hidden />
                          <span>{sigUrl ? 'Replace image' : 'Choose signature'}</span>
                        </button>
                        {sigUrl && (
                          <button
                            type="button"
                            onClick={() => removeSignature(key)}
                            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-hair px-3 text-xs font-medium text-qa-red-t transition-colors hover:bg-qa-red-b ${RING}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </fieldset>
            );
          })}

          {error && (
            <p role="alert" className="text-xs text-qa-red-t">
              {error}
            </p>
          )}
          {saved && !error && (
            <p role="status" className="text-xs text-qa-green-t">
              Saved. The next PDF preview or download will include these details.
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={reset}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-hair bg-transparent px-3 text-xs font-medium text-ink transition duration-100 hover:bg-wash active:scale-[0.98] ${RING}`}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden />
              Reset to defaults
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className={`min-h-[40px] rounded-md border border-hair bg-transparent px-3.5 text-xs font-medium text-ink transition duration-100 hover:bg-wash active:scale-[0.98] ${RING}`}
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
