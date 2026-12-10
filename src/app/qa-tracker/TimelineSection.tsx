'use client';

import { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  List,
  MoreHorizontal,
  Plus,
  Search,
} from 'lucide-react';
import { QaMenu } from '@/components/qa/QaMenu';
import {
  QA_BTN_ICON,
  QA_BTN_PRIMARY,
  QA_BTN_SECONDARY,
  QA_CHIP,
  QA_INPUT,
  QA_PANEL,
  QA_STATUS_PILL,
} from '@/components/qa/styles';
import { buildMonthGrid, formatDisplayDate, initialCalendarMonth } from '@/lib/qa-tracker/calendar';
import {
  MILESTONE_PHASES,
  MILESTONE_STATUSES,
  type MilestoneStatus,
  type QaMilestone,
} from '@/lib/qa-tracker/types';
import {
  groupMilestonesByMonth,
  groupMilestonesByPhase,
  isMilestoneOverdue,
  resolveMilestonePhase,
} from '@/lib/qa-tracker/v2Helpers';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export type TimelineFilter = 'All' | 'Overdue' | MilestoneStatus;

interface Props {
  milestones: QaMilestone[];
  todayIso: string;
  filter: TimelineFilter;
  onFilterChange: (f: TimelineFilter) => void;
  onAdd: (input: { title: string; phase: string; targetDate: string; owner: string }) => Promise<void>;
  onStatusChange: (milestoneId: string, status: MilestoneStatus) => Promise<void>;
  onPhaseChange: (milestoneId: string, phase: string) => Promise<void>;
  onDelete: (milestoneId: string) => Promise<void>;
}

