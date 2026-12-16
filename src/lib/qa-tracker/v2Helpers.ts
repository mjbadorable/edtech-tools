import { formatDisplayDate, parseIsoDate } from './calendar';
import { computeSystemMetrics } from './metrics';
import type { BugStatus, QaBug, QaMeeting, QaMilestone, QaSystem, QaSystemMetrics, QaTestCase, QaWorkspaceSnapshot, SystemPhase } from './types';

export const QA_PASS_RATE_GATE = 0.95;

export interface ReleaseGate {
  id: 'pass-rate' | 'milestones' | 'bugs' | 'uat-signoff';
  title: string;
  reason: string;
  value: string;
  state: 'met' | 'failed' | 'neutral';
  actionLabel?: string;
  targetTab?: 'timeline' | 'cases' | 'bugs';
  targetFilter?: string;
}

export interface NextStageAction {
  label: string;
  targetPhase: SystemPhase;
  canAdvance: boolean;
  confirmTitle: string;
  confirmDescription: string;
}

export interface ReleaseGatesSummary {
  ready: boolean;
  qaGatesMet: boolean;
  metCount: number;
  headline: string;
  subtitle: string;
  nextStage: NextStageAction | null;
  gates: ReleaseGate[];
  unresolvedCount: number;
  openCount: number;
  inProgressCount: number;
  retestCount: number;
  closedCount: number;
  overdueCount: number;
  oldestOverdue: QaMilestone | null;
}

export function isMilestoneOverdue(m: Pick<QaMilestone, 'status' | 'targetDate'>, todayIso: string): boolean {
  if (m.status === 'Done') return false;
  if (!parseIsoDate(m.targetDate)) return false;
  return m.targetDate.trim() < todayIso;
}

