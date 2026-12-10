'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Bug, Check, ChevronDown, HelpCircle, Layers, MoreHorizontal, Plus, Search } from 'lucide-react';
import { QaMenu } from '@/components/qa/QaMenu';
import { QaCategoryBar, QaCategoryPicker, useCategoryFilter, type CategoryApi } from '@/components/qa/QaCategories';
import { QaScrollBox } from '@/components/qa/QaScrollBox';
import {
  QA_BTN_ICON,
  QA_BTN_PRIMARY,
  QA_BTN_PRIMARY_SM,
  QA_BTN_SECONDARY,
  QA_BTN_SECONDARY_SM,
  QA_INPUT,
  QA_INPUT_SM,
  QA_PANEL,
  QA_SEGMENT,
  QA_SEGMENT_COUNT,
  QA_SEGMENT_WRAP,
  QA_STATUS_PILL,
  QA_TILE,
  TEST_RESULT_DOT,
} from '@/components/qa/styles';
import { formatDisplayDate } from '@/lib/qa-tracker/calendar';
import {
  MANUAL_QA_STATUSES,
  TEST_CASE_TYPES,
  type QaBug,
  type QaTestCase,
  type TestCaseStatus,
  type TestCaseType,
} from '@/lib/qa-tracker/types';
import { computeModuleHealth, filterByCategories, findLinkedBugs, splitTestSteps } from '@/lib/qa-tracker/v2Helpers';

const GUIDE: { key: TestCaseStatus; label: string; desc: string }[] = [
  { key: 'Pass', label: 'Passed', desc: 'Expected result verified cleanly.' },
  { key: 'Minor', label: 'Minor', desc: 'UI design or grammar issue.' },
  { key: 'Major', label: 'Major', desc: 'Core functionality issue.' },
  { key: 'Critical', label: 'Critical', desc: 'Blocks testing on this path, testable elsewhere.' },
  { key: 'Blocker', label: 'Blocker', desc: 'Blocks testing completely.' },
  { key: 'Out of Scope', label: 'Out of scope', desc: 'Not testable for this user or role.' },
  { key: 'Deferred', label: 'Deferred', desc: 'No longer testable due to a newer design.' },
  { key: 'Pending', label: 'Pending', desc: 'Not yet executed.' },
];

const TYPE_LABEL: Record<TestCaseType, string> = {
  UI: 'UI',
  FUNC: 'Functional',
  Negative: 'Negative',
  'Out of the Box': 'Exploratory',
};

interface Props {
  testCases: QaTestCase[];
  categoryApi: CategoryApi;
  bugs: QaBug[];
  filter: 'All' | TestCaseStatus;
  onFilterChange: (f: 'All' | TestCaseStatus) => void;
  externalSearch?: string;
  onClearExternalSearch?: () => void;
  onJumpToBug?: (query: string) => void;
  onAdd: (input: {
    module: string;
    testType: TestCaseType;
    roleScope: string;
    scenario: string;
    expectedResult: string;
    testedBy: string;
  }) => Promise<void>;
  onUpdate: (
    testCaseId: string,
    patch: {
      testType?: TestCaseType;
      roleScope?: string;
      actualResult?: string;
      bugTicket?: string;
      testedBy?: string;
      dateTested?: string;
      notes?: string;
      status?: TestCaseStatus;
    },
  ) => Promise<void>;
  onLogDefectFromCase: (tc: QaTestCase) => void;
  onExportMatrix: () => Promise<void>;
  onDelete: (testCaseId: string) => Promise<void>;
}

