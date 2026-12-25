'use client';

import { Fragment, useState } from 'react';
import { ArrowUpRight, Bug, Check, ChevronDown, Copy, MoreHorizontal, Pencil, Trash2, X } from 'lucide-react';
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
  TEST_RESULT_DOT,
} from '@/components/qa/styles';
import {
  MANUAL_QA_STATUSES,
  TEST_CASE_PRIORITIES,
  type QaBug,
  type QaTestCase,
  type TestCasePatch,
  type TestCasePriority,
  type TestCaseStatus,
} from '@/lib/qa-tracker/types';
import { findLinkedBugs, splitTestSteps } from '@/lib/qa-tracker/v2Helpers';
import { extractClipboardImages } from '@/lib/qa-tracker/screenshots';
import { TestCaseScreenshotEditor, TestCaseScreenshotStrip } from './TestCaseScreenshots';

const PRIORITY_STYLE: Record<TestCasePriority, string> = {
  High: 'bg-qa-red-b text-qa-red-t',
  Medium: 'bg-qa-s3 text-qa-amber-t',
  Low: 'bg-qa-s3b text-qa-ink3',
};

const PRIORITY_DOT: Record<TestCasePriority, string> = {
  High: '#ef4444',
  Medium: '#eab308',
  Low: '#71717a',
};

const STATUS_LABEL: Record<string, string> = {
  Pass: 'Passed',
  'Out of Scope': 'Out of scope',
};

interface Props {
  testCases: QaTestCase[];
  bugs: QaBug[];
  modules: string[];
  categoryApi: CategoryApi;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: () => void;
  onUpdate: (testCaseId: string, patch: TestCasePatch) => Promise<boolean>;
  onAddScreenshot: (testCaseId: string, file: File) => Promise<boolean>;
  onRemoveScreenshot: (testCaseId: string, storageId: string) => Promise<boolean>;
  onDuplicate: (tc: QaTestCase) => Promise<void>;
  onDelete: (testCaseId: string) => Promise<boolean>;
  onLogDefectFromCase: (tc: QaTestCase) => void;
  onJumpToBug?: (query: string) => void;
}

interface RowDraft {
  module: string;
  scenario: string;
  preconditions: string;
  steps: string;
  testData: string;
  expectedResult: string;
  actualResult: string;
  priority: TestCasePriority;
  bugTicket: string;
  notes: string;
}