export function TimelineSection({
  milestones,
  todayIso,
  filter,
  onFilterChange,
  onAdd,
  onStatusChange,
  onPhaseChange,
  onDelete,
}: Props) {
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [collapsedPhases, setCollapsedPhases] = useState<Record<string, boolean>>({});

  const [msTitle, setMsTitle] = useState('');
  const [msPhase, setMsPhase] = useState<string>('Phase 1');
  const [msDate, setMsDate] = useState('');
  const [msOwner, setMsOwner] = useState('');

  const initial = useMemo(() => initialCalendarMonth(milestones), [milestones]);
  const [calMonth, setCalMonth] = useState<{ year: number; month: number } | null>(null);
  const currentMonth = calMonth ?? initial;
  const [selectedMsId, setSelectedMsId] = useState<string | null>(null);

  const counts = useMemo(
    () => ({
      All: milestones.length,
      Overdue: milestones.filter((m) => isMilestoneOverdue(m, todayIso)).length,
      'Not Started': milestones.filter((m) => m.status === 'Not Started').length,
      'In Progress': milestones.filter((m) => m.status === 'In Progress').length,
      Blocked: milestones.filter((m) => m.status === 'Blocked').length,
      Done: milestones.filter((m) => m.status === 'Done').length,
    }),
    [milestones, todayIso],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return milestones.filter((m) => {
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
  }, [milestones, filter, search, todayIso]);

  const phaseGroups = useMemo(() => groupMilestonesByPhase(filtered), [filtered]);
  const grid = useMemo(
    () => buildMonthGrid(currentMonth.year, currentMonth.month, filtered),
    [currentMonth.year, currentMonth.month, filtered],
  );
  const selectedMs = useMemo(
    () => milestones.find((m) => m.id === selectedMsId) ?? null,
    [milestones, selectedMsId],
  );

  const allCollapsed =
    phaseGroups.length > 0 && phaseGroups.every((g) => Boolean(collapsedPhases[g.phase]));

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
    await onAdd({ title: msTitle.trim(), phase: msPhase, targetDate: msDate.trim(), owner: msOwner.trim() });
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

  return (
    <div className="qa-stagger space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {chipOrder.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => onFilterChange(key)}
              className={QA_CHIP(filter === key)}
            >
              <span>{label}</span>
              <span className="opacity-70">{counts[key]}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-52 sm:w-60">
            <label htmlFor="qa-timeline-search" className="sr-only">
              Search milestones
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-qa-ink4"
              aria-hidden
            />
            <input
              id="qa-timeline-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search milestones"
              className={`${QA_INPUT} pl-10`}
            />
          </div>

          {view === 'list' && phaseGroups.length > 0 && (
            <button type="button" onClick={toggleAllPhases} className={QA_BTN_SECONDARY}>
              {allCollapsed ? 'Expand all' : 'Collapse all'}
            </button>
          )}

          <div className="inline-flex rounded-full bg-qa-s3 p-1" role="group" aria-label="Timeline view">
            <button
              type="button"
              onClick={() => setView('list')}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors duration-150 ${
                view === 'list' ? 'bg-qa-seg text-qa-ink' : 'text-qa-ink3 hover-fine:text-qa-ink'
              }`}
            >
              <List className="h-4 w-4" aria-hidden />
              List
            </button>
            <button
              type="button"
              onClick={() => setView('calendar')}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors duration-150 ${
                view === 'calendar' ? 'bg-qa-seg text-qa-ink' : 'text-qa-ink3 hover-fine:text-qa-ink'
              }`}
            >
              <CalendarIcon className="h-4 w-4" aria-hidden />
              Calendar
            </button>
          </div>

          <button type="button" onClick={() => setShowAdd((v) => !v)} className={QA_BTN_PRIMARY}>
            <Plus className="h-4 w-4" aria-hidden />
            Add milestone
          </button>
        </div>
      </div>

      {/* Collapsible add milestone panel */}
      {showAdd && (
        <form onSubmit={handleSubmit} className={`${QA_PANEL} grid grid-cols-1 gap-3 p-6 sm:grid-cols-12`}>
          <input
            value={msTitle}
            onChange={(e) => setMsTitle(e.target.value)}
            placeholder="Milestone title"
            className={`${QA_INPUT} sm:col-span-4`}
            required
          />
          <select
            aria-label="Milestone phase"
            value={msPhase}
            onChange={(e) => setMsPhase(e.target.value)}
            className={`${QA_INPUT} sm:col-span-2`}
          >
            {MILESTONE_PHASES.map((ph) => (
              <option key={ph} value={ph}>
                {ph}
              </option>
            ))}
          </select>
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

      {view === 'list' ? (
        phaseGroups.length === 0 ? (
          <div className={`${QA_PANEL} p-12 text-center text-sm text-qa-ink3`}>
            No milestones match this filter.
          </div>
        ) : (
          <div className="space-y-4">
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
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-qa-s2 text-qa-ink2">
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
                        <div className="h-full rounded-full bg-[#2563eb]" style={{ width: `${pg.pct}%` }} />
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
                                currentPhase={pg.phase}
                                todayIso={todayIso}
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
          </div>
        )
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
                  className={`min-h-[96px] rounded-[14px] p-2 ${cell.day === null ? 'bg-qa-bg/40' : 'bg-qa-s2'}`}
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
                              className="flex w-full items-center gap-1.5 truncate rounded-full bg-qa-s1 px-2 py-1 text-left text-xs font-medium text-qa-ink transition-colors hover-fine:bg-qa-hov"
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
              <div className="flex items-center gap-2">
                <StatusMenu
                  status={selectedMs.status}
                  onSelect={(st) => void onStatusChange(selectedMs.id, st)}
                />
                <button type="button" onClick={() => setSelectedMsId(null)} className={QA_BTN_SECONDARY}>
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function StatusMenu({
  status,
  onSelect,
}: {
  status: MilestoneStatus;
  onSelect: (next: MilestoneStatus) => void;
}) {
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
  currentPhase,
  todayIso,
  onStatusChange,
  onPhaseChange,
  onDelete,
}: {
  label: string;
  doneCount: number;
  totalCount: number;
  items: QaMilestone[];
  currentPhase: string;
  todayIso: string;
  onStatusChange: (id: string, st: MilestoneStatus) => Promise<void>;
  onPhaseChange: (id: string, phase: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  return (
    <>
      <tr>
        <td colSpan={5} className="pt-3 pb-2">
          <div className="flex items-center justify-between rounded-[14px] bg-qa-s2 px-4 py-2.5 text-sm font-semibold text-qa-ink tabular-nums">
            <span>
              {label} · <span className="font-normal text-qa-ink3">{doneCount} of {totalCount} done</span>
            </span>
          </div>
        </td>
      </tr>
      {items.map((m) => {
        const overdue = isMilestoneOverdue(m, todayIso);
        return (
          <tr key={m.id} className="border-b border-qa-track/60 transition-colors hover-fine:bg-qa-rowh last:border-b-0">
            <td className="px-4 py-3.5 font-medium text-qa-ink">{m.title}</td>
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
              <QaMenu
                widthClass="w-48"
                trigger={({ open, toggle, ref }) => (
                  <button
                    ref={ref}
                    type="button"
                    aria-label={`Actions for ${m.title}`}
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
                    {MILESTONE_PHASES.filter((ph) => ph !== currentPhase).map((ph) => (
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
                        if (window.confirm(`Delete milestone "${m.title}"?`)) {
                          void onDelete(m.id);
                        }
                      }}
                      className="flex min-h-[40px] w-full items-center rounded-xl px-3 text-left text-sm font-medium text-qa-red-t hover-fine:bg-qa-red-b"
                    >
                      Delete milestone
                    </button>
                  </div>
                )}
              </QaMenu>
            </td>
          </tr>
        );
      })}
    </>
  );
}
