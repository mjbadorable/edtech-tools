'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Bug, Check, ChevronDown, HelpCircle, Layers, LayoutGrid, MoreHorizontal, Plus, Sparkles, Table2 } from 'lucide-react';
import { QaBulkBar } from '@/components/qa/QaBulkBar';
import { QaMenu } from '@/components/qa/QaMenu';
import { useQaConfirm } from '@/components/qa/QaConfirmDialog';
import { QaSelectField } from '@/components/qa/QaSelectField';
import { QaCategoryBar, QaCategoryPicker, useCategoryFilter } from '@/components/qa/QaCategories';
import { QaScrollBox } from '@/components/qa/QaScrollBox';
import { QaFilteredEmpty } from '@/components/qa/QaFilteredEmpty';
import { QaSearchInput } from '@/components/qa/QaSearchInput';
import { TestCasesTable } from './TestCasesTable';
import { TestCaseScreenshotEditor, TestCaseScreenshotStrip } from './TestCaseScreenshots';
import { extractClipboardImages } from '@/lib/qa-tracker/screenshots';

import {
  QA_BTN_ICON,
  QA_BTN_PRIMARY,
  QA_BTN_PRIMARY_SM,
  QA_BTN_SECONDARY,
  QA_BTN_SECONDARY_SM,
  QA_INPUT,
  QA_PANEL,
  QA_SEGMENT,
  QA_SEGMENT_COUNT,
  QA_SEGMENT_WRAP,
  QA_STATUS_PILL,
  QA_TILE,
  QA_VIEW_BTN,
  QA_VIEW_WRAP,
  TEST_RESULT_DOT,
} from '@/components/qa/styles';
import { formatDisplayDate } from '@/lib/qa-tracker/calendar';
import { nextTestCaseCode } from '@/lib/qa-tracker/metrics';
import {
  MANUAL_QA_STATUSES,
  TEST_CASE_PRIORITIES,
  TEST_CASE_TYPES,
  type QaTestCase,
  type TestCasePriority,
  type TestCaseStatus,
  type TestCaseType,
} from '@/lib/qa-tracker/types';
import { QA_TEST_CASE_TEMPLATES, type TestCaseTemplatePack } from '@/lib/qa-tracker/templates';
import { computeModuleHealth, filterByCategories, findLinkedBugs, splitTestSteps } from '@/lib/qa-tracker/v2Helpers';
import { useQaWorkspace } from './QaWorkspaceProvider';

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

const PRIORITY_DOT: Record<TestCasePriority, string> = {
  High: '#ef4444',
  Medium: '#eab308',
  Low: '#71717a',
};

interface Props {
  filter: 'All' | TestCaseStatus;
  onFilterChange: (f: 'All' | TestCaseStatus) => void;
  externalSearch?: string;
  onClearExternalSearch?: () => void;
  onJumpToBug?: (query: string) => void;
  onLogDefectFromCase: (tc: QaTestCase) => void;
  onExportMatrix: () => Promise<void>;
}