export function TestCasesSection({
  testCases,
  categoryApi,
  bugs,
  filter,
  onFilterChange,
  externalSearch,
  onClearExternalSearch,
  onJumpToBug,
  onAdd,
  onUpdate,
  onLogDefectFromCase,
  onExportMatrix,
  onDelete,
}: Props) {
  const [search, setSearch] = useState('');
  const cat = useCategoryFilter(categoryApi);
  const scoped = useMemo(() => filterByCategories(testCases, cat.selected), [testCases, cat.selected]);
  const [activeModule, setActiveModule] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [tcModule, setTcModule] = useState('');
  const [tcType, setTcType] = useState<TestCaseType>('FUNC');
  const [tcRole, setTcRole] = useState('');
  const [tcScenario, setTcScenario] = useState('');
  const [tcExpected, setTcExpected] = useState('');
  const [tcTester, setTcTester] = useState('Marvin');

  const [draft, setDraft] = useState<{
    actualResult: string;
    bugTicket: string;
    testedBy: string;
    dateTested: string;
    notes: string;
  } | null>(null);

  useEffect(() => {
    if (externalSearch) {
      setSearch(externalSearch);
      setActiveModule(null);
      onClearExternalSearch?.();
    }
  }, [externalSearch, onClearExternalSearch]);

  const moduleHealth = useMemo(() => computeModuleHealth(scoped, bugs), [scoped, bugs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scoped.filter((tc) => {
      if (filter !== 'All' && tc.status !== filter) return false;
      if (activeModule && (tc.module.trim() || 'General').toLowerCase() !== activeModule.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        tc.code.toLowerCase().includes(q) ||
        tc.module.toLowerCase().includes(q) ||
        tc.scenario.toLowerCase().includes(q) ||
        tc.expectedResult.toLowerCase().includes(q) ||
        (tc.actualResult ?? '').toLowerCase().includes(q) ||
        (tc.bugTicket ?? '').toLowerCase().includes(q)
      );
    });
  }, [scoped, filter, activeModule, search]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!tcModule.trim() || !tcScenario.trim() || !tcExpected.trim()) return;
    await onAdd({
      module: tcModule.trim(),
      testType: tcType,
      roleScope: tcRole.trim(),
      scenario: tcScenario.trim(),
      expectedResult: tcExpected.trim(),
      testedBy: tcTester.trim(),
    });
    setTcScenario('');
    setTcExpected('');
    setShowAdd(false);
  }

  // Status filter: inside the list box header when the list is shown, otherwise in the toolbar.
  const statusFilter = (
    <>
      <div className={QA_SEGMENT_WRAP} role="group" aria-label="Filter by result">
        <button
          type="button"
          aria-pressed={filter === 'All'}
          onClick={() => onFilterChange('All')}
          className={QA_SEGMENT(filter === 'All')}
        >
          <span>All</span>
          <span className={QA_SEGMENT_COUNT(filter === 'All')}>{scoped.length}</span>
        </button>
        {MANUAL_QA_STATUSES.map((st) => {
          const count = scoped.filter((t) => t.status === st).length;
          const info = GUIDE.find((g) => g.key === st);
          return (
            <button
              key={st}
              type="button"
              title={info?.desc}
              aria-pressed={filter === st}
              onClick={() => onFilterChange(st)}
              className={QA_SEGMENT(filter === st)}
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: TEST_RESULT_DOT[st] }} aria-hidden />
              <span>{info?.label ?? st}</span>
              <span className={QA_SEGMENT_COUNT(filter === st)}>{count}</span>
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={() => setShowGuide((v) => !v)}
        aria-expanded={showGuide}
        aria-label="What do these results mean?"
        title="What do these results mean?"
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-qa-ink3 hover-fine:bg-qa-hov hover-fine:text-qa-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link"
      >
        <HelpCircle className="h-4 w-4" aria-hidden />
      </button>
    </>
  );

  return (
    <div className="qa-stagger space-y-6">
      {/* Toolbar: status segments double as the legend; ? explains them */}
      <QaCategoryBar
        api={categoryApi}
        items={testCases}
        selected={cat.selected}
        onSelectedChange={cat.setSelected}
        filters={undefined}
        actions={
          <>
            <div className="relative w-44 sm:w-52">
              <label htmlFor="qa-cases-search" className="sr-only">
                Search test cases
              </label>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-qa-ink4"
                aria-hidden
              />
              <input
                id="qa-cases-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search"
                className={`${QA_INPUT_SM} pl-10`}
              />
            </div>
            <button type="button" onClick={() => void onExportMatrix()} className={QA_BTN_SECONDARY_SM}>
              Export .xlsx
            </button>
            <button type="button" onClick={() => setShowAdd((v) => !v)} className={QA_BTN_PRIMARY_SM}>
              <Plus className="h-4 w-4" aria-hidden />
              Add test case
            </button>
          </>
        }
      />

      {/* Inline expandable guide */}
      {showGuide && (
        <div className={`${QA_PANEL} space-y-4 p-6`}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {GUIDE.map((g) => (
              <div key={g.key} className="flex items-start gap-2.5 text-sm text-qa-ink3">
                <span
                  className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: TEST_RESULT_DOT[g.key] }}
                  aria-hidden
                />
                <span>
                  <strong className="font-semibold text-qa-ink">{g.label}:</strong> {g.desc}
                </span>
              </div>
            ))}
          </div>
          <p className="text-sm text-qa-ink3">
            Test types: <strong className="text-qa-ink">UI</strong> (visual layout),{' '}
            <strong className="text-qa-ink">Functional</strong> (core requirement),{' '}
            <strong className="text-qa-ink">Negative</strong> (invalid input handling), and{' '}
            <strong className="text-qa-ink">Exploratory</strong> (out-of-the-box checks outside the spec).
          </p>
        </div>
      )}

      {/* Collapsible add form */}
      {showAdd && (
        <form onSubmit={handleSubmit} className={`${QA_PANEL} space-y-3 p-6`}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <input
              value={tcModule}
              onChange={(e) => setTcModule(e.target.value)}
              placeholder="Test function (e.g. Login page)"
              className={`${QA_INPUT} sm:col-span-4`}
              required
            />
            <select
              aria-label="Test type"
              value={tcType}
              onChange={(e) => setTcType(e.target.value as TestCaseType)}
              className={`${QA_INPUT} sm:col-span-3`}
            >
              {TEST_CASE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {TYPE_LABEL[t]}
                </option>
              ))}
            </select>
            <input
              value={tcRole}
              onChange={(e) => setTcRole(e.target.value)}
              placeholder="Role (optional)"
              className={`${QA_INPUT} sm:col-span-2`}
            />
            <input
              value={tcTester}
              onChange={(e) => setTcTester(e.target.value)}
              placeholder="Tester"
              className={`${QA_INPUT} sm:col-span-3`}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <input
              value={tcScenario}
              onChange={(e) => setTcScenario(e.target.value)}
              placeholder="Steps (e.g. 1. Open login 2. Enter valid credentials)"
              className={`${QA_INPUT} sm:col-span-5`}
              required
            />
            <input
              value={tcExpected}
              onChange={(e) => setTcExpected(e.target.value)}
              placeholder="Expected result"
              className={`${QA_INPUT} sm:col-span-5`}
              required
            />
            <div className="flex gap-2 sm:col-span-2">
              <button type="submit" className={`${QA_BTN_PRIMARY} flex-1`}>
                Save
              </button>
              <button type="button" onClick={() => setShowAdd(false)} className={QA_BTN_SECONDARY}>
                Cancel
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Module health strip (Plane-inspired scope grouping) */}
      {moduleHealth.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-medium text-qa-ink2">
              <Layers className="h-4 w-4 text-qa-ink3" aria-hidden />
              <span>Modules</span>
              <span className="text-qa-ink4 tabular-nums">({moduleHealth.length})</span>
            </div>
            {activeModule && (
              <button
                type="button"
                onClick={() => setActiveModule(null)}
                className="text-xs font-medium text-qa-link hover-fine:underline"
              >
                Clear module filter
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {moduleHealth.map((mh) => {
              const selected = activeModule?.toLowerCase() === mh.module.toLowerCase();
              return (
                <button
                  key={mh.module}
                  type="button"
                  onClick={() => setActiveModule(selected ? null : mh.module)}
                  aria-pressed={selected}
                  className={`flex flex-col gap-2 rounded-[16px] p-4 text-left transition-all duration-150 ease-[cubic-bezier(.23,1,.32,1)] active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link ${
                    selected ? 'bg-qa-ink text-qa-bg' : 'bg-qa-s1 text-qa-ink hover-fine:bg-qa-s2'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{mh.module}</span>
                    {mh.openBugs > 0 && (
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                          selected ? 'bg-qa-bg/15 text-qa-bg' : 'bg-qa-red-b text-qa-red-t'
                        }`}
                      >
                        <Bug className="h-3 w-3" aria-hidden />
                        {mh.openBugs}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-xs tabular-nums opacity-80">
                    <span>
                      {mh.passed}/{mh.total} passed
                    </span>
                    <span>{mh.passRate}%</span>
                  </div>
                  <div
                    className={`h-1.5 w-full overflow-hidden rounded-full ${selected ? 'bg-qa-bg/20' : 'bg-qa-track'}`}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${mh.passRate}%`,
                        backgroundColor: selected ? 'currentColor' : '#10b981',
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Test case cards */}
      <QaScrollBox
        count={filtered.length}
        noun={['test case', 'test cases']}
        label="Test case list"
        leading={<div className="flex min-w-0 max-w-full items-center gap-1">{statusFilter}</div>}
      >
        {filtered.length === 0 && (
          <p className="px-4 py-12 text-center text-sm text-qa-ink3">No test cases match this filter.</p>
        )}
        {filtered.map((tc) => {
          const steps = splitTestSteps(tc.scenario);
          const title = steps[0] ?? tc.scenario;
          const tone = QA_STATUS_PILL(tc.status);
          const isEditing = editingId === tc.id && draft !== null;
          const linkedBugs = findLinkedBugs(tc, bugs);
          const jumpQuery = tc.bugTicket?.trim() || linkedBugs[0]?.testCaseCode || tc.code;

          return (
            <article key={tc.id} className={`${QA_PANEL} flex flex-wrap justify-between gap-6 p-6`}>
              {/* Left content */}
              <div className="min-w-0 flex-1 space-y-4" style={{ flexBasis: '540px' }}>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm text-qa-ink3">
                    <span className="font-mono text-xs text-qa-ink2">{tc.code}</span>
                    <span>
                      · {tc.module} · {TYPE_LABEL[tc.testType ?? 'FUNC']}
                      {tc.roleScope ? ` · ${tc.roleScope}` : ''}
                    </span>
                    {(tc.bugTicket || linkedBugs.length > 0) && onJumpToBug && (
                      <button
                        type="button"
                        onClick={() => onJumpToBug(jumpQuery)}
                        className="inline-flex items-center gap-1 rounded-full bg-qa-red-b px-2.5 py-0.5 text-xs font-semibold text-qa-red-t transition-transform duration-150 active:scale-[0.97] hover-fine:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link"
                        title="View linked defect in Bug log"
                      >
                        <Bug className="h-3 w-3" aria-hidden />
                        <span>
                          {tc.bugTicket
                            ? tc.bugTicket
                            : `${linkedBugs.length} linked ${linkedBugs.length === 1 ? 'bug' : 'bugs'}`}
                        </span>
                        <ArrowUpRight className="h-3 w-3" aria-hidden />
                      </button>
                    )}
                  </div>
                  <h3 className="text-xl font-semibold tracking-tight text-qa-ink">{title}</h3>
                  <div className="pt-1">
                    <QaCategoryPicker api={categoryApi} itemId={tc.id} itemLabel={tc.code} value={tc.categoryIds} />
                  </div>
                </div>

                {steps.length > 1 && (
                  <ol className="list-decimal space-y-1 pl-5 text-sm leading-relaxed text-qa-ink2">
                    {steps.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ol>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className={`${QA_TILE} p-4`}>
                    <p className="text-xs font-semibold text-qa-ink3">Expected</p>
                    <p className="mt-1 text-sm text-qa-ink">{tc.expectedResult}</p>
                  </div>
                  <div className={`${QA_TILE} p-4`}>
                    <p className="text-xs font-semibold text-qa-ink3">Actual</p>
                    <p className="mt-1 text-sm text-qa-ink2">{tc.actualResult || 'Not recorded yet'}</p>
                  </div>
                </div>

                {isEditing && (
                  <div className={`${QA_TILE} space-y-3 p-4`}>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input
                        value={draft.actualResult}
                        onChange={(e) => setDraft({ ...draft, actualResult: e.target.value })}
                        placeholder="Actual result"
                        className={QA_INPUT}
                      />
                      <input
                        value={draft.bugTicket}
                        onChange={(e) => setDraft({ ...draft, bugTicket: e.target.value })}
                        placeholder="Bug ticket (e.g. BUG-123)"
                        className={QA_INPUT}
                      />
                      <input
                        value={draft.testedBy}
                        onChange={(e) => setDraft({ ...draft, testedBy: e.target.value })}
                        placeholder="Tested by"
                        className={QA_INPUT}
                      />
                      <input
                        type="date"
                        value={draft.dateTested}
                        onChange={(e) => setDraft({ ...draft, dateTested: e.target.value })}
                        className={QA_INPUT}
                      />
                    </div>
                    <input
                      value={draft.notes}
                      onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                      placeholder="Remarks"
                      className={QA_INPUT}
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await onUpdate(tc.id, draft);
                          setEditingId(null);
                          setDraft(null);
                        }}
                        className={QA_BTN_PRIMARY}
                      >
                        Save details
                      </button>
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
                    </div>
                  </div>
                )}
              </div>

              {/* Right controls */}
              <div className="flex w-full shrink-0 flex-col justify-between gap-3 sm:w-56">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <QaMenu
                      widthClass="w-48"
                      trigger={({ open, toggle, ref }) => (
                        <button
                          ref={ref}
                          type="button"
                          aria-haspopup="menu"
                          aria-expanded={open}
                          onClick={toggle}
                          className={`${tone.pill} w-full justify-between`}
                        >
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: TEST_RESULT_DOT[tc.status] ?? tone.dot }}
                              aria-hidden
                            />
                            <span>{tc.status === 'Pass' ? 'Passed' : tc.status}</span>
                          </span>
                          <ChevronDown className="h-3.5 w-3.5 opacity-70" aria-hidden />
                        </button>
                      )}
                    >
                      {(close) => (
                        <div className="space-y-0.5">
                          {MANUAL_QA_STATUSES.map((st) => (
                            <button
                              key={st}
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                void onUpdate(tc.id, { status: st });
                                close();
                              }}
                              className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-medium text-qa-ink hover-fine:bg-qa-hov"
                            >
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: TEST_RESULT_DOT[st] }}
                                aria-hidden
                              />
                              <span>{st === 'Pass' ? 'Passed' : st}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </QaMenu>

                    <QaMenu
                      widthClass="w-44"
                      trigger={({ open, toggle, ref }) => (
                        <button
                          ref={ref}
                          type="button"
                          aria-label={`More actions for ${tc.code}`}
                          aria-haspopup="menu"
                          aria-expanded={open}
                          onClick={toggle}
                          className={QA_BTN_ICON}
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
                              setEditingId(tc.id);
                              setDraft({
                                actualResult: tc.actualResult ?? '',
                                bugTicket: tc.bugTicket ?? '',
                                testedBy: tc.testedBy || 'Marvin',
                                dateTested: tc.dateTested || new Date().toISOString().slice(0, 10),
                                notes: tc.notes ?? '',
                              });
                              close();
                            }}
                            className="flex min-h-[40px] w-full items-center rounded-xl px-3 text-left text-sm font-medium text-qa-ink hover-fine:bg-qa-hov"
                          >
                            Edit details
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              close();
                              if (window.confirm(`Delete test case ${tc.code}?`)) {
                                void onDelete(tc.id);
                              }
                            }}
                            className="flex min-h-[40px] w-full items-center rounded-xl px-3 text-left text-sm font-medium text-qa-red-t hover-fine:bg-qa-red-b"
                          >
                            Delete test case
                          </button>
                        </div>
                      )}
                    </QaMenu>
                  </div>

                  {tc.status === 'Pending' && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => void onUpdate(tc.id, { status: 'Pass' })}
                        className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-full bg-qa-green-b px-3 text-xs font-medium text-qa-green-t transition-transform duration-150 active:scale-[0.97]"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden />
                        Mark passed
                      </button>
                      <button
                        type="button"
                        onClick={() => onLogDefectFromCase(tc)}
                        className="inline-flex min-h-[40px] items-center justify-center rounded-full bg-qa-red-b px-3 text-xs font-medium text-qa-red-t transition-transform duration-150 active:scale-[0.97]"
                      >
                        Log defect
                      </button>
                    </div>
                  )}
                </div>

                <p className="text-xs text-qa-ink3 tabular-nums">
                  Tester: {tc.testedBy || 'Unassigned'}
                  {tc.dateTested ? `, ${formatDisplayDate(tc.dateTested)}` : ''}
                </p>
              </div>
            </article>
          );
        })}
      </QaScrollBox>
    </div>
  );
}
