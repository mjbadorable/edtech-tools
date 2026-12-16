'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, ChevronDown, Columns3, List, MoreHorizontal, Plus, Table2 } from 'lucide-react';
import { QaBulkBar } from '@/components/qa/QaBulkBar';
import { QaMenu } from '@/components/qa/QaMenu';
import { useQaConfirm } from '@/components/qa/QaConfirmDialog';
import { QaSelectField } from '@/components/qa/QaSelectField';
import { QaCategoryBar, QaCategoryPicker, useCategoryFilter } from '@/components/qa/QaCategories';
import { QaScrollArea, QaScrollBox } from '@/components/qa/QaScrollBox';
import { QaFilteredEmpty } from '@/components/qa/QaFilteredEmpty';
import { QaSearchInput } from '@/components/qa/QaSearchInput';
import { BugsTable } from './BugsTable';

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
} from '@/components/qa/styles';
import { BUG_SEVERITIES, BUG_STATUSES, type BugSeverity, type BugStatus } from '@/lib/qa-tracker/types';
import { filterByCategories, nextBugStatus, parseBugRemarks } from '@/lib/qa-tracker/v2Helpers';
import { useQaWorkspace } from './QaWorkspaceProvider';

export type BugFilter = 'All' | 'Unresolved' | BugStatus;

interface Props {
  filter: BugFilter;
  onFilterChange: (f: BugFilter) => void;
  externalSearch?: string;
  onClearExternalSearch?: () => void;
  onJumpToTestCase?: (code: string) => void;
  prefill?: { title: string; testCaseCode: string; expectedResult: string } | null;
  onClearPrefill?: () => void;
}

