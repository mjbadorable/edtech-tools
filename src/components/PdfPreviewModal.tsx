'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Download, Loader2, X } from 'lucide-react';
import { BTN_PRIMARY } from '@/components/buttonStyles';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';
const RING = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-focusring';

/**
 * Shows a generated PDF in an embedded viewer before it is saved. The blob never leaves the browser:
 * the object URL is created on mount and revoked on unmount.
 */
export default function PdfPreviewModal({
  blob,
  fileName,
  title = 'Report Preview — Grade Encoding Status Report',
  onClose,
}: {
  blob: Blob;
  fileName: string;
  title?: string;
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
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-preview-title"
      onKeyDown={trapTab}
      onClick={onClose}
    >
      <div
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-5xl flex-col gap-3 rounded-lg border border-hair bg-panel p-4 shadow-2xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 id="pdf-preview-title" className="text-base font-medium tracking-tight text-ink">
              {title}
            </h3>
            <span className="mt-1 inline-block rounded-full border border-hair bg-surface px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-3">
              A4 Portrait · Client-Side Vector Render
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={download} disabled={!url} className={BTN_PRIMARY}>
              <Download className="h-3.5 w-3.5" aria-hidden />
              Download PDF
            </button>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Close preview (Esc)"
              className={`rounded-md p-1.5 text-ink-2 transition duration-100 hover:bg-wash hover:text-ink active:scale-[0.98] ${RING}`}
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>

        <div className="relative">
          {!loaded && (
            <div
              className="absolute inset-0 flex items-center justify-center rounded-md border border-hair bg-surface"
              role="status"
            >
              <Loader2 className="h-6 w-6 animate-spin text-ink-3 motion-reduce:animate-none" aria-hidden />
              <span className="sr-only">Loading preview</span>
            </div>
          )}
          {url && (
            <iframe
              src={`${url}#toolbar=0`}
              title="VPAA report preview"
              onLoad={() => setLoaded(true)}
              className="h-[75vh] w-full rounded-md border border-hair bg-white md:h-[82vh]"
            />
          )}
        </div>
        <p className="text-[11px] text-ink-3">
          Not showing? Some phone browsers cannot display PDFs inside a page. Use Download PDF instead.
        </p>
      </div>
    </div>
  );
}
