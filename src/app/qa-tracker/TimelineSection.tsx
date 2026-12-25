'use client';

import { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  List,
  MoreHorizontal,
  Pencil,
  Plus,
} from 'lucide-react';
import { QaBulkBar } from '@/components/qa/QaBulkBar';
import { QaComboboxField } from '@/components/qa/QaComboboxField';
import { QaMenu } from '@/components/qa/QaMenu';
import { useQaConfirm } from '@/components/qa/QaConfirmDialog';
import { QaCategoryBar, QaCategoryPicker, useCategoryFilter, type CategoryApi } from '@/components/qa/QaCategories';
import { QaScrollBox } from '@/components/qa/QaScrollBox';
import { QaFilteredEmpty } from '@/components/qa/QaFilteredEmpty';
import { QaSearchInput } from '@/components/qa/QaSearchInput';

import {
  QA_BTN_ICON,
  QA_BTN_PRIMARY,
  QA_BTN_PRIMARY_SM,
  QA_BTN_SECONDARY,
  QA_INPUT,
  QA_PANEL,
  QA_SEGMENT,
  QA_SEGMENT_COUNT,
  QA_SEGMENT_WRAP,
  QA_STATUS_PILL,
  QA_VIEW_BTN,
  QA_VIEW_WRAP,
} from '@/components/qa/styles';
import { buildMonthGrid, formatDisplayDate, initialCalendarMonth } from '@/lib/qa-tracker/calendar';
import {
  MILESTONE_PHASES,
  MILESTONE_STATUSES,
  type MilestoneStatus,
  type QaMilestone,
} from '@/lib/qa-tracker/types';
import { EditMilestoneModal } from './EditMilestoneModal';
import { useQaWorkspace } from './QaWorkspaceProvider';
import {
  filterByCategories,
  groupMilestonesByMonth,
  groupMilestonesByPhase,
  isMilestoneOverdue,
  resolveMilestonePhase,
} from '@/lib/qa-tracker/v2Helpers';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export type TimelineFilter = 'All' | 'Overdue' | MilestoneStatus;

interface Props {
  todayIso: string;
  filter: TimelineFilter;
  onFilterChange: (f: TimelineFilter) => void;
}