export function TestCasesSection({
  filter,
  onFilterChange,
  externalSearch,
  onClearExternalSearch,
  onJumpToBug,
  onLogDefectFromCase,
  onExportMatrix,
}: Props) {
  const ws = useQaWorkspace();
  const confirm = useQaConfirm();
  const { testCases, bugs } = ws;
  const categoryApi = ws.categoryApi('testCases');
  const {
    updateTestCase: onUpdate,
    deleteTestCase: onDelete,
    addTestCaseScreenshot: onAddScreenshot,
    removeTestCaseScreenshot: onRemoveScreenshot,
  } = ws.actions;
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'All' | TestCasePriority>('All');
  const [activeModule, setActiveModule] = useState<string | null>(null);
  const cat = useCategoryFilter(categoryApi);
  const scoped = useMemo(() => filterByCategories(testCases, cat.selected), [testCases, cat.selected]);
  const filtersActive =
    search.trim() !== '' || cat.selected.length > 0 || filter !== 'All' || priorityFilter !== 'All' || activeModule !== null;
  function clearFilters() {
    setSearch('');
    cat.setSelected([]);
    setPriorityFilter('All');
    setActiveModule(null);
    onFilterChange('All');
  }
  const [view, setView] = useState<'table' | 'cards'>('table');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [showAddModule, setShowAddModule] = useState(false);
  const [newModuleName, setNewModuleName] = useState('');
  const [customModules, setCustomModules] = useState<string[]>([]);
  const [seedingTemplate, setSeedingTemplate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const moduleStorageKey = `qa-custom-modules:${ws.activeSystem?.id ?? 'default'}`;

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(moduleStorageKey);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      if (Array.isArray(parsed)) {
        setCustomModules(parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0));
      }
    } catch {
      setCustomModules([]);
    }
  }, [moduleStorageKey]);

  function handleAddModule(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newModuleName.trim().slice(0, 80);
    if (!trimmed) return;
    const exists = allModuleNames.some((m) => m.toLowerCase() === trimmed.toLowerCase());
    if (!exists) {
      const next = [...customModules, trimmed];
      setCustomModules(next);
      try {
        window.localStorage.setItem(moduleStorageKey, JSON.stringify(next));
      } catch {
        // ignore storage quota / private mode errors
      }
    }
    setTcModule(trimmed);
    setActiveModule(trimmed);
    setNewModuleName('');
    setShowAddModule(false);
  }

  const [tcModule, setTcModule] = useState('');
  const [tcType, setTcType] = useState<TestCaseType>('FUNC');
  const [tcPriority, setTcPriority] = useState<TestCasePriority>('High');
  const [tcRole, setTcRole] = useState('');
  const [tcPreconditions, setTcPreconditions] = useState('');
  const [tcScenario, setTcScenario] = useState('');
  const [tcSteps, setTcSteps] = useState('');
  const [tcTestData, setTcTestData] = useState('');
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

  const moduleHealth = useMemo(() => {
    const computed = computeModuleHealth(scoped, bugs);
    const seen = new Set(computed.map((m) => m.module.toLowerCase()));
    const extras = customModules
      .filter((name) => !seen.has(name.toLowerCase()))
      .map((module) => ({ module, total: 0, passed: 0, passRate: 0, openBugs: 0 }));
    return [...computed, ...extras];
  }, [scoped, bugs, customModules]);

  const allModuleNames = useMemo(
    () => Array.from(new Set([...moduleHealth.map((m) => m.module), ...customModules].filter(Boolean))),
    [moduleHealth, customModules],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scoped.filter((tc) => {
      if (filter !== 'All' && tc.status !== filter) return false;
      if (priorityFilter !== 'All' && (tc.priority ?? 'Medium') !== priorityFilter) return false;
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
  }, [scoped, filter, priorityFilter, activeModule, search]);

  const visibleIds = useMemo(() => filtered.map((tc) => tc.id), [filtered]);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));

  function toggleOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAllVisible() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      const allIn = visibleIds.length > 0 && visibleIds.every((id) => next.has(id));
      for (const id of visibleIds) {
        if (allIn) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  }

  async function handleBulkPass() {
    const ids = [...selectedIds].filter((id) => testCases.some((tc) => tc.id === id));
    if (ids.length === 0) return;
    setBulkBusy(true);
    try {
      if (await ws.actions.bulkPassTestCases(ids)) setSelectedIds(new Set());
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleBulkDelete() {
    const ids = [...selectedIds].filter((id) => testCases.some((tc) => tc.id === id));
    if (ids.length === 0) return;
    const ok = await confirm({
      title: `Move ${ids.length} ${ids.length === 1 ? 'test case' : 'test cases'} to Trash?`,
      description: 'You can restore them anytime from the Trash tab.',
      confirmLabel: 'Move to Trash',
      tone: 'danger',
    });
    if (!ok) return;
    setBulkBusy(true);
    try {
      if (await ws.actions.bulkDeleteTestCases(ids)) setSelectedIds(new Set());
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!tcModule.trim() || !tcScenario.trim() || !tcExpected.trim()) return;
    const added = await ws.addTestCase({
      module: tcModule.trim(),
      testType: tcType,
      priority: tcPriority,
      roleScope: tcRole.trim(),
      preconditions: tcPreconditions.trim(),
      scenario: tcScenario.trim(),
      steps: tcSteps.trim(),
      testData: tcTestData.trim(),
      expectedResult: tcExpected.trim(),
      testedBy: tcTester.trim(),
    });
    if (!added) return; // the workspace showed the error; keep what was typed
    setTcScenario('');
    setTcPreconditions('');
    setTcSteps('');
    setTcTestData('');
    setTcExpected('');
    setShowAdd(false);
  }

  async function handleDuplicate(tc: QaTestCase) {
    await ws.addTestCase({
      module: tc.module,
      testType: tc.testType ?? 'FUNC',
      priority: tc.priority ?? 'Medium',
      roleScope: tc.roleScope ?? '',
      preconditions: tc.preconditions ?? '',
      scenario: `${tc.scenario} (Copy)`.slice(0, 400),
      steps: tc.steps ?? '',
      testData: tc.testData ?? '',
      expectedResult: tc.expectedResult,
      testedBy: tc.testedBy ?? tcTester.trim(),
    });
  }

  async function handleApplyTemplate(pack: TestCaseTemplatePack) {
    if (seedingTemplate) return;
    setSeedingTemplate(true);
    try {
      const targetModule = activeModule?.trim() || undefined;
      // Track assigned codes locally so consecutive inserts never collide before Convex pushes the snapshot.
      const usedCodes = testCases.map((t) => t.code);
      for (const item of pack.cases) {
        const nextCode = nextTestCaseCode(usedCodes);
        usedCodes.push(nextCode);
        const ok = await ws.addTestCase({
          code: nextCode,
          module: targetModule ?? item.module,
          testType: item.testType,
          priority: item.priority,
          roleScope: item.roleScope,
          preconditions: item.preconditions,
          scenario: item.scenario,
          steps: item.steps,
          testData: item.testData,
          expectedResult: item.expectedResult,
          testedBy: tcTester.trim(),
        });
        if (!ok) break;
      }
    } finally {
      setSeedingTemplate(false);
    }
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
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-qa-ink3 hover-fine:bg-qa-hov hover-fine:text-qa-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link"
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
            <QaSearchInput id="qa-cases-search" label="Search test cases" value={search} onChange={setSearch} />
            <QaMenu
              align="left"
              widthClass="w-40"
              trigger={({ open, toggle, ref }) => (
                <button
                  ref={ref}
                  type="button"
                  onClick={toggle}
                  aria-expanded={open}
                  aria-haspopup="menu"
                  className={QA_BTN_SECONDARY_SM}
                >
                  <span>{priorityFilter === 'All' ? 'Priority' : `Priority: ${priorityFilter}`}</span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-70" aria-hidden />
                </button>
              )}
            >
              {(close) => (
                <div className="space-y-0.5">
                  {(['All', ...TEST_CASE_PRIORITIES] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setPriorityFilter(p);
                        close();
                      }}
                      className={`flex min-h-[40px] w-full items-center justify-between rounded-md px-3 text-left text-xs transition-colors hover-fine:bg-qa-hov ${
                        priorityFilter === p ? 'bg-qa-s2 font-semibold text-qa-ink' : 'text-qa-ink2'
                      }`}
                    >
                      <span>{p === 'All' ? 'All priorities' : p}</span>
                    </button>
                  ))}
                </div>
              )}
            </QaMenu>
            <div className={QA_VIEW_WRAP} role="group" aria-label="Test cases view">
              <button
                type="button"
                aria-pressed={view === 'table'}
                onClick={() => setView('table')}
                className={QA_VIEW_BTN(view === 'table')}
              >
                <Table2 className="h-3.5 w-3.5" aria-hidden />
                Table
              </button>
              <button
                type="button"
                aria-pressed={view === 'cards'}
                onClick={() => setView('cards')}
                className={QA_VIEW_BTN(view === 'cards')}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden />
                Cards
              </button>
            </div>
            <QaMenu
              align="right"
              widthClass="w-72"
              trigger={({ open, toggle, ref }) => (
                <button
                  ref={ref}
                  type="button"
                  disabled={seedingTemplate}
                  onClick={toggle}
                  aria-expanded={open}
                  aria-haspopup="menu"
                  className={QA_BTN_SECONDARY_SM}
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden />
                  {seedingTemplate ? 'Adding...' : 'Templates'}
                </button>
              )}
            >
              {(close) => (
                <div className="space-y-1 p-0.5">
                  {QA_TEST_CASE_TEMPLATES.map((pack) => (
                    <button
                      key={pack.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        close();
                        void handleApplyTemplate(pack);
                      }}
                      className="block min-h-[44px] w-full rounded-md px-3 py-2 text-left transition-colors hover-fine:bg-qa-hov"
                    >
                      <span className="block text-xs font-semibold text-qa-ink">{pack.label}</span>
                      <span className="mt-0.5 block text-xs text-qa-ink4">{pack.description}</span>
                    </button>
                  ))}
                </div>
              )}
            </QaMenu>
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
        <form onSubmit={handleSubmit} className={`${QA_PANEL} space-y-4 p-6`}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <label className="space-y-1.5 sm:col-span-3">
              <span className="block text-xs font-medium text-qa-ink2">Module / Page</span>
              <input
                value={tcModule}
                onChange={(e) => setTcModule(e.target.value)}
                placeholder="e.g. Login page"
                list="qa-known-modules"
                className={`${QA_INPUT} w-full`}
                required
              />
              <datalist id="qa-known-modules">
                {allModuleNames.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </label>
            <label className="space-y-1.5 sm:col-span-4">
              <span className="block text-xs font-medium text-qa-ink2">Test Scenario</span>
              <input
                value={tcScenario}
                onChange={(e) => setTcScenario(e.target.value)}
                placeholder="e.g. Valid Login"
                className={`${QA_INPUT} w-full`}
                required
              />
            </label>
            <div className="sm:col-span-2">
              <QaSelectField
                id="add-tc-priority"
                label="Priority"
                value={tcPriority}
                options={TEST_CASE_PRIORITIES}
                onChange={setTcPriority}
                renderMark={(p) => (
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: PRIORITY_DOT[p] }} aria-hidden />
                )}
              />
            </div>
            <div className="sm:col-span-3">
              <QaSelectField
                id="add-tc-type"
                label="Test Type"
                value={tcType}
                options={TEST_CASE_TYPES}
                onChange={setTcType}
                renderLabel={(t) => TYPE_LABEL[t]}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <label className="space-y-1.5 sm:col-span-4">
              <span className="block text-xs font-medium text-qa-ink2">Preconditions</span>
              <input
                value={tcPreconditions}
                onChange={(e) => setTcPreconditions(e.target.value)}
                placeholder="e.g. User has a valid account"
                className={`${QA_INPUT} w-full`}
              />
            </label>
            <label className="space-y-1.5 sm:col-span-5">
              <span className="block text-xs font-medium text-qa-ink2">Test Steps</span>
              <input
                value={tcSteps}
                onChange={(e) => setTcSteps(e.target.value)}
                placeholder="1. Enter username  2. Enter password  3. Click Login"
                className={`${QA_INPUT} w-full`}
              />
            </label>
            <label className="space-y-1.5 sm:col-span-3">
              <span className="block text-xs font-medium text-qa-ink2">Test Data</span>
              <input
                value={tcTestData}
                onChange={(e) => setTcTestData(e.target.value)}
                placeholder="e.g. user1 / Pass@123"
                className={`${QA_INPUT} w-full`}
              />
            </label>
          </div>
          <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-12">
            <label className="space-y-1.5 sm:col-span-6">
              <span className="block text-xs font-medium text-qa-ink2">Expected Result</span>
              <input
                value={tcExpected}
                onChange={(e) => setTcExpected(e.target.value)}
                placeholder="Expected outcome"
                className={`${QA_INPUT} w-full`}
                required
              />
            </label>
            <label className="space-y-1.5 sm:col-span-2">
              <span className="block text-xs font-medium text-qa-ink2">Role</span>
              <input
                value={tcRole}
                onChange={(e) => setTcRole(e.target.value)}
                placeholder="Optional"
                className={`${QA_INPUT} w-full`}
              />
            </label>
            <label className="space-y-1.5 sm:col-span-2">
              <span className="block text-xs font-medium text-qa-ink2">Tester</span>
              <input
                value={tcTester}
                onChange={(e) => setTcTester(e.target.value)}
                placeholder="Tester"
                className={`${QA_INPUT} w-full`}
              />
            </label>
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

      {/* Module health strip (Plane-inspired scope grouping + Add module) */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-medium text-qa-ink2">
            <Layers className="h-4 w-4 text-qa-ink3" aria-hidden />
            <span>Modules</span>
            <span className="text-qa-ink4 tabular-nums">({moduleHealth.length})</span>
          </div>
          <div className="flex items-center gap-2">
            {activeModule && (
              <button
                type="button"
                onClick={() => setActiveModule(null)}
                className="text-xs font-medium text-qa-link hover-fine:underline"
              >
                Clear module filter
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAddModule((v) => !v)}
              className={QA_BTN_SECONDARY_SM}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden />
              Add module
            </button>
          </div>
        </div>

        {showAddModule && (
          <form onSubmit={handleAddModule} className="flex flex-wrap items-center gap-2 rounded-lg border border-hair bg-qa-s1 p-3">
            <input
              value={newModuleName}
              onChange={(e) => setNewModuleName(e.target.value)}
              placeholder="Module name (e.g. Dashboard, Enrollment, User Management)"
              aria-label="New module name"
              className={`${QA_INPUT} min-w-[220px] flex-1`}
              autoFocus
              required
            />
            <button type="submit" className={QA_BTN_PRIMARY_SM}>
              Add
            </button>
            <button type="button" onClick={() => setShowAddModule(false)} className={QA_BTN_SECONDARY_SM}>
              Cancel
            </button>
          </form>
        )}

        {moduleHealth.length > 0 && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {moduleHealth.map((mh) => {
              const selected = activeModule?.toLowerCase() === mh.module.toLowerCase();
              return (
                <button
                  key={mh.module}
                  type="button"
                  onClick={() => {
                    const next = selected ? null : mh.module;
                    setActiveModule(next);
                    if (next) setTcModule(next);
                  }}
                  aria-pressed={selected}
                  className={`flex flex-col gap-2 rounded-lg p-4 text-left transition-all duration-150 ease-[cubic-bezier(.23,1,.32,1)] active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link ${
                    selected ? 'bg-qa-ink text-qa-bg' : 'bg-qa-s1 text-qa-ink hover-fine:bg-qa-s2'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{mh.module}</span>
                    {mh.openBugs > 0 && (
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums ${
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
        )}
      </div>

      <QaBulkBar
        selectedCount={selectedIds.size}
        visibleCount={visibleIds.length}
        allVisibleSelected={allVisibleSelected}
        finishLabel="Mark Passed"
        busy={bulkBusy}
        onToggleSelectAll={toggleAllVisible}
        onClear={() => setSelectedIds(new Set())}
        onFinish={() => void handleBulkPass()}
        onDelete={() => void handleBulkDelete()}
      />

      {/* Test case cards */}
      <QaScrollBox
        count={filtered.length}
        noun={['test case', 'test cases']}
        label="Test case list"
        leading={<div className="flex min-w-0 max-w-full items-center gap-1">{statusFilter}</div>}
      >
        {filtered.length === 0 && (
          <QaFilteredEmpty
            message={filtersActive ? 'No test cases match these filters.' : 'No test cases yet.'}
            onClear={filtersActive ? clearFilters : undefined}
          />
        )}
        {filtered.length > 0 && view === 'table' && (
          <TestCasesTable
            testCases={filtered}
            bugs={bugs}
            modules={allModuleNames}
            categoryApi={categoryApi}
            selectedIds={selectedIds}
            onToggleSelect={toggleOne}
            onToggleSelectAll={toggleAllVisible}
            onUpdate={onUpdate}
            onAddScreenshot={onAddScreenshot}
            onRemoveScreenshot={onRemoveScreenshot}
            onDuplicate={handleDuplicate}
            onDelete={onDelete}
            onLogDefectFromCase={onLogDefectFromCase}
            onJumpToBug={onJumpToBug}
          />
        )}
        {view === 'cards' &&
          filtered.map((tc) => {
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
                    <input
                      type="checkbox"
                      aria-label={`Select test case ${tc.code}`}
                      checked={selectedIds.has(tc.id)}
                      onChange={() => toggleOne(tc.id)}
                      className="h-4 w-4 cursor-pointer rounded border-hair accent-qa-accent"
                    />
                    <span className="font-mono text-xs text-qa-ink2">{tc.code}</span>
                    <span>
                      · {tc.module} · {TYPE_LABEL[tc.testType ?? 'FUNC']}
                      {tc.roleScope ? ` · ${tc.roleScope}` : ''}
                    </span>
                    {(tc.bugTicket || linkedBugs.length > 0) && onJumpToBug && (
                      <button
                        type="button"
                        onClick={() => onJumpToBug(jumpQuery)}
                        className="inline-flex items-center gap-1 rounded-md bg-qa-red-b px-2.5 py-0.5 text-xs font-semibold text-qa-red-t transition-transform duration-150 active:scale-[0.97] hover-fine:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link"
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

                {!isEditing && (
                  <TestCaseScreenshotStrip
                    code={tc.code}
                    screenshots={tc.screenshots ?? []}
                    onRemove={(storageId) => onRemoveScreenshot(tc.id, storageId)}
                  />
                )}

                {isEditing && (
                  <div
                    className={`${QA_TILE} space-y-3 p-4`}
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
                    <TestCaseScreenshotEditor
                      code={tc.code}
                      screenshots={tc.screenshots ?? []}
                      onAdd={(file) => onAddScreenshot(tc.id, file)}
                      onRemove={(storageId) => onRemoveScreenshot(tc.id, storageId)}
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          if (!(await onUpdate(tc.id, draft))) return;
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
                              void confirm({
                                title: `Move test case ${tc.code} to Trash?`,
                                description: 'You can restore it anytime from the Trash tab.',
                                confirmLabel: 'Move to Trash',
                                tone: 'danger',
                              }).then((ok) => {
                                if (ok) void onDelete(tc.id);
                              });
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
                        className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-md bg-qa-green-b px-3 text-xs font-medium text-qa-green-t transition-transform duration-150 active:scale-[0.97]"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden />
                        Mark passed
                      </button>
                      <button
                        type="button"
                        onClick={() => onLogDefectFromCase(tc)}
                        className="inline-flex min-h-[40px] items-center justify-center rounded-md bg-qa-red-b px-3 text-xs font-medium text-qa-red-t transition-transform duration-150 active:scale-[0.97]"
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
