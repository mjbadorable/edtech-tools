'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { QA_BTN_ICON, QA_BTN_SECONDARY_SM } from '@/components/qa/styles';
import {
  MAX_TEST_CASE_SCREENSHOTS,
  extractClipboardImages,
  formatFileSize,
  normalizePastedScreenshot,
} from '@/lib/qa-tracker/screenshots';
import type { QaTestCaseScreenshot } from '@/lib/qa-tracker/types';

interface LightboxProps {
  screenshots: QaTestCaseScreenshot[];
  index: number;
  code: string;
  onChangeIndex: (next: number) => void;
  onClose: () => void;
  onRemove?: (storageId: string) => Promise<boolean>;
}

function ScreenshotLightbox({
  screenshots,
  index,
  code,
  onChangeIndex,
  onClose,
  onRemove,
}: LightboxProps) {
  const [removing, setRemoving] = useState(false);
  const current = screenshots[index];

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowLeft' && screenshots.length > 1) {
        e.preventDefault();
        onChangeIndex((index - 1 + screenshots.length) % screenshots.length);
      } else if (e.key === 'ArrowRight' && screenshots.length > 1) {
        e.preventDefault();
        onChangeIndex((index + 1) % screenshots.length);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [index, screenshots.length, onChangeIndex, onClose]);

  if (!current || typeof document === 'undefined') return null;

  async function handleDelete() {
    if (!onRemove || !current) return;
    setRemoving(true);
    try {
      const ok = await onRemove(current.storageId);
      if (ok) {
        if (screenshots.length <= 1) {
          onClose();
        } else {
          onChangeIndex(Math.min(index, screenshots.length - 2));
        }
      }
    } finally {
      setRemoving(false);
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-scrim p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${code} screenshot ${index + 1} of ${screenshots.length}`}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-hair-strong bg-qa-s1 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-hair px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-qa-ink">
              {code} · {current.fileName}
            </p>
            <p className="font-mono text-xs text-qa-ink4">
              {index + 1} of {screenshots.length} · {formatFileSize(current.fileSize)}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {current.url && (
              <a
                href={current.url}
                target="_blank"
                rel="noopener noreferrer"
                className={QA_BTN_SECONDARY_SM}
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                <span>Open</span>
              </a>
            )}
            {onRemove && (
              <button
                type="button"
                disabled={removing}
                onClick={() => void handleDelete()}
                className={`${QA_BTN_ICON} hover-fine:text-qa-red-t`}
                aria-label="Remove screenshot"
                title="Remove screenshot"
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className={QA_BTN_ICON}
              aria-label="Close preview"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>

        <div className="relative flex flex-1 items-center justify-center overflow-auto bg-qa-bg p-4">
          {current.url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={current.url}
              alt={`${code} error screenshot: ${current.fileName}`}
              className="max-h-[72vh] max-w-full rounded-md border border-hair object-contain"
            />
          ) : (
            <p className="text-sm text-qa-ink4">Preview unavailable.</p>
          )}

          {screenshots.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous screenshot"
                onClick={() => onChangeIndex((index - 1 + screenshots.length) % screenshots.length)}
                className={`${QA_BTN_ICON} absolute left-3 top-1/2 -translate-y-1/2 shadow-lg`}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden />
              </button>
              <button
                type="button"
                aria-label="Next screenshot"
                onClick={() => onChangeIndex((index + 1) % screenshots.length)}
                className={`${QA_BTN_ICON} absolute right-3 top-1/2 -translate-y-1/2 shadow-lg`}
              >
                <ChevronRight className="h-4 w-4" aria-hidden />
              </button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

interface CompactStripProps {
  code: string;
  screenshots: QaTestCaseScreenshot[];
  onRemove?: (storageId: string) => Promise<boolean>;
}

/** Compact thumbnail strip shown inside table rows or cards when screenshots exist. */
export function TestCaseScreenshotStrip({ code, screenshots, onRemove }: CompactStripProps) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  if (screenshots.length === 0) return null;

  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      {screenshots.map((shot, idx) => (
        <button
          key={shot.storageId}
          type="button"
          onClick={() => setLightboxIndex(idx)}
          title={`View screenshot: ${shot.fileName}`}
          className="group relative h-10 w-14 overflow-hidden rounded-md border border-hair bg-qa-bg transition-colors hover-fine:border-hair-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link"
        >
          {shot.url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={shot.url}
              alt={`${code} screenshot ${idx + 1}`}
              className="h-full w-full object-cover transition-transform duration-150 group-hover:scale-105"
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center text-qa-ink4">
              <ImageIcon className="h-4 w-4" aria-hidden />
            </span>
          )}
        </button>
      ))}

      {lightboxIndex !== null && (
        <ScreenshotLightbox
          screenshots={screenshots}
          index={lightboxIndex}
          code={code}
          onChangeIndex={setLightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onRemove={onRemove}
        />
      )}
    </div>
  );
}

interface EditorProps {
  code: string;
  screenshots: QaTestCaseScreenshot[];
  onAdd: (file: File) => Promise<boolean>;
  onRemove: (storageId: string) => Promise<boolean>;
}

/** Paste (Ctrl+V), drag-and-drop, and file-picker screenshot attachment area for test case editing. */
export function TestCaseScreenshotEditor({ code, screenshots, onAdd, onRemove }: EditorProps) {
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const remaining = MAX_TEST_CASE_SCREENSHOTS - screenshots.length;

  async function uploadFiles(files: File[]) {
    if (files.length === 0 || uploading) return;
    setUploading(true);
    try {
      for (const raw of files.slice(0, Math.max(1, remaining))) {
        const file = normalizePastedScreenshot(raw);
        await onAdd(file);
      }
    } finally {
      setUploading(false);
    }
  }

  function handlePaste(e: React.ClipboardEvent) {
    const images = extractClipboardImages(e.clipboardData);
    if (images.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      void uploadFiles(images);
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragActive(false);
    const images = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/'));
    if (images.length > 0) {
      void uploadFiles(images);
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length > 0) {
      await uploadFiles(files);
    }
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-qa-ink2">
          Error / Bug Screenshots{' '}
          <span className="font-mono text-qa-ink4">
            ({screenshots.length}/{MAX_TEST_CASE_SCREENSHOTS})
          </span>
        </span>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          multiple
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
        />
        {remaining > 0 && (
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className={QA_BTN_SECONDARY_SM}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden />
            <span>Choose image</span>
          </button>
        )}
      </div>

      {remaining > 0 && (
        <div
          tabIndex={0}
          role="region"
          aria-label={`Paste or drop screenshots for ${code}`}
          onPaste={handlePaste}
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          className={`flex min-h-[56px] cursor-text items-center justify-between gap-3 rounded-lg border border-dashed px-3.5 py-2.5 text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link ${
            dragActive
              ? 'border-qa-link bg-qa-s3 text-qa-ink'
              : 'border-hair-strong bg-qa-bg text-qa-ink3 hover-fine:border-qa-ink4'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {uploading ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-qa-link" aria-hidden />
            ) : (
              <ClipboardPaste className="h-4 w-4 shrink-0 text-qa-ink4" aria-hidden />
            )}
            <span>
              {uploading
                ? 'Uploading screenshot...'
                : 'Click here and press Ctrl+V to paste a screenshot, or drag & drop an image (max 5 MB)'}
            </span>
          </span>
          <kbd className="hidden shrink-0 rounded border border-hair bg-qa-s2 px-1.5 py-0.5 font-mono text-xs text-qa-ink4 sm:inline">
            Ctrl+V
          </kbd>
        </div>
      )}

      {screenshots.length > 0 && (
        <div className="flex flex-wrap gap-2.5">
          {screenshots.map((shot, idx) => (
            <div
              key={shot.storageId}
              className="group relative flex w-36 flex-col overflow-hidden rounded-lg border border-hair bg-qa-bg"
            >
              <button
                type="button"
                onClick={() => setLightboxIndex(idx)}
                className="relative h-24 w-full overflow-hidden bg-qa-s1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-qa-link"
                title={`Preview ${shot.fileName}`}
              >
                {shot.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={shot.url}
                    alt={`${code} screenshot ${idx + 1}`}
                    className="h-full w-full object-cover transition-transform duration-150 group-hover:scale-105"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-qa-ink4">
                    <ImageIcon className="h-5 w-5" aria-hidden />
                  </span>
                )}
              </button>
              <div className="flex items-center justify-between gap-1 border-t border-hair px-2 py-1">
                <span className="truncate font-mono text-xs text-qa-ink3" title={shot.fileName}>
                  {shot.fileName}
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${shot.fileName}`}
                  onClick={() => void onRemove(shot.storageId)}
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-qa-ink4 hover-fine:bg-qa-red-b hover-fine:text-qa-red-t"
                >
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {lightboxIndex !== null && (
        <ScreenshotLightbox
          screenshots={screenshots}
          index={lightboxIndex}
          code={code}
          onChangeIndex={setLightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onRemove={onRemove}
        />
      )}
    </div>
  );
}
