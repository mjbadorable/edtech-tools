'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { QA_BTN_ICON, QA_BTN_SECONDARY } from '@/components/qa/styles';

export interface QaConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning';
}

type ConfirmFn = (options: QaConfirmOptions) => Promise<boolean>;

const QaConfirmContext = createContext<ConfirmFn | null>(null);

interface PendingConfirm extends QaConfirmOptions {
  resolve: (ok: boolean) => void;
  returnFocusTo: HTMLElement | null;
}

export function QaConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const confirmBtnRef = useRef<HTMLButtonElement>(null);

  const confirm = useCallback<ConfirmFn>((options) => {
    return new Promise<boolean>((resolve) => {
      const active = typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
      setPending({
        ...options,
        resolve,
        returnFocusTo: active,
      });
    });
  }, []);

  const settle = useCallback((ok: boolean) => {
    setPending((curr) => {
      if (!curr) return null;
      curr.resolve(ok);
      const target = curr.returnFocusTo;
      requestAnimationFrame(() => {
        if (target && target.isConnected) target.focus();
      });
      return null;
    });
  }, []);

  useEffect(() => {
    if (!pending) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => confirmBtnRef.current?.focus());

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        settle(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [pending, settle]);

  function trapTab(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'Tab' || !panelRef.current) return;
    const nodes = panelRef.current.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    if (nodes.length === 0) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  const tone = pending?.tone ?? 'danger';
  const Icon = tone === 'danger' ? Trash2 : AlertTriangle;

  return (
    <QaConfirmContext.Provider value={confirm}>
      {children}
      {pending &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[75] flex items-center justify-center bg-scrim px-4 py-6"
            onClick={() => settle(false)}
          >
            <div
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="qa-confirm-title"
              aria-describedby={pending.description ? 'qa-confirm-desc' : undefined}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={trapTab}
              className="w-full max-w-md overflow-hidden rounded-xl border border-hair-strong bg-qa-s1 shadow-2xl"
            >
              <div className="flex items-start gap-3.5 p-5">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                    tone === 'danger' ? 'bg-qa-red-b text-qa-red-t' : 'bg-qa-s3 text-qa-amber-t'
                  }`}
                  aria-hidden
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 id="qa-confirm-title" className="text-base font-semibold leading-snug text-qa-ink">
                      {pending.title}
                    </h2>
                    <button
                      type="button"
                      aria-label="Close confirmation"
                      onClick={() => settle(false)}
                      className={`${QA_BTN_ICON} -mr-1 -mt-1 !h-8 !w-8 shrink-0`}
                    >
                      <X className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                  {pending.description && (
                    <p id="qa-confirm-desc" className="text-sm leading-relaxed text-qa-ink3">
                      {pending.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-hair bg-qa-s2 px-5 py-3.5">
                <button
                  type="button"
                  onClick={() => settle(false)}
                  className={`${QA_BTN_SECONDARY} min-h-[40px] px-4`}
                >
                  {pending.cancelLabel ?? 'Cancel'}
                </button>
                <button
                  ref={confirmBtnRef}
                  type="button"
                  onClick={() => settle(true)}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md px-4 text-sm font-semibold transition-transform duration-150 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link ${
                    tone === 'danger'
                      ? 'bg-[#dc2626] text-white hover-fine:bg-[#b91c1c]'
                      : 'bg-qa-accent text-qa-primary-fg hover-fine:bg-qa-accent-h'
                  }`}
                >
                  {pending.confirmLabel ?? (tone === 'danger' ? 'Delete' : 'Confirm')}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </QaConfirmContext.Provider>
  );
}

export function useQaConfirm(): ConfirmFn {
  const ctx = useContext(QaConfirmContext);
  if (!ctx) {
    // Graceful fallback if rendered outside QaConfirmProvider in isolated tests.
    return async (opts) => (typeof window !== 'undefined' ? window.confirm(opts.title) : false);
  }
  return ctx;
}
