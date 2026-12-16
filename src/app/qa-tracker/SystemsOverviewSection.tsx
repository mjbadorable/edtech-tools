'use client';

import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, ExternalLink, Plus, Search, ShieldAlert, X } from 'lucide-react';
import { QA_BTN_PRIMARY, QA_BTN_TERTIARY, QA_PANEL, QA_TILE } from '@/components/qa/styles';
import type { SystemPhase } from '@/lib/qa-tracker/types';
import type { SystemPortfolioSummary } from '@/lib/qa-tracker/v2Helpers';

type PhaseFilter = 'All' | SystemPhase;

const PHASE_LABELS: Record<SystemPhase, string> = {
  Planning: 'Planning',
  'On Hold': 'Development',
  'In QA': 'In QA',
  UAT: 'UAT',
  'Signed Off': 'Released',
};

const PHASE_FILTERS: { value: PhaseFilter; label: string }[] = [
  { value: 'All', label: 'All' },
  { value: 'Planning', label: 'Planning' },
  { value: 'On Hold', label: 'Development' },
  { value: 'In QA', label: 'In QA' },
  { value: 'UAT', label: 'UAT' },
  { value: 'Signed Off', label: 'Released' },
];

export interface SystemsOverviewSectionProps {
  summaries: SystemPortfolioSummary[];
  activeSystemId: string | null;
  onOpenSystem: (systemId: string) => void;
  onNewSystem: () => void;
}