export function computeReleaseGates(
  system: Pick<QaSystem, 'phase'>,
  milestones: QaMilestone[],
  testCases: QaTestCase[],
  bugs: QaBug[],
  todayIso: string = new Date().toISOString().slice(0, 10),
): ReleaseGatesSummary {
  const metrics = computeSystemMetrics(milestones, testCases, bugs);
  const overdue = milestones
    .filter((m) => isMilestoneOverdue(m, todayIso))
    .sort((a, b) => a.targetDate.localeCompare(b.targetDate));
  const oldestOverdue = overdue[0] ?? null;

  const openCount = bugs.filter((b) => b.status === 'Open').length;
  const inProgressCount = bugs.filter((b) => b.status === 'In Progress').length;
  const retestCount = bugs.filter((b) => b.status === 'Retest').length;
  const closedCount = bugs.filter((b) => b.status === 'Closed').length;
  const unresolvedCount = openCount + inProgressCount + retestCount;

  const passRatio = metrics.testCounts.total === 0 ? 0 : metrics.testCounts.pass / metrics.testCounts.total;
  const passMet = metrics.testCounts.total > 0 && passRatio >= QA_PASS_RATE_GATE;

  const milestonesMet = milestones.length > 0 && metrics.milestoneCounts.done === milestones.length;
  const critHigh = metrics.openBugs.critical + metrics.openBugs.high;
  const bugsMet = critHigh === 0;
  const qaGatesMet = passMet && milestonesMet && bugsMet;
  const uatMet = system.phase === 'Signed Off';
  const inUat = system.phase === 'UAT';

  const gates: ReleaseGate[] = [
    {
      id: 'pass-rate',
      title: 'Test pass rate >= 95%',
      reason:
        metrics.testCounts.total === 0
          ? 'No test cases added yet.'
          : `${metrics.testCounts.pass} of ${metrics.testCounts.total} passed. ${metrics.testCounts.pending} not run.`,
      value: metrics.passRatePct === null ? '0%' : `${metrics.passRatePct}%`,
      state: passMet ? 'met' : 'failed',
      actionLabel: passMet ? undefined : 'Run tests',
      targetTab: 'cases',
      targetFilter: 'Pending',
    },
    {
      id: 'milestones',
      title: 'All milestones done',
      reason: milestonesMet
        ? 'Every milestone is completed.'
        : oldestOverdue
          ? `Oldest overdue: ${oldestOverdue.title} (${formatDisplayDate(oldestOverdue.targetDate)}).`
          : `${milestones.length - metrics.milestoneCounts.done} remaining.`,
      value: `${metrics.milestoneCounts.done}/${metrics.milestoneCounts.total}`,
      state: milestonesMet ? 'met' : 'failed',
      actionLabel: milestonesMet ? undefined : overdue.length > 0 ? 'See overdue' : 'View timeline',
      targetTab: 'timeline',
      targetFilter: overdue.length > 0 ? 'Overdue' : 'Not Started',
    },
    {
      id: 'bugs',
      title: 'No open critical or high bugs',
      reason:
        critHigh === 0
          ? unresolvedCount === 0
            ? 'No unresolved defects.'
            : `${unresolvedCount} unresolved, all medium or lower.`
          : `${metrics.openBugs.critical} critical and ${metrics.openBugs.high} high unresolved.`,
      value: String(critHigh),
      state: bugsMet ? 'met' : 'failed',
      actionLabel: unresolvedCount > 0 ? 'Triage bugs' : undefined,
      targetTab: 'bugs',
      targetFilter: 'Unresolved',
    },
    {
      id: 'uat-signoff',
      title: 'UAT sign-off received',
      reason: uatMet
        ? 'System is signed off for release.'
        : inUat
          ? 'In UAT — export the Sign-Off PDF and click Approve UAT & Release once approved.'
          : qaGatesMet
            ? 'All QA entry gates are met. Proceed to UAT to begin stakeholder sign-off.'
            : 'Complete the 3 QA gates above before entering UAT.',
      value: uatMet ? 'Done' : inUat ? 'In UAT' : 'Pending',
      state: uatMet ? 'met' : 'neutral',
    },
  ];

  const metCount = gates.filter((g) => g.state === 'met').length;

  let headline: string;
  let subtitle: string;
  let nextStage: NextStageAction | null = null;

  if (uatMet) {
    headline = 'Signed off & Released';
    subtitle = 'All 4 release gates met. Project is signed off.';
  } else if (inUat) {
    headline = qaGatesMet ? 'In UAT — ready for sign-off' : 'In UAT — blockers remaining';
    subtitle = qaGatesMet
      ? 'All 3 QA gates met. Export the Sign-Off PDF and approve UAT when stakeholders sign off.'
      : `${metCount} of 4 release gates met.`;
    nextStage = {
      label: 'Approve UAT & Release',
      targetPhase: 'Signed Off',
      canAdvance: qaGatesMet,
      confirmTitle: 'Approve UAT & mark as Released?',
      confirmDescription: 'This records final UAT sign-off and moves the project to Released (Signed Off).',
    };
  } else {
    headline = qaGatesMet ? 'Ready for UAT' : 'Not ready for UAT yet';
    subtitle = qaGatesMet
      ? 'All 3 QA entry gates met. Proceed to UAT to start final stakeholder sign-off.'
      : `${metCount} of 4 release gates met.`;
    nextStage = {
      label: 'Proceed to UAT',
      targetPhase: 'UAT',
      canAdvance: qaGatesMet,
      confirmTitle: 'Proceed to UAT?',
      confirmDescription: 'All 3 QA entry gates are met. Move this project into User Acceptance Testing (UAT)?',
    };
  }

  return {
    ready: metCount === 4,
    qaGatesMet,
    metCount,
    headline,
    subtitle,
    nextStage,
    gates,
    unresolvedCount,
    openCount,
    inProgressCount,
    retestCount,
    closedCount,
    overdueCount: overdue.length,
    oldestOverdue,
  };
}

export interface MilestoneMonthGroup {
  key: string;
  label: string;
  doneCount: number;
  totalCount: number;
  items: QaMilestone[];
}

export function groupMilestonesByMonth(milestones: QaMilestone[]): MilestoneMonthGroup[] {
  const map = new Map<string, { label: string; items: QaMilestone[] }>();
  for (const m of milestones) {
    const parsed = parseIsoDate(m.targetDate);
    const key = parsed ? `${parsed.year}-${String(parsed.month + 1).padStart(2, '0')}` : 'undated';
    const label = parsed
      ? new Date(Date.UTC(parsed.year, parsed.month, 1)).toLocaleDateString('en-US', {
          month: 'long',
          year: 'numeric',
          timeZone: 'UTC',
        })
      : 'Undated';
    const entry = map.get(key) ?? { label, items: [] };
    entry.items.push(m);
    map.set(key, entry);
  }
  return [...map.entries()].map(([key, { label, items }]) => ({
    key,
    label,
    doneCount: items.filter((i) => i.status === 'Done').length,
    totalCount: items.length,
    items,
  }));
}

