import {
  qaBackupSchema,
  type QaBackupBundle,
  type QaBug,
  type QaMilestone,
  type QaSystem,
  type QaSystemMetrics,
  type QaTestCase,
  type ReleaseReadiness,
} from './types';

const pctOf = (part: number, total: number) => (total === 0 ? null : Math.round((part / total) * 100));

export function computeSystemMetrics(
  milestones: Pick<QaMilestone, 'status'>[],
  testCases: Pick<QaTestCase, 'status'>[],
  bugs: Pick<QaBug, 'status' | 'severity'>[],
): QaSystemMetrics {
  const isFail = (s: QaTestCase['status']) => s === 'Fail' || s === 'Minor' || s === 'Major';
  const isBlocked = (s: QaTestCase['status']) => s === 'Blocked' || s === 'Critical' || s === 'Blocker';
  const isExcluded = (s: QaTestCase['status']) => s === 'Out of Scope' || s === 'Deferred';
  const testable = testCases.filter((t) => !isExcluded(t.status));

  const testCounts = {
    total: testable.length,
    pass: testable.filter((t) => t.status === 'Pass').length,
    fail: testable.filter((t) => isFail(t.status)).length,
    blocked: testable.filter((t) => isBlocked(t.status)).length,
    pending: testable.filter((t) => t.status === 'Pending').length,
  };

  const milestoneCounts = {
    total: milestones.length,
    done: milestones.filter((m) => m.status === 'Done').length,
    inProgress: milestones.filter((m) => m.status === 'In Progress').length,
    blocked: milestones.filter((m) => m.status === 'Blocked').length,
    notStarted: milestones.filter((m) => m.status === 'Not Started').length,
    pct: pctOf(
      milestones.filter((m) => m.status === 'Done').length,
      milestones.length,
    ),
  };

  const activeBugs = bugs.filter((b) => b.status !== 'Closed');
  const openBugs = {
    total: activeBugs.length,
    critical: activeBugs.filter((b) => b.severity === 'Critical').length,
    high: activeBugs.filter((b) => b.severity === 'High').length,
    medium: activeBugs.filter((b) => b.severity === 'Medium').length,
    low: activeBugs.filter((b) => b.severity === 'Low').length,
  };

  let readiness: ReleaseReadiness = 'In Progress';
  if (milestones.length === 0 && testCases.length === 0 && bugs.length === 0) {
    readiness = 'Not Started';
  } else if (openBugs.critical > 0 || milestoneCounts.blocked > 0 || testCounts.blocked > 0) {
    readiness = 'Blocked';
  } else if (
    (milestones.length === 0 || milestoneCounts.done === milestones.length) &&
    testCounts.total > 0 &&
    testCounts.pass === testCounts.total &&
    openBugs.high === 0
  ) {
    readiness = 'Ready for Sign-Off';
  }

  return {
    testCounts,
    passRatePct: pctOf(testCounts.pass, testCounts.total),
    milestoneCounts,
    openBugs,
    readiness,
  };
}

export function nextTestCaseCode(existingCodes: string[]): string {
  let max = 0;
  for (const code of existingCodes) {
    const match = /^TC-(\d+)$/i.exec(code.trim());
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (n > max) max = n;
    }
  }
  return `TC-${String(max + 1).padStart(3, '0')}`;
}

export function buildQaSummaryText(
  system: Pick<QaSystem, 'name' | 'code' | 'phase' | 'version'>,
  milestones: QaMilestone[],
  testCases: QaTestCase[],
  bugs: QaBug[],
): string {
  const m = computeSystemMetrics(milestones, testCases, bugs);
  const lines: string[] = [
    `QA STATUS SUMMARY - ${system.code} (${system.name})`,
    `Phase: ${system.phase}${system.version ? ` | Version: ${system.version}` : ''} | Readiness: ${m.readiness}`,
    `Milestones: ${m.milestoneCounts.done}/${m.milestoneCounts.total} done (${m.milestoneCounts.pct ?? 0}%)`,
    `Test Cases: ${m.testCounts.pass}/${m.testCounts.total} passed (${m.passRatePct ?? 0}%) | Fail: ${m.testCounts.fail} | Blocked: ${m.testCounts.blocked} | Pending: ${m.testCounts.pending}`,
    `Open Bugs: ${m.openBugs.total} (Critical: ${m.openBugs.critical}, High: ${m.openBugs.high}, Medium: ${m.openBugs.medium}, Low: ${m.openBugs.low})`,
  ];

  const activeBugs = bugs.filter((b) => b.status !== 'Closed');
  if (activeBugs.length > 0) {
    lines.push('', 'Active Defects:');
    for (const b of activeBugs) {
      const tc = b.testCaseCode ? ` [${b.testCaseCode}]` : '';
      lines.push(`- [${b.severity}]${tc} ${b.title} (${b.status})`);
    }
  }

  return lines.join('\n');
}

export function parseQaBackupJson(raw: string): QaBackupBundle {
  const parsed: unknown = JSON.parse(raw);
  return qaBackupSchema.parse(parsed);
}
