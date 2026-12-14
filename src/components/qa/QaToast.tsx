'use client';

import { X } from 'lucide-react';
import type { QaNoticeTone } from '@/lib/qa-tracker/workspace';

export type QaToastTone = QaNoticeTone;

export interface QaToastMessage {
  id: number;
  tone: QaToastTone;
  text: string;
}

const DOT: Record<QaToastTone, string> = {
  ok: 'bg-[#10b981]', // green: done
  info: 'bg-qa-gold', // gold: neutral notice
  error: 'bg-[#ff6568]', // rose: something failed
};

/**
 * Floating action feedback on the IDE tonal surface. The live region stays mounted so
 * screen readers announce each new message; dismissal is automatic (timer lives in the caller).
 */
export function QaToast({ toast, onDismiss }: { toast: QaToastMessage | null; onDismiss: () => void }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-[55] flex justify-end sm:inset-x-auto sm:right-6 sm:bottom-6"
    >
      {toast && (
        <div
          key={toast.id}
          className="qa-toast pointer-events-auto flex max-w-sm items-center gap-3 rounded-[14px] bg-qa-menu py-2.5 pl-4 pr-2 text-sm font-medium text-qa-ink shadow-[0_16px_40px_-12px_var(--qa-shadow)]"
        >
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${DOT[toast.tone]}`} aria-hidden />
          <span className="min-w-0 flex-1">{toast.text}</span>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-qa-ink3 hover-fine:bg-qa-hov hover-fine:text-qa-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-qa-link"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
