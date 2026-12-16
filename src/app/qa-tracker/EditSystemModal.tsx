'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { QA_BTN_ICON, QA_BTN_PRIMARY, QA_BTN_SECONDARY, QA_INPUT } from '@/components/qa/styles';
import type { QaSystem, QaSystemPatch } from '@/lib/qa-tracker/types';

export interface EditSystemModalProps {
  system: QaSystem;
  onSave: (patch: QaSystemPatch) => Promise<void>;
  onClose: () => void;
}

export function EditSystemModal({ system, onSave, onClose }: EditSystemModalProps) {
  const [draft, setDraft] = useState<QaSystemPatch>({
    name: system.name,
    code: system.code,
    environmentUrl: system.environmentUrl ?? '',
    owner: system.owner ?? '',
    version: system.version ?? '',
    notes: system.notes ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    nameRef.current?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (saving) return;
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      if (prevFocus && prevFocus.isConnected) prevFocus.focus();
    };
  }, [onClose, saving]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (draft.name.trim().length < 2) {
      setError('System name must be at least 2 characters.');
      return;
    }
    if (draft.code.trim().length < 2) {
      setError('Short code must be at least 2 characters.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: draft.name.trim(),
        code: draft.code.trim().toUpperCase(),
        environmentUrl: draft.environmentUrl.trim(),
        owner: draft.owner.trim(),
        version: draft.version.trim(),
        notes: draft.notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save system settings.');
    } finally {
      setSaving(false);
    }
  }

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-system-title"
        className="w-full max-w-lg rounded-xl border border-hair bg-qa-s1 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-hair px-6 py-4">
          <h2 id="edit-system-title" className="text-base font-bold text-qa-ink">
            System settings
          </h2>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close dialog"
            className={QA_BTN_ICON}
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[75vh] space-y-4 overflow-y-auto px-6 py-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="space-y-1.5 sm:col-span-2">
              <span className="block text-xs font-medium text-qa-ink2">System name</span>
              <input
                ref={nameRef}
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                maxLength={100}
                required
                className={`${QA_INPUT} w-full`}
              />
            </label>
            <label className="space-y-1.5">
              <span className="block text-xs font-medium text-qa-ink2">Short code</span>
              <input
                value={draft.code}
                onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase() })}
                maxLength={20}
                required
                className={`${QA_INPUT} w-full font-mono uppercase`}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="space-y-1.5">
              <span className="block text-xs font-medium text-qa-ink2">Owner / Unit</span>
              <input
                value={draft.owner}
                onChange={(e) => setDraft({ ...draft, owner: e.target.value })}
                placeholder="e.g. EdTech"
                maxLength={80}
                className={`${QA_INPUT} w-full`}
              />
            </label>
            <label className="space-y-1.5">
              <span className="block text-xs font-medium text-qa-ink2">Version / Build</span>
              <input
                value={draft.version}
                onChange={(e) => setDraft({ ...draft, version: e.target.value })}
                placeholder="e.g. v2.1.0"
                maxLength={40}
                className={`${QA_INPUT} w-full font-mono`}
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="block text-xs font-medium text-qa-ink2">Staging / Environment URL</span>
            <input
              type="url"
              value={draft.environmentUrl}
              onChange={(e) => setDraft({ ...draft, environmentUrl: e.target.value })}
              placeholder="https://staging.example.edu.ph"
              maxLength={240}
              className={`${QA_INPUT} w-full`}
            />
          </label>

          <label className="block space-y-1.5">
            <span className="block text-xs font-medium text-qa-ink2">Notes</span>
            <textarea
              value={draft.notes}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              placeholder="Scope, stakeholders, or release notes"
              rows={3}
              maxLength={600}
              className={`${QA_INPUT} min-h-[84px] w-full py-2.5`}
            />
          </label>

          {error && <p className="text-xs font-medium text-qa-red-t">{error}</p>}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button type="button" disabled={saving} onClick={onClose} className={QA_BTN_SECONDARY}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className={QA_BTN_PRIMARY}>
              {saving ? 'Saving…' : 'Save settings'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