export function BugsSection({
  filter,
  onFilterChange,
  externalSearch,
  onClearExternalSearch,
  onJumpToTestCase,
  prefill,
  onClearPrefill,
}: Props) {
  const ws = useQaWorkspace();
  const confirm = useQaConfirm();
  const { bugs } = ws;
  const categoryApi = ws.categoryApi('bugs');
  const { updateBug: onUpdate, setBugStatus: onStatusChange, deleteBug: onDelete } = ws.actions;
  const [view, setView] = useState<'table' | 'list' | 'board'>('table');
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'All' | BugSeverity>('All');
  const [showAdd, setShowAdd] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const cat = useCategoryFilter(categoryApi);
  const scoped = useMemo(() => filterByCategories(bugs, cat.selected), [bugs, cat.selected]);
  const filtersActive = search.trim() !== '' || cat.selected.length > 0 || filter !== 'All' || severityFilter !== 'All';
  function clearFilters() {
    setSearch('');
    cat.setSelected([]);
    setSeverityFilter('All');
    onFilterChange('All');
  }

  const [bugTitle, setBugTitle] = useState('');
  const [bugSeverity, setBugSeverity] = useState<BugSeverity>('Medium');
  const [bugTc, setBugTc] = useState('');
  const [bugSteps, setBugSteps] = useState('');
  const [bugActual, setBugActual] = useState('');
  const [bugExpected, setBugExpected] = useState('');

  async function handleExportBugs() {
    if (!ws.activeSystem) return;
    const { buildQaBugsWorkbookBytes, qaBugsFileName } = await import('@/lib/qa-tracker/exportXlsx');
    const bytes = buildQaBugsWorkbookBytes(ws.activeSystem, filtered);
    const blob = new Blob([bytes.buffer as ArrayBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = qaBugsFileName(ws.activeSystem.code || ws.activeSystem.name, new Date());
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  useEffect(() => {
    if (externalSearch) {
      setSearch(externalSearch);
      onClearExternalSearch?.();
    }
  }, [externalSearch, onClearExternalSearch]);

  useEffect(() => {
    if (prefill) {
      setBugTitle(prefill.title);
      setBugTc(prefill.testCaseCode);
      setBugExpected(prefill.expectedResult);
      setShowAdd(true);
    }
  }, [prefill]);

  const counts = useMemo(
    () => ({
      All: scoped.length,
      Unresolved: scoped.filter((b) => b.status !== 'Closed').length,
      Open: scoped.filter((b) => b.status === 'Open').length,
      'In Progress': scoped.filter((b) => b.status === 'In Progress').length,
      Retest: scoped.filter((b) => b.status === 'Retest').length,
      Closed: scoped.filter((b) => b.status === 'Closed').length,
    }),
    [scoped],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scoped.filter((b) => {
      if (filter === 'Unresolved' && b.status === 'Closed') return false;
      if (filter !== 'All' && filter !== 'Unresolved' && b.status !== filter) return false;
      if (severityFilter !== 'All' && b.severity !== severityFilter) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.severity.toLowerCase().includes(q) ||
        b.testCaseCode.toLowerCase().includes(q) ||
        b.actualResult.toLowerCase().includes(q) ||
        b.expectedResult.toLowerCase().includes(q)
      );
    });
  }, [scoped, filter, severityFilter, search]);

  const visibleIds = useMemo(() => filtered.map((b) => b.id), [filtered]);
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

  async function handleBulkClose() {
    const ids = [...selectedIds].filter((id) => bugs.some((b) => b.id === id));
    if (ids.length === 0) return;
    setBulkBusy(true);
    try {
      if (await ws.actions.bulkCloseBugs(ids)) setSelectedIds(new Set());
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleBulkDelete() {
    const ids = [...selectedIds].filter((id) => bugs.some((b) => b.id === id));
    if (ids.length === 0) return;
    const ok = await confirm({
      title: `Move ${ids.length} ${ids.length === 1 ? 'defect' : 'defects'} to Trash?`,
      description: 'You can restore them anytime from the Trash tab.',
      confirmLabel: 'Move to Trash',
      tone: 'danger',
    });
    if (!ok) return;
    setBulkBusy(true);
    try {
      if (await ws.actions.bulkDeleteBugs(ids)) setSelectedIds(new Set());
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!bugTitle.trim()) return;
    const added = await ws.addBug({
      title: bugTitle.trim(),
      severity: bugSeverity,
      testCaseCode: bugTc.trim(),
      stepsToReproduce: bugSteps.trim(),
      actualResult: bugActual.trim(),
      expectedResult: bugExpected.trim(),
    });
    if (!added) return; // the workspace showed the error; keep what was typed
    setBugTitle('');
    setBugTc('');
    setBugSteps('');
    setBugActual('');
    setBugExpected('');
    setShowAdd(false);
    onClearPrefill?.();
  }

  const chipOrder: { key: BugFilter; label: string }[] = [
    { key: 'All', label: 'All' },
    { key: 'Unresolved', label: 'Unresolved' },
    { key: 'Open', label: 'Open' },
    { key: 'In Progress', label: 'In progress' },
    { key: 'Retest', label: 'Retest' },
    { key: 'Closed', label: 'Closed' },
  ];

  // Status filter: inside the list box header when the list is shown, otherwise in the toolbar.
  const statusFilter = (
    <div className={QA_SEGMENT_WRAP} role="group" aria-label="Filter by status">
      {chipOrder.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          aria-pressed={filter === key}
          onClick={() => onFilterChange(key)}
          className={QA_SEGMENT(filter === key)}
        >
          <span>{label}</span>
          <span className={QA_SEGMENT_COUNT(filter === key)}>{counts[key]}</span>
        </button>
      ))}
    </div>
  );

  return (
    <div className="qa-stagger space-y-6">
      <QaCategoryBar
        api={categoryApi}
        items={bugs}
        selected={cat.selected}
        onSelectedChange={cat.setSelected}
        filters={view === 'board' ? statusFilter : undefined}
        actions={
          <>
            <QaSearchInput id="qa-bugs-search" label="Search defects" value={search} onChange={setSearch} />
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
                  <span>{severityFilter === 'All' ? 'Severity' : `Severity: ${severityFilter}`}</span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-70" aria-hidden />
                </button>
              )}
            >
              {(close) => (
                <div className="space-y-0.5">
                  {(['All', ...BUG_SEVERITIES] as const).map((sev) => (
                    <button
                      key={sev}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setSeverityFilter(sev);
                        close();
                      }}
                      className={`flex min-h-[40px] w-full items-center justify-between rounded-md px-3 text-left text-xs transition-colors hover-fine:bg-qa-hov ${
                        severityFilter === sev ? 'bg-qa-s2 font-semibold text-qa-ink' : 'text-qa-ink2'
                      }`}
                    >
                      <span>{sev === 'All' ? 'All severities' : sev}</span>
                    </button>
                  ))}
                </div>
              )}
            </QaMenu>
            <div className={QA_VIEW_WRAP} role="group" aria-label="Defect view">
              <button
                type="button"
                onClick={() => setView('table')}
                aria-pressed={view === 'table'}
                className={QA_VIEW_BTN(view === 'table')}
              >
                <Table2 className="h-3.5 w-3.5" aria-hidden />
                Table
              </button>
              <button
                type="button"
                onClick={() => setView('list')}
                aria-pressed={view === 'list'}
                className={QA_VIEW_BTN(view === 'list')}
              >
                <List className="h-4 w-4" aria-hidden />
                List
              </button>
              <button
                type="button"
                onClick={() => setView('board')}
                aria-pressed={view === 'board'}
                className={QA_VIEW_BTN(view === 'board')}
              >
                <Columns3 className="h-4 w-4" aria-hidden />
                Board
              </button>
            </div>
            <button type="button" onClick={() => void handleExportBugs()} className={QA_BTN_SECONDARY_SM}>
              Export .xlsx
            </button>
            <button type="button" onClick={() => setShowAdd((v) => !v)} className={QA_BTN_PRIMARY_SM}>
              <Plus className="h-4 w-4" aria-hidden />
              Log defect
            </button>
          </>
        }
      />

      {showAdd && (
        <form onSubmit={handleSubmit} className={`${QA_PANEL} space-y-3 p-6`}>
          <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-12">
            <label className="space-y-1.5 sm:col-span-5">
              <span className="block text-xs font-medium text-qa-ink2">Defect Summary</span>
              <input
                value={bugTitle}
                onChange={(e) => setBugTitle(e.target.value)}
                placeholder="e.g. Login fails when Caps Lock is ON"
                className={`${QA_INPUT} w-full`}
                required
              />
            </label>
            <div className="sm:col-span-3">
              <QaSelectField
                id="add-bug-severity"
                label="Severity"
                value={bugSeverity}
                options={BUG_SEVERITIES}
                onChange={setBugSeverity}
              />
            </div>
            <label className="space-y-1.5 sm:col-span-2">
              <span className="block text-xs font-medium text-qa-ink2">Test Case Ref</span>
              <input
                value={bugTc}
                onChange={(e) => setBugTc(e.target.value)}
                placeholder="TC-001"
                className={`${QA_INPUT} w-full`}
              />
            </label>
            <div className="flex gap-2 sm:col-span-2">
              <button type="submit" className={`${QA_BTN_PRIMARY} flex-1`}>
                Save
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAdd(false);
                  onClearPrefill?.();
                }}
                className={QA_BTN_SECONDARY}
              >
                Cancel
              </button>
            </div>
          </div>
          <label className="block space-y-1.5">
            <span className="block text-xs font-medium text-qa-ink2">Steps to Reproduce</span>
            <input
              value={bugSteps}
              onChange={(e) => setBugSteps(e.target.value)}
              placeholder="1. Open Login Page  2. Enter valid credentials  3. Click Login"
              className={`${QA_INPUT} w-full`}
            />
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1.5">
              <span className="block text-xs font-medium text-qa-ink2">Actual Result / QA Note</span>
              <input
                value={bugActual}
                onChange={(e) => setBugActual(e.target.value)}
                placeholder="What actually happened"
                className={`${QA_INPUT} w-full`}
              />
            </label>
            <label className="space-y-1.5">
              <span className="block text-xs font-medium text-qa-ink2">Expected Result / Developer Note</span>
              <input
                value={bugExpected}
                onChange={(e) => setBugExpected(e.target.value)}
                placeholder="What should happen"
                className={`${QA_INPUT} w-full`}
              />
            </label>
          </div>
        </form>
      )}

      <QaBulkBar
        selectedCount={selectedIds.size}
        visibleCount={visibleIds.length}
        allVisibleSelected={allVisibleSelected}
        finishLabel="Mark Closed"
        busy={bulkBusy}
        onToggleSelectAll={toggleAllVisible}
        onClear={() => setSelectedIds(new Set())}
        onFinish={() => void handleBulkClose()}
        onDelete={() => void handleBulkDelete()}
      />

      {view === 'board' && filtered.length === 0 ? (
        <div className={QA_PANEL}>
          <QaFilteredEmpty
            message={filtersActive ? 'No defects match these filters.' : 'No defects logged yet.'}
            onClear={filtersActive ? clearFilters : undefined}
          />
        </div>
      ) : view === 'board' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {BUG_STATUSES.map((colStatus) => {
            const colTone = QA_STATUS_PILL(colStatus);
            const colBugs = filtered.filter((b) => b.status === colStatus);
            return (
              <section key={colStatus} className="flex flex-col rounded-xl bg-qa-s2 p-3.5">
                <header className="mb-3 flex items-center justify-between gap-2 px-1.5">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colTone.dot }} aria-hidden />
                    <h3 className="text-sm font-semibold text-qa-ink">{colStatus}</h3>
                  </div>
                  <span className="rounded-md bg-qa-s3b px-2.5 py-0.5 text-xs font-medium text-qa-ink2 tabular-nums">
                    {colBugs.length}
                  </span>
                </header>

                {colBugs.length === 0 ? (
                  <p className="rounded-lg bg-qa-s1/60 px-4 py-6 text-center text-xs text-qa-ink4">
                    No defects here
                  </p>
                ) : (
                  <QaScrollArea
                    label={`${colStatus} defects`}
                    className="-mr-1.5 max-h-[min(85vh,1100px)] space-y-2.5 pr-1.5"
                  >
                    {colBugs.map((b) => {
                      const next = nextBugStatus(b.status);
                      const { qaNote } = parseBugRemarks(b.actualResult, b.expectedResult);
                      return (
                        <article key={b.id} className="space-y-3 rounded-lg bg-qa-s1 p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                aria-label={`Select defect ${b.title}`}
                                checked={selectedIds.has(b.id)}
                                onChange={() => toggleOne(b.id)}
                                className="h-4 w-4 cursor-pointer rounded border-hair accent-qa-accent"
                              />
                              {b.testCaseCode ? (
                                onJumpToTestCase ? (
                                  <button
                                    type="button"
                                    onClick={() => onJumpToTestCase(b.testCaseCode)}
                                    className="inline-flex items-center gap-1 rounded-md bg-qa-s2 px-2.5 py-1 font-mono text-xs font-medium text-qa-link transition-colors hover-fine:bg-qa-hov focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link"
                                    title="Open linked test case"
                                  >
                                    <span>{b.testCaseCode}</span>
                                    <ArrowUpRight className="h-3 w-3" aria-hidden />
                                  </button>
                                ) : (
                                  <span className="font-mono text-xs text-qa-ink2">{b.testCaseCode}</span>
                                )
                              ) : null}
                            </div>
                            <span className="font-semibold text-qa-amber-t">{b.severity}</span>
                          </div>

                          <h4 className="text-sm font-semibold leading-snug text-qa-ink">{b.title}</h4>

                          <QaCategoryPicker api={categoryApi} itemId={b.id} itemLabel={b.title} value={b.categoryIds} />

                          {qaNote && <p className="line-clamp-2 text-xs leading-relaxed text-qa-ink3">{qaNote}</p>}

                          <div className="flex items-center justify-between gap-2 pt-1">
                            {next ? (
                              <button
                                type="button"
                                onClick={() => void onStatusChange(b.id, next)}
                                className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-md bg-qa-s3 px-3 text-xs font-medium text-qa-ink transition-transform duration-150 ease-[cubic-bezier(.23,1,.32,1)] active:scale-[0.97] hover-fine:bg-qa-hov focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link"
                              >
                                <span>Move to {next}</span>
                                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                              </button>
                            ) : (
                              <span className="text-xs font-medium text-qa-green-t">Verified & closed</span>
                            )}
                            <QaMenu
                              widthClass="w-40"
                              trigger={({ open, toggle, ref }) => (
                                <button
                                  ref={ref}
                                  type="button"
                                  aria-label={`Actions for ${b.title}`}
                                  aria-haspopup="menu"
                                  aria-expanded={open}
                                  onClick={toggle}
                                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-qa-s3 text-qa-ink2 transition-colors hover-fine:bg-qa-hov focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link"
                                >
                                  <MoreHorizontal className="h-4 w-4" aria-hidden />
                                </button>
                              )}
                            >
                              {(close) => (
                                <div className="space-y-0.5">
                                  {BUG_STATUSES.filter((st) => st !== b.status).map((st) => (
                                    <button
                                      key={st}
                                      type="button"
                                      role="menuitem"
                                      onClick={() => {
                                        void onStatusChange(b.id, st);
                                        close();
                                      }}
                                      className="flex min-h-[38px] w-full items-center rounded-xl px-3 text-left text-sm font-medium text-qa-ink hover-fine:bg-qa-hov"
                                    >
                                      Move to {st}
                                    </button>
                                  ))}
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
                                    className="flex min-h-[38px] w-full items-center rounded-xl px-3 text-left text-sm font-medium text-qa-red-t hover-fine:bg-qa-red-b"
                                  >
                                    Delete defect
                                  </button>
                                </div>
                              )}
                            </QaMenu>
                          </div>
                        </article>
                      );
                    })}
                  </QaScrollArea>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <QaScrollBox count={filtered.length} noun={['defect', 'defects']} label="Defect list" leading={statusFilter}>
          {filtered.length === 0 && (
            <QaFilteredEmpty
              message={filtersActive ? 'No defects match these filters.' : 'No defects logged yet.'}
              onClear={filtersActive ? clearFilters : undefined}
            />
          )}
          {filtered.length > 0 && view === 'table' && (
            <BugsTable
              bugs={filtered}
              categoryApi={categoryApi}
              selectedIds={selectedIds}
              onToggleSelect={toggleOne}
              onToggleSelectAll={toggleAllVisible}
              onUpdate={onUpdate}
              onStatusChange={onStatusChange}
              onDelete={onDelete}
              onJumpToTestCase={onJumpToTestCase}
            />
          )}
          {view === 'list' &&
            filtered.map((b) => {
            const { qaNote, devNote } = parseBugRemarks(b.actualResult, b.expectedResult);
            const tone = QA_STATUS_PILL(b.status);
            return (
              <article
                key={b.id}
                className="flex flex-wrap items-start justify-between gap-4 rounded-lg bg-qa-s1 p-5 transition-colors duration-200"
              >
                <div className="min-w-0 flex-1 space-y-2.5" style={{ flexBasis: '480px' }}>
                  <div className="flex flex-wrap items-center gap-2 text-sm text-qa-ink3">
                    <input
                      type="checkbox"
                      aria-label={`Select defect ${b.title}`}
                      checked={selectedIds.has(b.id)}
                      onChange={() => toggleOne(b.id)}
                      className="h-4 w-4 cursor-pointer rounded border-hair accent-qa-accent"
                    />
                    {b.testCaseCode ? (
                      onJumpToTestCase ? (
                        <button
                          type="button"
                          onClick={() => onJumpToTestCase(b.testCaseCode)}
                          className="inline-flex items-center gap-1 rounded-md bg-qa-s2 px-2.5 py-0.5 font-mono text-xs font-medium text-qa-link transition-colors hover-fine:bg-qa-hov focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link"
                          title="Jump to linked test case"
                        >
                          <span>{b.testCaseCode}</span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                        </button>
                      ) : (
                        <span className="font-mono text-xs text-qa-ink2">{b.testCaseCode}</span>
                      )
                    ) : null}
                    <strong className="font-semibold text-qa-amber-t">{b.severity} severity</strong>
                  </div>
                  <h3 className="text-[17px] font-semibold leading-snug text-qa-ink">{b.title}</h3>
                  <QaCategoryPicker api={categoryApi} itemId={b.id} itemLabel={b.title} value={b.categoryIds} />

                  {qaNote || devNote ? (
                    <div className="space-y-2 pt-1">
                      {qaNote && (
                        <div className={`${QA_TILE} px-4 py-3 text-sm text-qa-ink2`}>
                          <strong className="font-semibold text-qa-blue-t">QA: </strong>
                          {qaNote}
                        </div>
                      )}
                      {devNote && (
                        <div className={`${QA_TILE} px-4 py-3 text-sm text-qa-ink2`}>
                          <strong className="font-semibold text-qa-ink">Developer: </strong>
                          {devNote}
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <QaMenu
                    widthClass="w-44"
                    trigger={({ open, toggle, ref }) => (
                      <button
                        ref={ref}
                        type="button"
                        aria-haspopup="menu"
                        aria-expanded={open}
                        onClick={toggle}
                        className={tone.pill}
                      >
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: tone.dot }} aria-hidden />
                        <span>{b.status}</span>
                        <ChevronDown className="h-3.5 w-3.5 opacity-70" aria-hidden />
                      </button>
                    )}
                  >
                    {(close) => (
                      <div className="space-y-0.5">
                        {BUG_STATUSES.map((st) => {
                          const stTone = QA_STATUS_PILL(st);
                          return (
                            <button
                              key={st}
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                void onStatusChange(b.id, st);
                                close();
                              }}
                              className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-medium text-qa-ink hover-fine:bg-qa-hov"
                            >
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: stTone.dot }}
                                aria-hidden
                              />
                              <span>{st}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </QaMenu>

                  <QaMenu
                    widthClass="w-40"
                    trigger={({ open, toggle, ref }) => (
                      <button
                        ref={ref}
                        type="button"
                        aria-label={`Actions for ${b.title}`}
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
                        className="flex min-h-[40px] w-full items-center rounded-xl px-3 text-left text-sm font-medium text-qa-red-t hover-fine:bg-qa-red-b"
                      >
                        Delete defect
                      </button>
                    )}
                  </QaMenu>
                </div>
              </article>
            );
          })}
        </QaScrollBox>
      )}
    </div>
  );
}
