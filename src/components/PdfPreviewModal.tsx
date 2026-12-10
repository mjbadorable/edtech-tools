'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Download, FileImage, Info, Loader2, X } from 'lucide-react';
import { BTN_GHOST, BTN_PRIMARY } from '@/components/buttonStyles';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';
const RING = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link';

/**
 * Shows a generated PDF in an embedded viewer before it is saved. The blob never leaves the browser:
 * the object URL is created on mount and revoked on unmount.
 */
export default function PdfPreviewModal({
  blob,
  fileName,
  title = 'Report Preview — Grade Encoding Status Report',
  letterheadNudge = false,
  onSetLetterhead,
  onClose,
}: {
  blob: Blob;
  fileName: string;
  title?: string;
  /** True when no custom letterhead is saved yet (the bundled CICT default is in use). */
  letterheadNudge?: boolean;
  onSetLetterhead?: () => void;
  onClose: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);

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

  const download = () => {
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-preview-title"
      onKeyDown={trapTab}
      onClick={onClose}
    >
      <div
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-5xl flex-col gap-3 rounded-[20px] bg-qa-s1 p-4 shadow-2xl sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 id="pdf-preview-title" className="text-base font-bold tracking-tight text-qa-ink">
              {title}
            </h3>
            <span className="mt-1 inline-block rounded-full bg-qa-s3 px-2.5 py-0.5 text-xs font-medium text-qa-ink3">
              A4 portrait · built in your browser
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={download} disabled={!url} className={BTN_PRIMARY}>
              <Download className="h-4 w-4" aria-hidden />
              Download PDF
            </button>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Close preview (Esc)"
              className={`inline-flex h-11 w-11 items-center justify-center rounded-full bg-qa-s3 text-qa-ink2 transition-colors duration-150 hover-fine:bg-qa-hov hover-fine:text-qa-ink active:scale-[0.97] ${RING}`}
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>

        {letterheadNudge && onSetLetterhead && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-qa-gold-soft px-4 py-2.5 text-sm text-qa-ink2">
            <p className="flex min-w-0 items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-qa-gold-ink" aria-hidden />
              <span>
                This report uses the default CICT letterhead. Set your own and it&apos;s saved in this browser only.
              </span>
            </p>
            <button type="button" onClick={onSetLetterhead} className={`${BTN_GHOST} min-h-[36px] bg-qa-s1`}>
              <FileImage className="h-4 w-4" aria-hidden />
              Set letterhead
            </button>
          </div>
        )}

        <div className="relative">
          {!loaded && (
            <div
              className="absolute inset-0 flex items-center justify-center rounded-[14px] bg-qa-s2"
              role="status"
            >
              <Loader2 className="h-6 w-6 animate-spin text-qa-ink3 motion-reduce:animate-none" aria-hidden />
              <span className="sr-only">Loading preview</span>
            </div>
          )}
          {url && (
            <iframe
              src={`${url}#toolbar=0`}
              title="VPAA report preview"
              onLoad={() => setLoaded(true)}
              className="h-[70vh] w-full rounded-[14px] bg-white md:h-[78vh]"
            />
          )}
        </div>
        <p className="text-xs text-qa-ink3">
          Not showing? Some phone browsers cannot display PDFs inside a page. Use Download PDF instead.
        </p>
      </div>
    </div>
  );
}