export function TestCasesTable({
  testCases,
  bugs,
  modules,
  categoryApi,
  selectedIds,
  onToggleSelect,
  onToggleSelectAll,
  onUpdate,
  onAddScreenshot,
  onRemoveScreenshot,
  onDuplicate,
  onDelete,
  onLogDefectFromCase,
  onJumpToBug,
}: Props) {
  const confirm = useQaConfirm();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<RowDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const allSelected = testCases.length > 0 && testCases.every((tc) => selectedIds.has(tc.id));

  function startEdit(tc: QaTestCase) {
    setEditingId(tc.id);
    setDraft({
      module: tc.module || 'General',
      scenario: tc.scenario,
      preconditions: tc.preconditions ?? '',
      steps: tc.steps ?? '',
      testData: tc.testData ?? '',
      expectedResult: tc.expectedResult,
      actualResult: tc.actualResult ?? '',
      priority: tc.priority ?? 'Medium',
      bugTicket: tc.bugTicket ?? '',
      notes: tc.notes ?? '',
    });
  }

  async function saveEdit(tcId: string) {
    if (!draft) return;
    setSaving(true);
    try {
      const ok = await onUpdate(tcId, {
        module: draft.module.trim() || 'General',
        scenario: draft.scenario.trim(),
        preconditions: draft.preconditions.trim(),
        steps: draft.steps.trim(),
        testData: draft.testData.trim(),
        expectedResult: draft.expectedResult.trim(),
        actualResult: draft.actualResult.trim(),
        priority: draft.priority,
        bugTicket: draft.bugTicket.trim(),
        notes: draft.notes.trim(),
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
      <table className="w-full min-w-[980px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-hair bg-qa-s2 font-mono text-xs text-qa-ink3">
            <th className="w-10 px-3 py-2.5">
              <input
                type="checkbox"
                aria-label="Select all visible test cases"
                checked={allSelected}
                onChange={onToggleSelectAll}
                className="h-4 w-4 cursor-pointer rounded border-hair accent-qa-accent"
              />
            </th>
            <th className="px-3.5 py-2.5 font-medium">ID</th>
            <th className="px-3.5 py-2.5 font-medium">Scenario &amp; Module</th>
            <th className="px-3.5 py-2.5 font-medium">Preconditions</th>
            <th className="px-3.5 py-2.5 font-medium">Test Steps</th>
            <th className="px-3.5 py-2.5 font-medium">Test Data</th>
            <th className="px-3.5 py-2.5 font-medium">Expected Result</th>
            <th className="px-3.5 py-2.5 font-medium">Priority</th>
            <th className="px-3.5 py-2.5 font-medium">Status</th>
            <th className="w-12 px-2 py-2.5 text-right font-medium">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-hair">
          {testCases.map((tc) => {
            const rawSteps = tc.steps?.trim() ? splitTestSteps(tc.steps) : splitTestSteps(tc.scenario);
            const hasSeparateSteps = Boolean(tc.steps?.trim()) || rawSteps.length > 1;
            const displayScenario = tc.steps?.trim() ? tc.scenario : (rawSteps[0] ?? tc.scenario);
            const priority: TestCasePriority = tc.priority ?? 'Medium';
            const tone = QA_STATUS_PILL(tc.status);
            const isEditing = editingId === tc.id && draft !== null;
            const checked = selectedIds.has(tc.id);
            const linkedBugs = findLinkedBugs(tc, bugs);
            const jumpQuery = tc.bugTicket?.trim() || linkedBugs[0]?.testCaseCode || tc.code;

            return (
              <Fragment key={tc.id}>
                <tr className={`align-top transition-colors hover-fine:bg-qa-rowh ${checked ? 'bg-qa-s2/60' : ''}`}>
                  <td className="px-3 py-3">
                    <input
                      type="checkbox"
                      aria-label={`Select test case ${tc.code}`}
                      checked={checked}
                      onChange={() => onToggleSelect(tc.id)}
                      className="mt-0.5 h-4 w-4 cursor-pointer rounded border-hair accent-qa-accent"
                    />
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3 font-mono text-xs font-semibold text-qa-ink tabular-nums">
                    {tc.code}
                  </td>

                  <td className="max-w-[200px] px-3.5 py-3">
                    <p className="font-medium leading-snug text-qa-ink">{displayScenario}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs text-qa-ink4">{tc.module || 'General'}</span>
                      {(tc.bugTicket || linkedBugs.length > 0) && onJumpToBug && (
                        <button
                          type="button"
                          onClick={() => onJumpToBug(jumpQuery)}
                          className="inline-flex items-center gap-1 rounded bg-qa-red-b px-1.5 py-0.5 font-mono text-xs font-semibold text-qa-red-t hover-fine:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-qa-link"
                          title="View linked defect in Bug log"
                        >
                          <Bug className="h-3 w-3" aria-hidden />
                          <span>{tc.bugTicket || `${linkedBugs.length} bug${linkedBugs.length === 1 ? '' : 's'}`}</span>
                          <ArrowUpRight className="h-3 w-3" aria-hidden />
                        </button>
                      )}
                    </div>
                    <div className="mt-1.5">
                      <QaCategoryPicker api={categoryApi} itemId={tc.id} itemLabel={tc.code} value={tc.categoryIds} />
                    </div>
                  </td>

                  <td className="max-w-[150px] px-3.5 py-3 text-xs leading-relaxed text-qa-ink3">
                    {tc.preconditions?.trim() || <span className="text-qa-ink4">None</span>}
                  </td>

                  <td className="max-w-[220px] px-3.5 py-3 text-xs leading-relaxed text-qa-ink2">
                    {hasSeparateSteps ? (
                      <ol className="list-decimal space-y-0.5 pl-4">
                        {rawSteps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                    ) : (
                      <span className="text-qa-ink4">—</span>
                    )}
                  </td>

                  <td className="max-w-[160px] break-all px-3.5 py-3 font-mono text-xs leading-relaxed text-qa-ink3">
                    {tc.testData?.trim() ? (
                      <span className="whitespace-pre-line">{tc.testData}</span>
                    ) : (
                      <span className="text-qa-ink4">N/A</span>
                    )}
                  </td>

                  <td className="max-w-[220px] px-3.5 py-3 text-xs leading-relaxed text-qa-ink2">
                    <p>{tc.expectedResult}</p>
                    {tc.actualResult?.trim() && (
                      <p className="mt-1.5 rounded bg-qa-s2 px-2 py-1 text-qa-ink3">
                        <span className="font-semibold text-qa-ink2">Actual:</span> {tc.actualResult}
                      </p>
                    )}
                    <TestCaseScreenshotStrip
                      code={tc.code}
                      screenshots={tc.screenshots ?? []}
                      onRemove={(storageId) => onRemoveScreenshot(tc.id, storageId)}
                    />
                  </td>

                  <td className="whitespace-nowrap px-3.5 py-3">
                    <span className={`inline-flex rounded px-2 py-0.5 text-xs font-medium ${PRIORITY_STYLE[priority]}`}>
                      {priority}
                    </span>
                  </td>

                  <td className="whitespace-nowrap px-3.5 py-3">
                    <div className="flex items-center gap-1.5">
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
                          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-transform duration-150 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link ${tone.pill}`}
                        >
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: TEST_RESULT_DOT[tc.status] ?? tone.dot }}
                            aria-hidden
                          />
                          <span>{STATUS_LABEL[tc.status] ?? tc.status}</span>
                          <ChevronDown className="h-3.5 w-3.5 opacity-75" aria-hidden />
                        </button>
                      )}
                    >
                      {(close) => (
                        <div className="space-y-0.5">
                          {MANUAL_QA_STATUSES.map((st: TestCaseStatus) => {
                            const active = tc.status === st;
                            return (
                              <button
                                key={st}
                                type="button"
                                role="menuitemradio"
                                aria-checked={active}
                                onClick={() => {
                                  close();
                                  void onUpdate(tc.id, { status: st });
                                }}
                                className={`flex min-h-[40px] w-full items-center justify-between gap-2 rounded-md px-3 text-left text-xs transition-colors ${
                                  active
                                    ? 'bg-qa-s3 font-medium text-qa-ink'
                                    : 'text-qa-ink2 hover-fine:bg-qa-hov hover-fine:text-qa-ink'
                                }`}
                              >
                                <span className="inline-flex items-center gap-2">
                                  <span
                                    className="h-2 w-2 rounded-full"
                                    style={{ backgroundColor: TEST_RESULT_DOT[st] }}
                                    aria-hidden
                                  />
                                  <span>{STATUS_LABEL[st] ?? st}</span>
                                </span>
                                {active && <Check className="h-3.5 w-3.5 text-qa-ink" aria-hidden />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </QaMenu>
                      <button
                        type="button"
                        onClick={() => void onUpdate(tc.id, { status: 'Pass' })}
                        aria-label={`Quick pass ${tc.code}`}
                        title="Quick Pass"
                        className={`inline-flex h-9 w-9 items-center justify-center rounded-md border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-qa-link ${
                          tc.status === 'Pass'
                            ? 'border-qa-green-t/40 bg-qa-green-b text-qa-green-t'
                            : 'border-hair bg-qa-s1 text-qa-ink3 hover-fine:bg-qa-green-b hover-fine:text-qa-green-t'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onUpdate(tc.id, { status: 'Major' })}
                        aria-label={`Quick fail ${tc.code}`}
                        title="Quick Flag (Major)"
                        className={`inline-flex h-9 w-9 items-center justify-center rounded-md border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-qa-link ${
                          tc.status === 'Major' || tc.status === 'Critical' || tc.status === 'Blocker' || tc.status === 'Fail'
                            ? 'border-qa-red-t/40 bg-qa-red-b text-qa-red-t'
                            : 'border-hair bg-qa-s1 text-qa-ink3 hover-fine:bg-qa-red-b hover-fine:text-qa-red-t'
                        }`}
                      >
                        <X className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-2 py-3 text-right">
                    <QaMenu
                      align="right"
                      widthClass="w-48"
                      trigger={({ open, toggle, ref }) => (
                        <button
                          ref={ref}
                          type="button"
                          onClick={toggle}
                          aria-expanded={open}
                          aria-haspopup="menu"
                          aria-label={`Actions for ${tc.code}`}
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
                              startEdit(tc);
                            }}
                            className="flex min-h-[40px] w-full items-center gap-2 rounded-md px-3 text-left text-xs text-qa-ink hover-fine:bg-qa-hov"
                          >
                            <Pencil className="h-3.5 w-3.5 text-qa-ink3" aria-hidden />
                            <span>Edit / Screenshots</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              close();
                              void onDuplicate(tc);
                            }}
                            className="flex min-h-[40px] w-full items-center gap-2 rounded-md px-3 text-left text-xs text-qa-ink hover-fine:bg-qa-hov"
                          >
                            <Copy className="h-3.5 w-3.5 text-qa-ink3" aria-hidden />
                            <span>Duplicate</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              close();
                              onLogDefectFromCase(tc);
                            }}
                            className="flex min-h-[40px] w-full items-center gap-2 rounded-md px-3 text-left text-xs text-qa-ink hover-fine:bg-qa-hov"
                          >
                            <Bug className="h-3.5 w-3.5 text-qa-ink3" aria-hidden />
                            <span>Log defect</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              close();
                              void confirm({
                                title: `Move test case ${tc.code} to Trash?`,
                                description: 'You can restore it anytime from the Trash tab.',
                                confirmLabel: 'Move to Trash',
                                tone: 'danger',
                              }).then((ok) => {
                                if (ok) void onDelete(tc.id);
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
                  <tr
                    className="bg-qa-s2"
                    onPaste={(e) => {
                      const images = extractClipboardImages(e.clipboardData);
                      if (images.length > 0) {
                        e.preventDefault();
                        for (const img of images) {
                          void onAddScreenshot(tc.id, img);
                        }
                      }
                    }}
                  >
                    <td colSpan={10} className="p-4">
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                          <div className="sm:col-span-3">
                            <QaSelectField
                              id={`edit-tc-module-${tc.id}`}
                              label="Module"
                              value={draft.module}
                              options={Array.from(new Set([draft.module, ...modules].filter(Boolean)))}
                              onChange={(next) => setDraft({ ...draft, module: next })}
                            />
                          </div>
                          <label className="space-y-1.5 sm:col-span-4">
                            <span className="block text-xs font-medium text-qa-ink2">Test Scenario</span>
                            <input
                              value={draft.scenario}
                              onChange={(e) => setDraft({ ...draft, scenario: e.target.value })}
                              className={`${QA_INPUT} w-full`}
                            />
                          </label>
                          <label className="space-y-1.5 sm:col-span-3">
                            <span className="block text-xs font-medium text-qa-ink2">Preconditions</span>
                            <input
                              value={draft.preconditions}
                              onChange={(e) => setDraft({ ...draft, preconditions: e.target.value })}
                              placeholder="None"
                              className={`${QA_INPUT} w-full`}
                            />
                          </label>
                          <div className="sm:col-span-2">
                            <QaSelectField
                              id={`edit-tc-priority-${tc.id}`}
                              label="Priority"
                              value={draft.priority}
                              options={TEST_CASE_PRIORITIES}
                              onChange={(next) => setDraft({ ...draft, priority: next })}
                              renderMark={(p) => (
                                <span
                                  className="h-2 w-2 shrink-0 rounded-full"
                                  style={{ backgroundColor: PRIORITY_DOT[p] }}
                                  aria-hidden
                                />
                              )}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                          <label className="space-y-1 sm:col-span-6">
                            <span className="block text-xs font-medium text-qa-ink3">Test Steps</span>
                            <textarea
                              rows={2}
                              value={draft.steps}
                              onChange={(e) => setDraft({ ...draft, steps: e.target.value })}
                              placeholder="1. Open login  2. Enter valid credentials  3. Click Login"
                              className={`${QA_INPUT} w-full py-2`}
                            />
                          </label>
                          <label className="space-y-1 sm:col-span-6">
                            <span className="block text-xs font-medium text-qa-ink3">Test Data</span>
                            <textarea
                              rows={2}
                              value={draft.testData}
                              onChange={(e) => setDraft({ ...draft, testData: e.target.value })}
                              placeholder="Username: user1 / Password: Pass@123"
                              className={`${QA_INPUT} w-full py-2`}
                            />
                          </label>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                          <label className="space-y-1 sm:col-span-6">
                            <span className="block text-xs font-medium text-qa-ink3">Expected Result</span>
                            <input
                              value={draft.expectedResult}
                              onChange={(e) => setDraft({ ...draft, expectedResult: e.target.value })}
                              className={`${QA_INPUT} w-full`}
                            />
                          </label>
                          <label className="space-y-1 sm:col-span-6">
                            <span className="block text-xs font-medium text-qa-ink3">Actual Result</span>
                            <input
                              value={draft.actualResult}
                              onChange={(e) => setDraft({ ...draft, actualResult: e.target.value })}
                              placeholder="What happened during execution"
                              className={`${QA_INPUT} w-full`}
                            />
                          </label>
                        </div>

                        <TestCaseScreenshotEditor
                          code={tc.code}
                          screenshots={tc.screenshots ?? []}
                          onAdd={(file) => onAddScreenshot(tc.id, file)}
                          onRemove={(storageId) => onRemoveScreenshot(tc.id, storageId)}
                        />

                        <div className="flex flex-wrap items-center justify-end gap-2">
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
                            onClick={() => void saveEdit(tc.id)}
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