export function TimelineSection({ todayIso, filter, onFilterChange }: Props) {
  const ws = useQaWorkspace();
  const confirm = useQaConfirm();
  const { milestones } = ws;
  const categoryApi = ws.categoryApi('milestones');
  const { setMilestoneStatus: onStatusChange, setMilestonePhase: onPhaseChange, deleteMilestone: onDelete } = ws.actions;
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<{ milestone: QaMilestone; returnFocusTo: HTMLElement | null } | null>(null);

  function openEdit(m: QaMilestone) {
    // Remember where to send focus on close. From a row's ⋯ menu the focused item is about to
    // unmount, so use that menu's trigger button (QaMenu renders trigger + menu as siblings).
    const active = document.activeElement as HTMLElement | null;
    const menu = active?.closest<HTMLElement>('[role="menu"]');
    const returnFocusTo = menu ? (menu.parentElement?.querySelector<HTMLElement>('button') ?? null) : active;
    setEditing({ milestone: m, returnFocusTo });
  }

  const [collapsedPhases, setCollapsedPhases] = useState<Record<string, boolean>>({});
  const cat = useCategoryFilter(categoryApi);
  const scoped = useMemo(() => filterByCategories(milestones, cat.selected), [milestones, cat.selected]);
  const filtersActive = search.trim() !== '' || cat.selected.length > 0 || filter !== 'All';
  function clearFilters() {
    setSearch('');
    cat.setSelected([]);
    onFilterChange('All');
  }

  const [msTitle, setMsTitle] = useState('');
  const [msPhase, setMsPhase] = useState<string>('Phase 1');
  const [msDate, setMsDate] = useState('');
  const [msOwner, setMsOwner] = useState('');

  const initial = useMemo(() => initialCalendarMonth(milestones), [milestones]);
  const [calMonth, setCalMonth] = useState<{
    year: number;
    month: number;
  } | null>(null);
  const currentMonth = calMonth ?? initial;
  const [selectedMsId, setSelectedMsId] = useState<string | null>(null);

  const counts = useMemo(
    () => ({
      All: scoped.length,
      Overdue: scoped.filter((m) => isMilestoneOverdue(m, todayIso)).length,
      'Not Started': scoped.filter((m) => m.status === 'Not Started').length,
      'In Progress': scoped.filter((m) => m.status === 'In Progress').length,
      Blocked: scoped.filter((m) => m.status === 'Blocked').length,
      Done: scoped.filter((m) => m.status === 'Done').length,
    }),
    [scoped, todayIso],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scoped.filter((m) => {
      if (filter === 'Overdue' && !isMilestoneOverdue(m, todayIso)) return false;
      if (filter !== 'All' && filter !== 'Overdue' && m.status !== filter) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.owner.toLowerCase().includes(q) ||
        m.targetDate.toLowerCase().includes(q) ||
        resolveMilestonePhase(m).toLowerCase().includes(q)
      );
    });
  }, [scoped, filter, search, todayIso]);

  const phaseGroups = useMemo(() => groupMilestonesByPhase(filtered), [filtered]);
  const phaseSuggestions = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const ph of [...MILESTONE_PHASES, ...milestones.map(resolveMilestonePhase)]) {
      const trimmed = ph.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(trimmed);
      }
    }
    return out;
  }, [milestones]);
  const visibleIds = useMemo(() => filtered.map((m) => m.id), [filtered]);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));

  function toggleOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleGroup(ids: string[]) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      const allIn = ids.length > 0 && ids.every((id) => next.has(id));
      for (const id of ids) {
        if (allIn) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  }

  async function handleBulkFinish() {
    const ids = [...selectedIds].filter((id) => milestones.some((m) => m.id === id));
    if (ids.length === 0) return;
    setBulkBusy(true);
    try {
      if (await ws.actions.bulkFinishMilestones(ids)) setSelectedIds(new Set());
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleBulkDelete() {
    const ids = [...selectedIds].filter((id) => milestones.some((m) => m.id === id));
    if (ids.length === 0) return;
    const ok = await confirm({
      title: `Move ${ids.length} ${ids.length === 1 ? 'milestone' : 'milestones'} to Trash?`,
      description: 'You can restore them anytime from the Trash tab.',
      confirmLabel: 'Move to Trash',
      tone: 'danger',
    });
    if (!ok) return;
    setBulkBusy(true);
    try {
      if (await ws.actions.bulkDeleteMilestones(ids)) setSelectedIds(new Set());
    } finally {
      setBulkBusy(false);
    }
  }
  const grid = useMemo(
    () => buildMonthGrid(currentMonth.year, currentMonth.month, filtered),
    [currentMonth.year, currentMonth.month, filtered],
  );
  const selectedMs = useMemo(() => milestones.find((m) => m.id === selectedMsId) ?? null, [milestones, selectedMsId]);

  const allCollapsed = phaseGroups.length > 0 && phaseGroups.every((g) => Boolean(collapsedPhases[g.phase]));

  function togglePhase(phase: string) {
    setCollapsedPhases((prev) => ({ ...prev, [phase]: !prev[phase] }));
  }

  function toggleAllPhases() {
    const next = !allCollapsed;
    const map: Record<string, boolean> = {};
    for (const g of phaseGroups) map[g.phase] = next;
    setCollapsedPhases(map);
  }

  const monthLabel = new Date(Date.UTC(currentMonth.year, currentMonth.month, 1)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  function stepMonth(delta: number) {
    const d = new Date(Date.UTC(currentMonth.year, currentMonth.month + delta, 1));
    setCalMonth({ year: d.getUTCFullYear(), month: d.getUTCMonth() });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!msTitle.trim()) return;
    const added = await ws.addMilestone({
      title: msTitle.trim(),
      phase: msPhase.trim() || 'General',
      targetDate: msDate.trim(),
      owner: msOwner.trim(),
    });
    if (!added) return; // the workspace showed the error; keep what was typed
    setMsTitle('');
    setMsDate('');
    setMsOwner('');
    setShowAdd(false);
  }

  const chipOrder: { key: TimelineFilter; label: string }[] = [
    { key: 'All', label: 'All' },
    { key: 'Overdue', label: 'Overdue' },
    { key: 'Not Started', label: 'Not started' },
    { key: 'In Progress', label: 'In progress' },
    { key: 'Blocked', label: 'Blocked' },
    { key: 'Done', label: 'Done' },
  ];

  // Status filter: inside the list box header in List view, in the toolbar in Calendar view.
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
      {/* Toolbar: category, search, view, add (status filter joins it only in Calendar view) */}
      <QaCategoryBar
        api={categoryApi}
        items={milestones}
        selected={cat.selected}
        onSelectedChange={cat.setSelected}
        filters={view === 'calendar' ? statusFilter : undefined}
        actions={
          <>
            <QaSearchInput id="qa-timeline-search" label="Search milestones" value={search} onChange={setSearch} />
            <div className={QA_VIEW_WRAP} role="group" aria-label="Timeline view">
              <button
                type="button"
                aria-pressed={view === 'list'}
                onClick={() => setView('list')}
                className={QA_VIEW_BTN(view === 'list')}
              >
                <List className="h-4 w-4" aria-hidden />
                List
              </button>
              <button
                type="button"
                aria-pressed={view === 'calendar'}
                onClick={() => setView('calendar')}
                className={QA_VIEW_BTN(view === 'calendar')}
              >
                <CalendarIcon className="h-4 w-4" aria-hidden />
                Calendar
              </button>
            </div>
            <button type="button" onClick={() => setShowAdd((v) => !v)} className={QA_BTN_PRIMARY_SM}>
              <Plus className="h-4 w-4" aria-hidden />
              Add milestone
            </button>
          </>
        }
      />

      {/* Collapsible add milestone panel */}
      {showAdd && (
        <form onSubmit={handleSubmit} className={`${QA_PANEL} relative z-20 grid grid-cols-1 gap-3 p-6 sm:grid-cols-12`}>
          <input
            value={msTitle}
            onChange={(e) => setMsTitle(e.target.value)}
            placeholder="Milestone title"
            className={`${QA_INPUT} sm:col-span-4`}
            required
          />
          <QaComboboxField
            ariaLabel="Milestone phase"
            value={msPhase}
            suggestions={phaseSuggestions}
            placeholder="Phase or group"
            onChange={setMsPhase}
            className="sm:col-span-2"
          />
          <input
            type="date"
            value={msDate}
            onChange={(e) => setMsDate(e.target.value)}
            className={`${QA_INPUT} sm:col-span-2`}
          />
          <input
            value={msOwner}
            onChange={(e) => setMsOwner(e.target.value)}
            placeholder="Responsible"
            className={`${QA_INPUT} sm:col-span-2`}
          />
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" className={`${QA_BTN_PRIMARY} flex-1`}>
              Save
            </button>
            <button type="button" onClick={() => setShowAdd(false)} className={QA_BTN_SECONDARY}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {view === 'list' && (
        <QaBulkBar
          selectedCount={selectedIds.size}
          visibleCount={visibleIds.length}
          allVisibleSelected={allVisibleSelected}
          finishLabel="Mark Done"
          busy={bulkBusy}
          onToggleSelectAll={() => toggleGroup(visibleIds)}
          onClear={() => setSelectedIds(new Set())}
          onFinish={() => void handleBulkFinish()}
          onDelete={() => void handleBulkDelete()}
        />
      )}

      {view === 'list' ? (
        <QaScrollBox
          count={phaseGroups.reduce((n, pg) => n + pg.items.length, 0)}
          noun={['milestone', 'milestones']}
          label="Milestone list"
          leading={statusFilter}
          actions={
            phaseGroups.length > 0 && (
              <button
                type="button"
                onClick={toggleAllPhases}
                className="inline-flex h-8 items-center rounded-md px-3 text-sm font-medium text-qa-link hover-fine:bg-qa-hov focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link"
              >
                {allCollapsed ? 'Expand all' : 'Collapse all'}
              </button>
            )
          }
        >
          {phaseGroups.length === 0 && (
            <QaFilteredEmpty
                message={filtersActive ? 'No milestones match these filters.' : 'No milestones yet.'}
                onClear={filtersActive ? clearFilters : undefined}
              />
          )}
          {phaseGroups.map((pg) => {
            const collapsed = Boolean(collapsedPhases[pg.phase]);
            const monthGroups = groupMilestonesByMonth(pg.items);
            return (
              <section key={pg.phase} className={`${QA_PANEL} overflow-hidden`}>
                <button
                  type="button"
                  aria-expanded={!collapsed}
                  onClick={() => togglePhase(pg.phase)}
                  className="flex min-h-[64px] w-full flex-wrap items-center justify-between gap-4 px-6 py-4 text-left transition-colors hover-fine:bg-qa-rowh focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-qa-link"
                >
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-qa-s2 text-qa-ink2">
                      {collapsed ? (
                        <ChevronRight className="h-4 w-4" aria-hidden />
                      ) : (
                        <ChevronDown className="h-4 w-4" aria-hidden />
                      )}
                    </span>
                    <div>
                      <h3 className="text-lg font-bold tracking-tight text-qa-ink">{pg.phase}</h3>
                      <p className="text-sm text-qa-ink3 tabular-nums">
                        {pg.doneCount} of {pg.totalCount} milestones done
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="hidden h-2 w-28 overflow-hidden rounded-full bg-qa-track sm:block">
                      <div className="h-full rounded-full bg-qa-accent" style={{ width: `${pg.pct}%` }} />
                    </div>
                    <span className="text-sm font-semibold tabular-nums text-qa-ink">{pg.pct}%</span>
                  </div>
                </button>

                {!collapsed && (
                  <div className="px-4 pb-5 sm:px-6">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[820px] text-left text-sm">
                        <thead>
                          <tr className="text-sm font-medium text-qa-ink3">
                            <th className="w-10 px-3 py-3">
                              <input
                                type="checkbox"
                                aria-label={`Select all milestones in ${pg.phase}`}
                                checked={pg.items.length > 0 && pg.items.every((m) => selectedIds.has(m.id))}
                                onChange={() => toggleGroup(pg.items.map((m) => m.id))}
                                className="h-4 w-4 cursor-pointer rounded border-hair accent-qa-accent"
                              />
                            </th>
                            <th className="px-4 py-3">Milestone</th>
                            <th className="px-4 py-3">Responsible</th>
                            <th className="px-4 py-3">Target date</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="w-16 px-4 py-3 text-right">
                              <span className="sr-only">Actions</span>
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {monthGroups.map((group) => (
                            <MonthGroupRows
                              key={`${pg.phase}-${group.key}`}
                              label={group.label}
                              doneCount={group.doneCount}
                              totalCount={group.totalCount}
                              items={group.items}
                              selectedIds={selectedIds}
                              onToggleSelect={toggleOne}
                              currentPhase={pg.phase}
                              phaseOptions={phaseSuggestions}
                              todayIso={todayIso}
                              categoryApi={categoryApi}
                              onEdit={openEdit}
                              onStatusChange={onStatusChange}
                              onPhaseChange={onPhaseChange}
                              onDelete={onDelete}
                            />
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </QaScrollBox>
      ) : (
        <div className="space-y-4">
          <div className={`${QA_PANEL} overflow-hidden p-5`}>
            <div className="mb-4 flex items-center justify-between">
              <button type="button" onClick={() => stepMonth(-1)} className={QA_BTN_ICON} aria-label="Previous month">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-3">
                <h3 className="text-base font-semibold text-qa-ink">{monthLabel}</h3>
                <button
                  type="button"
                  onClick={() => setCalMonth(initial)}
                  className="text-sm font-medium text-qa-link hover-fine:underline"
                >
                  Jump to start
                </button>
              </div>
              <button type="button" onClick={() => stepMonth(1)} className={QA_BTN_ICON} aria-label="Next month">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-2 pb-2">
              {WEEKDAYS.map((d) => (
                <div key={d} className="px-2 text-center text-sm font-medium text-qa-ink3">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2">
              {grid.map((cell, i) => (
                <div
                  key={cell.isoDate || `pad-${i}`}
                  className={`min-h-[96px] rounded-lg p-2 ${cell.day === null ? 'bg-qa-bg/40' : 'bg-qa-s2'}`}
                >
                  {cell.day !== null && (
                    <>
                      <span className="block text-xs font-medium tabular-nums text-qa-ink3">{cell.day}</span>
                      <div className="mt-1.5 space-y-1">
                        {cell.milestones.map((ms) => {
                          const tone = QA_STATUS_PILL(ms.status);
                          return (
                            <button
                              key={ms.id}
                              type="button"
                              onClick={() => setSelectedMsId(ms.id)}
                              className="flex w-full items-center gap-1.5 truncate rounded-md bg-qa-s1 px-2 py-1 text-left text-xs font-medium text-qa-ink transition-colors hover-fine:bg-qa-hov"
                              title={`${ms.title} (${ms.status})`}
                            >
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: tone.dot }}
                                aria-hidden
                              />
                              <span className="truncate">{ms.title}</span>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>

          {selectedMs && (
            <div className={`${QA_PANEL} flex flex-wrap items-center justify-between gap-4 p-5`}>
              <div>
                <p className="text-sm text-qa-ink3">
                  {resolveMilestonePhase(selectedMs)} · {formatDisplayDate(selectedMs.targetDate)}
                  {selectedMs.owner ? ` · ${selectedMs.owner}` : ''}
                </p>
                <p className="mt-0.5 text-base font-semibold text-qa-ink">{selectedMs.title}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => openEdit(selectedMs)} className={QA_BTN_SECONDARY}>
                  <Pencil className="h-3.5 w-3.5" aria-hidden />
                  Edit
                </button>
                <StatusMenu status={selectedMs.status} onSelect={(st) => void onStatusChange(selectedMs.id, st)} />
                <button type="button" onClick={() => setSelectedMsId(null)} className={QA_BTN_SECONDARY}>
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {editing && (
        <EditMilestoneModal
          key={editing.milestone.id}
          milestone={editing.milestone}
          phaseSuggestions={phaseSuggestions}
          returnFocusTo={editing.returnFocusTo}
          onSave={async (patch) => {
            // A false result keeps the dialog open; the workspace already showed the error toast.
            if (!(await ws.actions.updateMilestone(editing.milestone.id, patch))) throw new Error('Not saved.');
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function StatusMenu({ status, onSelect }: { status: MilestoneStatus; onSelect: (next: MilestoneStatus) => void }) {
  const tone = QA_STATUS_PILL(status);
  return (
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
          <span>{status}</span>
          <ChevronDown className="h-3.5 w-3.5 opacity-70" aria-hidden />
        </button>
      )}
    >
      {(close) => (
        <div className="space-y-0.5">
          {MILESTONE_STATUSES.map((st) => {
            const stTone = QA_STATUS_PILL(st);
            return (
              <button
                key={st}
                type="button"
                role="menuitem"
                onClick={() => {
                  onSelect(st);
                  close();
                }}
                className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-medium text-qa-ink transition-colors hover-fine:bg-qa-hov"
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: stTone.dot }} aria-hidden />
                <span>{st}</span>
              </button>
            );
          })}
        </div>
      )}
    </QaMenu>
  );
}

function MonthGroupRows({
  label,
  doneCount,
  totalCount,
  items,
  selectedIds,
  onToggleSelect,
  currentPhase,
  phaseOptions,
  todayIso,
  categoryApi,
  onEdit,
  onStatusChange,
  onPhaseChange,
  onDelete,
}: {
  label: string;
  doneCount: number;
  totalCount: number;
  items: QaMilestone[];
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  currentPhase: string;
  phaseOptions: readonly string[];
  todayIso: string;
  categoryApi: CategoryApi;
  onEdit: (m: QaMilestone) => void;
  onStatusChange: (id: string, st: MilestoneStatus) => Promise<boolean>;
  onPhaseChange: (id: string, phase: string) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
}) {
  const confirm = useQaConfirm();
  return (
    <>
      <tr>
        <td colSpan={6} className="pt-3 pb-2">
          <div className="flex items-center justify-between rounded-lg bg-qa-s2 px-4 py-2.5 text-sm font-semibold text-qa-ink tabular-nums">
            <span>
              {label} ·{' '}
              <span className="font-normal text-qa-ink3">
                {doneCount} of {totalCount} done
              </span>
            </span>
          </div>
        </td>
      </tr>
      {items.map((m) => {
        const overdue = isMilestoneOverdue(m, todayIso);
        const checked = selectedIds.has(m.id);
        return (
          <tr
            key={m.id}
            className={`border-b border-qa-track/60 transition-colors hover-fine:bg-qa-rowh last:border-b-0 ${checked ? 'bg-qa-s2/60' : ''}`}
          >
            <td className="px-3 py-3.5 align-top">
              <input
                type="checkbox"
                aria-label={`Select milestone ${m.title}`}
                checked={checked}
                onChange={() => onToggleSelect(m.id)}
                className="mt-0.5 h-4 w-4 cursor-pointer rounded border-hair accent-qa-accent"
              />
            </td>
            <td className="px-4 py-3.5 font-medium text-qa-ink">
              <div>{m.title}</div>
              {m.notes && (
                <p className="mt-0.5 max-w-prose whitespace-pre-line text-xs font-normal text-qa-ink3 [overflow-wrap:anywhere]">
                  {m.notes}
                </p>
              )}
              <div className="mt-1.5">
                <QaCategoryPicker api={categoryApi} itemId={m.id} itemLabel={m.title} value={m.categoryIds} />
              </div>
            </td>
            <td className="px-4 py-3.5 text-qa-ink3">{m.owner || 'Unassigned'}</td>
            <td className="px-4 py-3.5 tabular-nums">
              <div className="text-qa-ink2">{formatDisplayDate(m.targetDate)}</div>
              {m.status === 'Done' ? (
                <div className="text-xs text-qa-ink3">Completed</div>
              ) : overdue ? (
                <div className="text-xs font-semibold text-qa-red-t">Overdue</div>
              ) : null}
            </td>
            <td className="px-4 py-3.5">
              <StatusMenu status={m.status} onSelect={(st) => void onStatusChange(m.id, st)} />
            </td>
            <td className="px-4 py-3.5 text-right">
              <div className="inline-flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  aria-label={`Edit ${m.title}`}
                  title="Edit milestone"
                  onClick={() => onEdit(m)}
                  className={QA_BTN_ICON}
                >
                  <Pencil className="h-4 w-4" aria-hidden />
                </button>
                <QaMenu
                  widthClass="w-48"
                  trigger={({ open, toggle, ref }) => (
                    <button
                      ref={ref}
                      type="button"
                      aria-label={`Actions for ${m.title}`}
                      data-ms-actions={m.id}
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
                        close();
                        onEdit(m);
                      }}
                      className="flex min-h-[40px] w-full items-center gap-2 rounded-md px-3 text-left text-sm font-medium text-qa-ink hover-fine:bg-qa-hov"
                    >
                      <Pencil className="h-3.5 w-3.5 text-qa-ink3" aria-hidden />
                      Edit milestone
                    </button>
                    {phaseOptions.filter((ph) => ph !== currentPhase).map((ph) => (
                      <button
                        key={ph}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          void onPhaseChange(m.id, ph);
                          close();
                        }}
                        className="flex min-h-[40px] w-full items-center rounded-xl px-3 text-left text-sm font-medium text-qa-ink hover-fine:bg-qa-hov"
                      >
                        Move to {ph}
                      </button>
                    ))}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        close();
                        void confirm({
                          title: `Move milestone "${m.title}" to Trash?`,
                          description: 'You can restore it anytime from the Trash tab.',
                          confirmLabel: 'Move to Trash',
                          tone: 'danger',
                        }).then((ok) => {
                          if (ok) void onDelete(m.id);
                        });
                      }}
                      className="flex min-h-[40px] w-full items-center rounded-xl px-3 text-left text-sm font-medium text-qa-red-t hover-fine:bg-qa-red-b"
                    >
                      Delete milestone
                    </button>
                  </div>
                )}
              </QaMenu>
              </div>
            </td>
          </tr>
        );
      })}
    </>
  );
}