export function splitTestSteps(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const numbered = trimmed
    .split(/(?=(?:^|\s)\d+\.\s+)/)
    .map((s) => s.replace(/^\s*\d+\.\s*/, '').trim())
    .filter(Boolean);
  if (numbered.length > 1) return numbered;
  const byLine = trimmed
    .split(/\r?\n/)
    .map((s) => s.replace(/^\s*\d+\.\s*/, '').trim())
    .filter(Boolean);
  return byLine.length > 0 ? byLine : [trimmed];
}

export function parseBugRemarks(
  actualResult?: string,
  expectedResult?: string,
): { qaNote: string; devNote: string } {
  const clean = (s?: string) => (s ?? '').trim();
  const stripDevPrefix = (s: string) => s.replace(/^(?:Dev\s*:\s*)?(?:Note\s*:\s*)?/i, '').trim();

  let qaNote = clean(actualResult);
  let devNote = clean(expectedResult);

  if (!devNote && /\bDev\s*:/i.test(qaNote)) {
    const parts = qaNote.split(/\s*(?:\|\s*)?Dev\s*:\s*/i);
    qaNote = parts[0].trim();
    devNote = stripDevPrefix(parts.slice(1).join(' '));
  } else if (devNote) {
    devNote = stripDevPrefix(devNote);
  }

  qaNote = qaNote.replace(/^QA\s*:\s*/i, '').trim();
  return { qaNote, devNote };
}

export function completedMeetingsWithoutMinutes(
  milestones: QaMilestone[],
  meetings: QaMeeting[],
): QaMilestone[] {
  const recordedTitles = new Set(meetings.map((m) => m.title.trim().toLowerCase()));
  return milestones.filter(
    (m) =>
      m.status === 'Done' &&
      /^meeting\b/i.test(m.title.trim()) &&
      !recordedTitles.has(m.title.trim().toLowerCase()),
  );
}

export interface MilestonePhaseGroup {
  phase: string;
  doneCount: number;
  totalCount: number;
  pct: number;
  items: QaMilestone[];
}

export function resolveMilestonePhase(m: Pick<QaMilestone, 'phase' | 'title' | 'notes' | 'targetDate'>): string {
  const explicit = m.phase?.trim();
  if (explicit) return explicit;
  const hay = `${m.title} ${m.notes}`.toLowerCase();
  if (/\bphase\s*(2|two)\b/.test(hay)) return 'Phase 2';
  if (/\bphase\s*(3|three)\b/.test(hay)) return 'Phase 3';
  if (/\bphase\s*(1|one)\b/.test(hay)) return 'Phase 1';
  if (m.targetDate && m.targetDate >= '2025-07-01') return 'Phase 2';
  return 'Phase 1';
}

export function groupMilestonesByPhase(milestones: QaMilestone[]): MilestonePhaseGroup[] {
  const order = ['Phase 1', 'Phase 2', 'Phase 3', 'General'];
  const map = new Map<string, QaMilestone[]>();
  for (const m of milestones) {
    const phase = resolveMilestonePhase(m);
    map.set(phase, [...(map.get(phase) ?? []), m]);
  }
  const keys = [...map.keys()].sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });
  return keys.map((phase) => {
    const items = map.get(phase)!;
    const doneCount = items.filter((i) => i.status === 'Done').length;
    return {
      phase,
      doneCount,
      totalCount: items.length,
      pct: items.length === 0 ? 0 : Math.round((doneCount / items.length) * 100),
      items,
    };
  });
}

const BUG_STATUS_FLOW: Record<BugStatus, BugStatus | null> = {
  Open: 'In Progress',
  'In Progress': 'Retest',
  Retest: 'Closed',
  Closed: null,
};

export function nextBugStatus(status: BugStatus): BugStatus | null {
  return BUG_STATUS_FLOW[status] ?? null;
}

function normRef(value: string | undefined): string {
  return (value ?? '').trim().toLowerCase();
}

