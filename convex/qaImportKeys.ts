/**
 * Pure helpers shared by the workbook importer (browser) and the importSystemData mutation (Convex).
 * No imports, so both sides can bundle it. Keys ignore case and repeated spaces so that
 * re-importing the same workbook never creates duplicates.
 */

/** Largest number of milestones, test cases or bugs one import may carry (keeps one mutation small). */
export const MAX_IMPORT_ITEMS = 1500;

const squash = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();

export const milestoneKey = (title: string): string => squash(title);
export const testCaseKey = (code: string): string => squash(code);
export const bugKey = (testCaseCode: string, title: string): string => `${squash(testCaseCode)}|${squash(title)}`;

/** Items whose key is neither in `existing` nor repeated earlier in the same batch, in order. */
export function selectNewItems<T>(items: readonly T[], existing: ReadonlySet<string>, keyOf: (item: T) => string): T[] {
  const seen = new Set(existing);
  const fresh: T[] = [];
  for (const item of items) {
    const key = keyOf(item);
    if (seen.has(key)) continue;
    seen.add(key);
    fresh.push(item);
  }
  return fresh;
}

const trimCap = (value: string, max: number) => value.trim().slice(0, max);

type MilestoneRow = { title: string; phase?: string; targetDate: string; status: string; owner: string; notes: string };
type TestCaseRow = {
  code: string;
  module: string;
  testType?: string;
  roleScope?: string;
  preconditions?: string;
  steps?: string;
  testData?: string;
  priority?: string;
  scenario: string;
  expectedResult: string;
  actualResult?: string;
  bugTicket?: string;
  testedBy?: string;
  dateTested?: string;
  status: string;
  notes: string;
};
type BugRow = {
  title: string;
  severity: string;
  status: string;
  testCaseCode: string;
  stepsToReproduce: string;
  actualResult: string;
  expectedResult: string;
};

/**
 * Trim and cap imported rows exactly as the single-item mutations do (createMilestone,
 * createTestCase, createBug), keeping every optional test-case field, and drop rows that miss
 * a required field. Used by importSystemData and the in-memory QA Workspace adapter.
 */
export function normalizeImportRows<M extends MilestoneRow, T extends TestCaseRow, B extends BugRow>(args: {
  milestones: readonly M[];
  testCases: readonly T[];
  bugs: readonly B[];
}) {
  const milestones = args.milestones
    .map((m) => ({
      title: trimCap(m.title, 120),
      phase: m.phase ? trimCap(m.phase, 40) : undefined,
      targetDate: trimCap(m.targetDate, 20),
      status: m.status as M['status'],
      owner: trimCap(m.owner, 80),
      notes: trimCap(m.notes, 400),
    }))
    .filter((m) => m.title.length >= 2);
  const testCases = args.testCases
    .map((t) => ({
      code: trimCap(t.code, 24),
      module: trimCap(t.module, 80),
      testType: (t.testType ?? 'FUNC') as NonNullable<T['testType']> | 'FUNC',
      roleScope: t.roleScope ? trimCap(t.roleScope, 40) : '',
      preconditions: t.preconditions ? trimCap(t.preconditions, 240) : '',
      steps: t.steps ? trimCap(t.steps, 600) : '',
      testData: t.testData ? trimCap(t.testData, 240) : '',
      priority: (t.priority ?? 'Medium') as NonNullable<T['priority']> | 'Medium',
      scenario: trimCap(t.scenario, 400),
      expectedResult: trimCap(t.expectedResult, 300),
      actualResult: t.actualResult ? trimCap(t.actualResult, 400) : '',
      bugTicket: t.bugTicket ? trimCap(t.bugTicket, 40) : '',
      testedBy: t.testedBy ? trimCap(t.testedBy, 60) : '',
      dateTested: t.dateTested ? trimCap(t.dateTested, 24) : '',
      status: t.status as T['status'],
      notes: trimCap(t.notes, 400),
    }))
    .filter((t) => t.code.length >= 2 && t.module.length >= 1 && t.scenario.length >= 3 && t.expectedResult.length >= 2);
  const bugs = args.bugs
    .map((b) => ({
      title: trimCap(b.title, 140),
      severity: b.severity as B['severity'],
      status: b.status as B['status'],
      testCaseCode: trimCap(b.testCaseCode, 24),
      stepsToReproduce: trimCap(b.stepsToReproduce, 800),
      actualResult: trimCap(b.actualResult, 400),
      expectedResult: trimCap(b.expectedResult, 400),
    }))
    .filter((b) => b.title.length >= 3);
  return { milestones, testCases, bugs };
}