export function SystemsOverviewSection({
  summaries,
  activeSystemId,
  onOpenSystem,
  onNewSystem,
}: SystemsOverviewSectionProps) {
  const [search, setSearch] = useState('');
  const [phaseFilter, setPhaseFilter] = useState<PhaseFilter>('All');

  const portfolioStats = useMemo(() => {
    let readyOrReleased = 0;
    let totalCritHigh = 0;
    let totalPassed = 0;
    let totalCases = 0;
    for (const s of summaries) {
      if (s.release.ready || s.release.qaGatesMet) readyOrReleased++;
      totalCritHigh += s.metrics.openBugs.critical + s.metrics.openBugs.high;
      totalPassed += s.metrics.testCounts.pass;
      totalCases += s.metrics.testCounts.total;
    }
    const overallPassRate = totalCases === 0 ? null : Math.round((totalPassed / totalCases) * 100);
    return { readyOrReleased, totalCritHigh, totalPassed, totalCases, overallPassRate };
  }, [summaries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return summaries.filter(({ system }) => {
      if (phaseFilter !== 'All' && system.phase !== phaseFilter) return false;
      if (!q) return true;
      return (
        system.name.toLowerCase().includes(q) ||
        system.code.toLowerCase().includes(q) ||
        system.owner.toLowerCase().includes(q) ||
        system.version.toLowerCase().includes(q)
      );
    });
  }, [summaries, phaseFilter, search]);

  const hasFilters = phaseFilter !== 'All' || search.trim() !== '';

  return (
    <div className="space-y-6">
      {/* Portfolio KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className={`${QA_PANEL} space-y-1 p-5`}>
          <p className="text-xs font-medium text-qa-ink3">Registered systems</p>
          <p className="text-3xl font-bold tabular-nums text-qa-ink">{summaries.length}</p>
          <p className="text-xs text-qa-ink3">Tracked in this QA workspace</p>
        </div>

        <div className={`${QA_PANEL} space-y-1 p-5`}>
          <p className="text-xs font-medium text-qa-ink3">Ready for UAT / Released</p>
          <p className="text-3xl font-bold tabular-nums text-qa-ink">
            {portfolioStats.readyOrReleased}
            <span className="text-lg font-medium text-qa-ink3">/{summaries.length}</span>
          </p>
          <p className="text-xs text-qa-ink3">All 3 QA entry gates met</p>
        </div>

        <div className={`${QA_PANEL} space-y-1 p-5`}>
          <p className="text-xs font-medium text-qa-ink3">Open Critical &amp; High bugs</p>
          <p
            className={`text-3xl font-bold tabular-nums ${
              portfolioStats.totalCritHigh > 0 ? 'text-qa-red-t' : 'text-qa-green-t'
            }`}
          >
            {portfolioStats.totalCritHigh}
          </p>
          <p className="text-xs text-qa-ink3">
            {portfolioStats.totalCritHigh === 0 ? 'No release-blocking defects' : 'Requires triage before UAT'}
          </p>
        </div>

        <div className={`${QA_PANEL} space-y-1 p-5`}>
          <p className="text-xs font-medium text-qa-ink3">Portfolio pass rate</p>
          <p className="text-3xl font-bold tabular-nums text-qa-ink">
            {portfolioStats.overallPassRate === null ? '0%' : `${portfolioStats.overallPassRate}%`}
          </p>
          <p className="text-xs text-qa-ink3 tabular-nums">
            {portfolioStats.totalPassed} of {portfolioStats.totalCases} test cases passed
          </p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-qa-ink4" aria-hidden />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search systems"
              aria-label="Search systems"
              className="min-h-[40px] w-56 rounded-md border border-hair bg-qa-s1 pl-9 pr-8 text-sm text-qa-ink placeholder:text-qa-ink4 focus:border-qa-link focus:outline-none sm:w-64"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2 inline-flex h-6 w-6 items-center justify-center rounded text-qa-ink3 hover-fine:text-qa-ink"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            )}
          </div>

          <div
            className="inline-flex flex-wrap items-center gap-1 rounded-md border border-hair bg-qa-s1 p-1"
            role="group"
            aria-label="Filter systems by phase"
          >
            {PHASE_FILTERS.map((opt) => {
              const active = phaseFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPhaseFilter(opt.value)}
                  className={`inline-flex min-h-[36px] items-center rounded-md px-3 text-xs font-medium transition-colors ${
                    active ? 'bg-qa-ink text-qa-bg' : 'text-qa-ink3 hover-fine:text-qa-ink'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <button type="button" onClick={onNewSystem} className={QA_BTN_PRIMARY}>
          <Plus className="h-4 w-4" aria-hidden />
          New system
        </button>
      </div>

      {/* System Cards Grid */}
      {filtered.length === 0 ? (
        <div className={`${QA_PANEL} flex flex-col items-center justify-center gap-3 py-12 text-center`}>
          <p className="text-sm text-qa-ink3">
            {hasFilters ? 'No systems match your filter.' : 'No systems registered yet.'}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setPhaseFilter('All');
              }}
              className={QA_BTN_TERTIARY}
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map(({ system, metrics, release, meetingCount }) => {
            const critHigh = metrics.openBugs.critical + metrics.openBugs.high;
            const isCurrent = system.id === activeSystemId;
            const passPct = metrics.passRatePct ?? 0;
            const msPct = metrics.milestoneCounts.pct ?? 0;

            return (
              <article
                key={system.id}
                className={`${QA_PANEL} flex flex-col justify-between gap-5 p-6 transition-colors ${
                  isCurrent ? 'ring-1 ring-qa-link/50' : ''
                }`}
              >
                <div className="space-y-3">
                  {/* Top Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-qa-s2 px-2 py-0.5 font-mono text-xs font-semibold text-qa-ink">
                        {system.code}
                      </span>
                      <span className="rounded bg-qa-s3b px-2 py-0.5 text-xs font-medium text-qa-ink2">
                        {PHASE_LABELS[system.phase]}
                      </span>
                      {system.version && (
                        <span className="font-mono text-xs text-qa-ink4">{system.version}</span>
                      )}
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-semibold ${
                        release.ready || release.qaGatesMet
                          ? 'bg-qa-green-b text-qa-green-t'
                          : critHigh > 0
                            ? 'bg-qa-red-b text-qa-red-t'
                            : 'bg-qa-amber-b text-qa-amber-t'
                      }`}
                    >
                      {release.ready ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                          Signed off
                        </>
                      ) : release.qaGatesMet ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                          {system.phase === 'UAT' ? 'UAT ready' : 'Ready for UAT'}
                        </>
                      ) : (
                        <>
                          <ShieldAlert className="h-3.5 w-3.5" aria-hidden />
                          {release.metCount}/4 gates
                        </>
                      )}
                    </span>
                  </div>

                  {/* Title & Meta */}
                  <div>
                    <h3 className="text-lg font-bold tracking-tight text-qa-ink">{system.name}</h3>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-qa-ink3">
                      <span>Owner: {system.owner || 'EdTech'}</span>
                      <span>·</span>
                      <span>
                        {meetingCount} {meetingCount === 1 ? 'minute' : 'minutes'}
                      </span>
                      {system.environmentUrl && /^https?:\/\//i.test(system.environmentUrl) && (
                        <>
                          <span>·</span>
                          <a
                            href={system.environmentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-qa-link hover-fine:underline"
                          >
                            Environment
                            <ExternalLink className="h-3 w-3" aria-hidden />
                          </a>
                        </>
                      )}
                    </div>
                  </div>

                  {/* 3 Compact Metric Tiles */}
                  <div className="grid grid-cols-3 gap-2.5 pt-1">
                    <div className={`${QA_TILE} space-y-1.5 p-3`}>
                      <p className="text-xs text-qa-ink3">Pass rate</p>
                      <p className="text-lg font-bold tabular-nums text-qa-ink">{passPct}%</p>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-qa-track">
                        <div className="h-full rounded-full bg-[#10b981]" style={{ width: `${passPct}%` }} />
                      </div>
                      <p className="text-xs text-qa-ink4 tabular-nums">
                        {metrics.testCounts.pass}/{metrics.testCounts.total}
                      </p>
                    </div>

                    <div className={`${QA_TILE} space-y-1.5 p-3`}>
                      <p className="text-xs text-qa-ink3">Milestones</p>
                      <p className="text-lg font-bold tabular-nums text-qa-ink">{msPct}%</p>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-qa-track">
                        <div className="h-full rounded-full bg-qa-accent" style={{ width: `${msPct}%` }} />
                      </div>
                      <p className="text-xs text-qa-ink4 tabular-nums">
                        {metrics.milestoneCounts.done}/{metrics.milestoneCounts.total}
                      </p>
                    </div>

                    <div className={`${QA_TILE} space-y-1.5 p-3`}>
                      <p className="text-xs text-qa-ink3">Open bugs</p>
                      <p
                        className={`text-lg font-bold tabular-nums ${
                          critHigh > 0 ? 'text-qa-red-t' : 'text-qa-ink'
                        }`}
                      >
                        {release.unresolvedCount}
                      </p>
                      <p className="text-xs text-qa-ink4 tabular-nums">
                        {critHigh > 0 ? `${critHigh} crit/high` : '0 crit/high'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Card Footer */}
                <div className="flex items-center justify-between border-t border-hair pt-4">
                  <span className="text-xs text-qa-ink3">
                    {isCurrent ? 'Currently selected' : release.headline}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenSystem(system.id)}
                    className={QA_BTN_TERTIARY}
                  >
                    <span>Open workspace</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