export function findLinkedBugs(tc: Pick<QaTestCase, 'code' | 'bugTicket'>, bugs: QaBug[]): QaBug[] {
  const code = normRef(tc.code);
  const ticket = normRef(tc.bugTicket);
  if (!code && !ticket) return [];
  return bugs.filter((b) => {
    const ref = normRef(b.testCaseCode);
    if (!ref) return false;
    if (ticket && ref === ticket) return true;
    if (code && (ref === code || code.startsWith(`${ref}-`))) return true;
    return false;
  });
}

export interface ModuleHealth {
  module: string;
  total: number;
  passed: number;
  pending: number;
  failed: number;
  passRate: number;
  openBugs: number;
}

export function computeModuleHealth(testCases: QaTestCase[], bugs: QaBug[]): ModuleHealth[] {
  const groups = new Map<string, { displayName: string; cases: QaTestCase[] }>();
  for (const tc of testCases) {
    const raw = tc.module.trim() || 'General';
    const key = raw.toLowerCase();
    const existing = groups.get(key);
    if (existing) {
      existing.cases.push(tc);
    } else {
      groups.set(key, { displayName: raw, cases: [tc] });
    }
  }

  return [...groups.values()]
    .map(({ displayName, cases }) => {
      const passed = cases.filter((c) => c.status === 'Pass').length;
      const pending = cases.filter((c) => c.status === 'Pending').length;
      const failed = cases.filter(
        (c) => c.status !== 'Pass' && c.status !== 'Pending' && c.status !== 'Out of Scope' && c.status !== 'Deferred',
      ).length;
      const linkedOpenBugIds = new Set<string>();
      for (const tc of cases) {
        for (const bug of findLinkedBugs(tc, bugs)) {
          if (bug.status !== 'Closed') linkedOpenBugIds.add(bug.id);
        }
      }
      return {
        module: displayName,
        total: cases.length,
        passed,
        pending,
        failed,
        passRate: cases.length === 0 ? 0 : Math.round((passed / cases.length) * 100),
        openBugs: linkedOpenBugIds.size,
      };
    })
    .sort((a, b) => b.openBugs - a.openBugs || b.total - a.total || a.module.localeCompare(b.module));
}

/** Filter key for items with no category. */
export const UNCATEGORIZED = '__uncategorized__';

/** Keep items in ANY selected category. No selection = no filtering. */
export function filterByCategories<T extends { categoryIds?: string[] }>(items: T[], selected: string[]): T[] {
  if (selected.length === 0) return items;
  const wanted = new Set(selected);
  return items.filter((item) => {
    const ids = item.categoryIds ?? [];
    if (ids.length === 0) return wanted.has(UNCATEGORIZED);
    return ids.some((id) => wanted.has(id));
  });
}

export function countByCategory(items: { categoryIds?: string[] }[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) {
    const ids = item.categoryIds ?? [];
    if (ids.length === 0) {
      counts.set(UNCATEGORIZED, (counts.get(UNCATEGORIZED) ?? 0) + 1);
      continue;
    }
    for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

export interface SystemPortfolioSummary {
  system: QaSystem;
  metrics: QaSystemMetrics;
  release: ReleaseGatesSummary;
  meetingCount: number;
  trashCount: number;
}

/** Side-by-side health & release summary for every registered QA System in the workspace. */
export function computeAllSystemSummaries(
  snapshot: Pick<QaWorkspaceSnapshot, 'systems' | 'milestones' | 'testCases' | 'bugs' | 'meetings' | 'trash'>,
  todayIso: string = new Date().toISOString().slice(0, 10),
): SystemPortfolioSummary[] {
  return snapshot.systems.map((system) => {
    const milestones = snapshot.milestones.filter((m) => m.systemId === system.id);
    const testCases = snapshot.testCases.filter((t) => t.systemId === system.id);
    const bugs = snapshot.bugs.filter((b) => b.systemId === system.id);
    const meetingCount = snapshot.meetings.filter((m) => m.systemId === system.id).length;
    const trashCount = (snapshot.trash ?? []).filter((t) => t.systemId === system.id).length;
    const metrics = computeSystemMetrics(milestones, testCases, bugs);
    const release = computeReleaseGates(system, milestones, testCases, bugs, todayIso);
    return { system, metrics, release, meetingCount, trashCount };
  });
}
