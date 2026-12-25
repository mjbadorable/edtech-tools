'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { QaComboboxField } from '@/components/qa/QaComboboxField';
import { QaSelectField } from '@/components/qa/QaSelectField';
import { QA_BTN_ICON, QA_BTN_PRIMARY, QA_BTN_SECONDARY, QA_INPUT, QA_STATUS_PILL } from '@/components/qa/styles';
import {
  MILESTONE_PHASES,
  MILESTONE_STATUSES,
  type MilestonePatch,
  type MilestoneStatus,
  type QaMilestone,
} from '@/lib/qa-tracker/types';
import { resolveMilestonePhase } from '@/lib/qa-tracker/v2Helpers';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Id of the Timeline search box: the stable place focus goes when the edited row is gone or hidden. */
const TIMELINE_SEARCH_ID = 'qa-timeline-search';

interface Props {
  milestone: QaMilestone;
  phaseSuggestions?: readonly string[];
  /** Where focus goes on close (the row's ⋯ button or the Calendar panel's Edit button). */
  returnFocusTo: HTMLElement | null;
  /** Saves the patch; throws on failure (the caller shows the error toast). */
  onSave: (patch: MilestonePatch) => Promise<void>;
  onClose: () => void;
}

function draftFrom(m: QaMilestone): MilestonePatch {
  return {
    title: m.title,
    phase: resolveMilestonePhase(m),
    targetDate: m.targetDate,
    status: m.status,
    owner: m.owner,
    notes: m.notes,
  };
}

/** Focus the first candidate that is still in the page and can actually take focus. */
function restoreFocus(target: HTMLElement | null, milestoneId: string) {
  requestAnimationFrame(() => {
    const candidates: (HTMLElement | null)[] = [
      target,
      // The row re-rendered (e.g. it moved phase): find its new ⋯ button.
      document.querySelector<HTMLElement>(`[data-ms-actions="${CSS.escape(milestoneId)}"]`),
      // The row is gone or in a collapsed phase: fall back to the Timeline search box, then the active tab.
      document.getElementById(TIMELINE_SEARCH_ID),
      document.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]'),
    ];
    for (const el of candidates) {
      if (!el?.isConnected) continue;
      el.focus();
      if (document.activeElement === el) return;
    }
  });
}

/**
 * Edit milestone dialog. Portaled to document.body so it sits above the sticky top bar and the
 * .qa-stagger transform stacking context. Mount it with key={milestone.id} so the draft resets per milestone.
 */
export function EditMilestoneModal({
  milestone,
  phaseSuggestions = MILESTONE_PHASES,
  returnFocusTo,
  onSave,
  onClose,
}: Props) {
  const [draft, setDraft] = useState<MilestonePatch>(() => draftFrom(milestone));
  const [saving, setSaving] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const savingRef = useRef(false);
  savingRef.current = saving;

  const set = <K extends keyof MilestonePatch>(key: K, value: MilestonePatch[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  function close() {
    onClose();
    restoreFocus(returnFocusTo, milestone.id);
  }
  const closeRef = useRef(close);
  closeRef.current = close;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || savingRef.current) return;
      // An open Phase/Status list owns Escape (QaMenu stops it in the capture phase). Kept as a second guard.
      if (
        e.defaultPrevented ||
        document.querySelector('[role="menu"]') ||
        panelRef.current?.querySelector('[role="listbox"]')
      ) {
        return;
      }
      closeRef.current();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    // Focus the title after the row menu's own focus-return frame, so it is not pulled back behind the dialog.
    const raf = requestAnimationFrame(() => titleRef.current?.focus());
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, []);

  function trapTab(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'Tab' || !panelRef.current) return;
    const items = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const inside = panelRef.current.contains(document.activeElement);
    if (e.shiftKey && (document.activeElement === first || !inside)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
      e.preventDefault();
      first.focus();
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (draft.title.trim().length < 2 || saving) return;
    setSaving(true);
    try {
      await onSave({
        ...draft,
        title: draft.title.trim(),
        phase: draft.phase.trim() || 'General',
        targetDate: draft.targetDate.trim(),
        owner: draft.owner.trim(),
        notes: draft.notes.trim(),
      });
      close();
    } catch {
      // The caller already showed an error toast; keep the dialog open so nothing typed is lost.
    } finally {
      setSaving(false);
    }
  }

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-ms-title"
      onKeyDown={trapTab}
    >
      <div
        className="absolute inset-0 bg-scrim"
        aria-hidden
        onClick={() => {
          if (!saving) close();
        }}
      />
      <div
        ref={panelRef}
        className="relative flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-hair bg-qa-s1 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 border-b border-hair px-5 py-4">
          <h3 id="edit-ms-title" className="text-base font-semibold text-qa-ink">
            Edit milestone
          </h3>
          <button type="button" aria-label="Close" disabled={saving} onClick={close} className={QA_BTN_ICON}>
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <form onSubmit={handleSubmit} data-qa-scroll className="space-y-4 overflow-y-auto p-5">
          <label className="block space-y-1.5 text-xs font-medium text-qa-ink2">
            <span>Milestone title</span>
            <input
              ref={titleRef}
              required
              minLength={2}
              maxLength={120}
              value={draft.title}
              onChange={(e) => set('title', e.target.value)}
              className={QA_INPUT}
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <QaComboboxField
              id="edit-ms-phase"
              label="Phase"
              value={draft.phase}
              suggestions={phaseSuggestions}
              placeholder="Phase or group"
              onChange={(ph) => set('phase', ph)}
            />
            <QaSelectField<MilestoneStatus>
              id="edit-ms-status"
              label="Status"
              value={draft.status}
              options={MILESTONE_STATUSES}
              onChange={(st) => set('status', st)}
              renderMark={(st) => (
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: QA_STATUS_PILL(st).dot }}
                  aria-hidden
                />
              )}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5 text-xs font-medium text-qa-ink2">
              <span>Target date</span>
              <input
                type="date"
                value={draft.targetDate}
                onChange={(e) => set('targetDate', e.target.value)}
                className={QA_INPUT}
              />
            </label>

            <label className="block space-y-1.5 text-xs font-medium text-qa-ink2">
              <span>Responsible</span>
              <input
                maxLength={80}
                value={draft.owner}
                onChange={(e) => set('owner', e.target.value)}
                placeholder="e.g. EdTech, Developers"
                className={QA_INPUT}
              />
            </label>
          </div>

          <label className="block space-y-1.5 text-xs font-medium text-qa-ink2">
            <span>Notes</span>
            <textarea
              rows={3}
              maxLength={400}
              value={draft.notes}
              onChange={(e) => set('notes', e.target.value)}
              placeholder="Optional context, MOM reference, or deliverables"
              className={`${QA_INPUT} py-2.5`}
            />
          </label>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" disabled={saving} onClick={close} className={QA_BTN_SECONDARY}>
              Cancel
            </button>
            <button type="submit" disabled={saving || draft.title.trim().length < 2} className={QA_BTN_PRIMARY}>
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
