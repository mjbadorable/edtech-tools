'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { AttendeeChipsInput } from '@/components/qa/AttendeeChipsInput';
import { MeetingSummaryEditor } from '@/components/qa/MeetingSummaryEditor';
import { QA_BTN_ICON, QA_BTN_PRIMARY, QA_BTN_SECONDARY, QA_INPUT } from '@/components/qa/styles';
import type { QaMeeting, QaMeetingPatch } from '@/lib/qa-tracker/types';

export interface EditMeetingModalProps {
  meeting: QaMeeting;
  onSave: (patch: QaMeetingPatch) => Promise<void>;
  onClose: () => void;
}

export function EditMeetingModal({ meeting, onSave, onClose }: EditMeetingModalProps) {
  const [draft, setDraft] = useState<QaMeetingPatch>({
    title: meeting.title,
    meetingDate: meeting.meetingDate,
    attendees: meeting.attendees ?? '',
    summary: meeting.summary ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    titleRef.current?.focus();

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
    if (draft.title.trim().length < 2) {
      setError('Meeting title must be at least 2 characters.');
      return;
    }
    if (draft.meetingDate.trim().length < 4) {
      setError('Meeting date is required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        title: draft.title.trim(),
        meetingDate: draft.meetingDate.trim(),
        attendees: draft.attendees.trim(),
        summary: draft.summary.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save meeting minutes.');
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
        aria-labelledby="edit-meeting-title"
        className="w-full max-w-2xl rounded-xl border border-hair bg-qa-s1 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-hair px-6 py-4">
          <h2 id="edit-meeting-title" className="text-base font-bold text-qa-ink">
            Edit meeting minutes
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
              <span className="block text-xs font-medium text-qa-ink2">Meeting title</span>
              <input
                ref={titleRef}
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                maxLength={140}
                required
                className={`${QA_INPUT} w-full`}
              />
            </label>
            <label className="space-y-1.5">
              <span className="block text-xs font-medium text-qa-ink2">Meeting date</span>
              <input
                type="date"
                value={draft.meetingDate}
                onChange={(e) => setDraft({ ...draft, meetingDate: e.target.value })}
                required
                className={`${QA_INPUT} w-full`}
              />
            </label>
          </div>

          <AttendeeChipsInput
            id="edit-meeting-attendees"
            value={draft.attendees}
            onChange={(attendees) => setDraft({ ...draft, attendees })}
          />

          <MeetingSummaryEditor
            value={draft.summary}
            onChange={(summary) => setDraft({ ...draft, summary })}
          />

          {error && <p className="text-xs font-medium text-qa-red-t">{error}</p>}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button type="button" disabled={saving} onClick={onClose} className={QA_BTN_SECONDARY}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className={QA_BTN_PRIMARY}>
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
