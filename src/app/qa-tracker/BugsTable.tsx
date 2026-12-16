'use client';

import { Fragment, useState } from 'react';
import { ArrowUpRight, Check, ChevronDown, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { QaMenu } from '@/components/qa/QaMenu';
import { useQaConfirm } from '@/components/qa/QaConfirmDialog';
import { QaSelectField } from '@/components/qa/QaSelectField';
import { QaCategoryPicker, type CategoryApi } from '@/components/qa/QaCategories';
import {
  QA_BTN_ICON,
  QA_BTN_PRIMARY,
  QA_BTN_SECONDARY,
  QA_INPUT,
  QA_STATUS_PILL,
} from '@/components/qa/styles';
import {
  BUG_SEVERITIES,
  BUG_STATUSES,
  type BugPatch,
  type BugSeverity,
  type BugStatus,
  type QaBug,
} from '@/lib/qa-tracker/types';
import { splitTestSteps } from '@/lib/qa-tracker/v2Helpers';

const SEVERITY_STYLE: Record<BugSeverity, string> = {
  Critical: 'bg-qa-red-b text-qa-red-t',
  High: 'bg-qa-red-b text-qa-red-t',
  Medium: 'bg-qa-s3 text-qa-amber-t',
  Low: 'bg-qa-s3b text-qa-ink3',
};

const SEVERITY_DOT: Record<BugSeverity, string> = {
  Critical: '#e11d48',
  High: '#ef4444',
  Medium: '#eab308',
  Low: '#71717a',
};

interface Props {
  bugs: QaBug[];
  categoryApi: CategoryApi;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: () => void;
  onUpdate: (bugId: string, patch: BugPatch) => Promise<boolean>;
  onStatusChange: (bugId: string, status: BugStatus) => Promise<boolean>;
  onDelete: (bugId: string) => Promise<boolean>;
  onJumpToTestCase?: (code: string) => void;
}

export function BugsTable({
  bugs,
  categoryApi,
  selectedIds,
  onToggleSelect,
  onToggleSelectAll,
  onUpdate,
  onStatusChange,
  onDelete,
  onJumpToTestCase,
}: Props) {
  const confirm = useQaConfirm();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<BugPatch | null>(null);
  const [saving, setSaving] = useState(false);
  const allSelected = bugs.length > 0 && bugs.every((b) => selectedIds.has(b.id));

  function startEdit(b: QaBug) {
    setEditingId(b.id);
    setDraft({
      title: b.title,
      severity: b.severity,
      status: b.status,
      testCaseCode: b.testCaseCode,
      stepsToReproduce: b.stepsToReproduce,
      actualResult: b.actualResult,
      expectedResult: b.expectedResult,
    });
  }

  async function saveEdit(bugId: string) {
    if (!draft) return;
    setSaving(true);
    try {
      const ok = await onUpdate(bugId, {
        ...draft,
        title: draft.title.trim(),
        testCaseCode: draft.testCaseCode.trim(),
        stepsToReproduce: draft.stepsToReproduce.trim(),
        actualResult: draft.actualResult.trim(),
        expectedResult: draft.expectedResult.trim(),
      });
      if (ok) {
        setEditingId(null);
        setDraft(null);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-hair bg-qa-s1">
      <table className="w-full min-w-[960px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-hair bg-qa-s2 font-mono text-xs text-qa-ink3">
            <th className="w-10 px-3 py-2.5">
              <input
                type="checkbox"
                aria-label="Select all visible defects"
                checked={allSelected}
                onChange={onToggleSelectAll}
                className="h-4 w-4 cursor-pointer rounded border-hair accent-qa-accent"
              />
            </th>
            <th className="px-3.5 py-2.5 font-medium">Bug ID</th>
            <th className="px-3.5 py-2.5 font-medium">Title &amp; Ref</th>
            <th className="px-3.5 py-2.5 font-medium">Steps to Reproduce</th>
            <th className="px-3.5 py-2.5 font-medium">Actual Result</th>
            <th className="px-3.5 py-2.5 font-medium">Expected Result</th>
            <th className="px-3.5 py-2.5 font-medium">Severity</th>
            <th className="px-3.5 py-2.5 font-medium">Status</th>
            <th className="w-12 px-2 py-2.5 text-right font-medium">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-hair">
          {bugs.map((b, idx) => {
            const tone = QA_STATUS_PILL(b.status);
            const steps = b.stepsToReproduce?.trim() ? splitTestSteps(b.stepsToReproduce) : [];
            const isEditing = editingId === b.id && draft !== null;
            const bugNumber = `BUG-${String(idx + 1).padStart(3, '0')}`;
            const checked = selectedIds.has(b.id);

            return (
              <Fragment key={b.id}>
                <tr className={`align-top transition-colors hover-fine:bg-qa-rowh ${checked ? 'bg-qa-s2/60' : ''}`}>
                  <td className="px-3 py-3">
                    <input
                      type="checkbox"
                      aria-label={`Select defect ${b.title}`}
                      checked={checked}
                      onChange={() => onToggleSelect(b.id)}
                      className="mt-0.5 h-4 w-4 cursor-pointer rounded border-hair accent-qa-accent"
                    />
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3 font-mono text-xs font-semibold text-qa-ink tabular-nums">
                    {bugNumber}
                  </td>

                  <td className="max-w-[230px] px-3.5 py-3">
                    <p className="font-medium leading-snug text-qa-ink">{b.title}</p>
                    {b.testCaseCode && (
                      <div className="mt-1">
                        {onJumpToTestCase ? (
                          <button
                            type="button"
                            onClick={() => onJumpToTestCase(b.testCaseCode)}
                            className="inline-flex items-center gap-0.5 font-mono text-xs text-qa-link hover-fine:underline"
                          >
                            <span>{b.testCaseCode}</span>
                            <ArrowUpRight className="h-3 w-3" aria-hidden />
                          </button>
                        ) : (
                          <span className="font-mono text-xs text-qa-ink4">{b.testCaseCode}</span>
                        )}
                      </div>
                    )}
                    <div className="mt-1.5">
                      <QaCategoryPicker api={categoryApi} itemId={b.id} itemLabel={b.title} value={b.categoryIds} />
                    </div>
                  </td>

                  <td className="max-w-[220px] px-3.5 py-3 text-xs leading-relaxed text-qa-ink2">
                    {steps.length > 0 ? (
                      <ol className="list-decimal space-y-0.5 pl-4">
                        {steps.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ol>
                    ) : (
                      <span className="text-qa-ink4">—</span>
                    )}
                  </td>

                  <td className="max-w-[210px] px-3.5 py-3 text-xs leading-relaxed text-qa-ink2">
                    {b.actualResult?.trim() || <span className="text-qa-ink4">—</span>}
                  </td>

                  <td className="max-w-[210px] px-3.5 py-3 text-xs leading-relaxed text-qa-ink3">
                    {b.expectedResult?.trim() || <span className="text-qa-ink4">—</span>}
                  </td>

                  <td className="whitespace-nowrap px-3.5 py-3">
                    <span className={`inline-flex rounded px-2 py-0.5 text-xs font-medium ${SEVERITY_STYLE[b.severity]}`}>
                      {b.severity}
                    </span>
                  </td>

                  <td className="whitespace-nowrap px-3.5 py-3">
                    <QaMenu
                      align="right"
                      widthClass="w-40"
                      trigger={({ open, toggle, ref }) => (
                        <button
                          ref={ref}
                          type="button"
                          onClick={toggle}
                          aria-expanded={open}
                          aria-haspopup="menu"
                          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-transform duration-150 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link ${tone.pill}`}
                        >
                          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: tone.dot }} aria-hidden />
                          <span>{b.status}</span>
                          <ChevronDown className="h-3.5 w-3.5 opacity-75" aria-hidden />
                        </button>
                      )}
                    >
                      {(close) => (
                        <div className="space-y-0.5">
                          {BUG_STATUSES.map((st) => {
                            const active = b.status === st;
                            const stTone = QA_STATUS_PILL(st);
                            return (
                              <button
                                key={st}
                                type="button"
                                role="menuitemradio"
                                aria-checked={active}
                                onClick={() => {
                                  close();
                                  void onStatusChange(b.id, st);
                                }}
                                className={`flex min-h-[40px] w-full items-center justify-between gap-2 rounded-md px-3 text-left text-xs transition-colors ${
                                  active
                                    ? 'bg-qa-s3 font-medium text-qa-ink'
                                    : 'text-qa-ink2 hover-fine:bg-qa-hov hover-fine:text-qa-ink'
                                }`}
                              >
                                <span className="inline-flex items-center gap-2">
                                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: stTone.dot }} aria-hidden />
                                  <span>{st}</span>
                                </span>
                                {active && <Check className="h-3.5 w-3.5 text-qa-ink" aria-hidden />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </QaMenu>
                  </td>

                  <td className="whitespace-nowrap px-2 py-3 text-right">
                    <QaMenu
                      align="right"
                      widthClass="w-44"
                      trigger={({ open, toggle, ref }) => (
                        <button
                          ref={ref}
                          type="button"
                          onClick={toggle}
                          aria-expanded={open}
                          aria-haspopup="menu"
                          aria-label={`Actions for ${b.title}`}
                          className={`${QA_BTN_ICON} !h-9 !w-9`}
                        >
                          <MoreHorizontal className="h-4 w-4" aria-hidden />
                        </button>
                      )}
                    >
                      {(close) => (
                        <div className="space-y-0.5">
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              close();
                              startEdit(b);
                            }}
                            className="flex min-h-[40px] w-full items-center gap-2 rounded-md px-3 text-left text-xs text-qa-ink hover-fine:bg-qa-hov"
                          >
                            <Pencil className="h-3.5 w-3.5 text-qa-ink3" aria-hidden />
                            <span>Edit defect</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              close();
                              void confirm({
                                title: `Move defect "${b.title}" to Trash?`,
                                description: 'You can restore it anytime from the Trash tab.',
                                confirmLabel: 'Move to Trash',
                                tone: 'danger',
                              }).then((ok) => {
                                if (ok) void onDelete(b.id);
                              });
                            }}
                            className="flex min-h-[40px] w-full items-center gap-2 rounded-md px-3 text-left text-xs text-qa-red-t hover-fine:bg-qa-red-b"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </QaMenu>
                  </td>
                </tr>

                {isEditing && (
                  <tr className="bg-qa-s2">
                    <td colSpan={9} className="p-4">
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                          <label className="space-y-1.5 sm:col-span-5">
                            <span className="block text-xs font-medium text-qa-ink2">Defect Title</span>
                            <input
                              value={draft.title}
                              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                              className={`${QA_INPUT} w-full`}
                            />
                          </label>
                          <label className="space-y-1.5 sm:col-span-3">
                            <span className="block text-xs font-medium text-qa-ink2">Test Case / Ticket Ref</span>
                            <input
                              value={draft.testCaseCode}
                              onChange={(e) => setDraft({ ...draft, testCaseCode: e.target.value })}
                              placeholder="e.g. TC-001"
                              className={`${QA_INPUT} w-full`}
                            />
                          </label>
                          <div className="sm:col-span-2">
                            <QaSelectField
                              id={`edit-bug-sev-${b.id}`}
                              label="Severity"
                              value={draft.severity}
                              options={BUG_SEVERITIES}
                              onChange={(next) => setDraft({ ...draft, severity: next })}
                              renderMark={(s) => (
                                <span
                                  className="h-2 w-2 shrink-0 rounded-full"
                                  style={{ backgroundColor: SEVERITY_DOT[s] }}
                                  aria-hidden
                                />
                              )}
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <QaSelectField
                              id={`edit-bug-status-${b.id}`}
                              label="Status"
                              value={draft.status}
                              options={BUG_STATUSES}
                              onChange={(next) => setDraft({ ...draft, status: next })}
                              renderMark={(st) => (
                                <span
                                  className="h-2 w-2 shrink-0 rounded-full"
                                  style={{ backgroundColor: QA_STATUS_PILL(st).dot }}
                                  aria-hidden
                                />
                              )}
                            />
                          </div>
                        </div>

                        <label className="block space-y-1.5">
                          <span className="block text-xs font-medium text-qa-ink2">Steps to Reproduce</span>
                          <textarea
                            rows={2}
                            value={draft.stepsToReproduce}
                            onChange={(e) => setDraft({ ...draft, stepsToReproduce: e.target.value })}
                            placeholder="1. Open Login Page  2. Enter valid credentials with Caps Lock ON  3. Click Login"
                            className={`${QA_INPUT} w-full py-2`}
                          />
                        </label>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <label className="space-y-1.5">
                            <span className="block text-xs font-medium text-qa-ink2">Actual Result</span>
                            <input
                              value={draft.actualResult}
                              onChange={(e) => setDraft({ ...draft, actualResult: e.target.value })}
                              className={`${QA_INPUT} w-full`}
                            />
                          </label>
                          <label className="space-y-1.5">
                            <span className="block text-xs font-medium text-qa-ink2">Expected Result</span>
                            <input
                              value={draft.expectedResult}
                              onChange={(e) => setDraft({ ...draft, expectedResult: e.target.value })}
                              className={`${QA_INPUT} w-full`}
                            />
                          </label>
                        </div>

                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(null);
                              setDraft(null);
                            }}
                            className={QA_BTN_SECONDARY}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void saveEdit(b.id)}
                            className={QA_BTN_PRIMARY}
                          >
                            {saving ? 'Saving...' : 'Save changes'}
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
