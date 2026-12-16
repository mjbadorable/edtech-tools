/**
 * Single source of truth for QA Tracker field length limits.
 * Zero imports so both Convex mutations and browser code / in-memory adapters share it cleanly.
 */
export const QA_CAPS = {
  systemName: 100,
  systemCode: 20,
  environmentUrl: 240,
  owner: 80,
  version: 40,
  systemNotes: 600,

  milestoneTitle: 120,
  milestonePhase: 40,
  targetDate: 20,
  milestoneNotes: 400,

  testCaseCode: 24,
  module: 80,
  roleScope: 40,
  preconditions: 240,
  steps: 600,
  testData: 240,
  scenario: 400,
  expectedResult: 300,
  actualResult: 400,
  bugTicket: 40,
  testedBy: 60,
  dateTested: 24,
  testCaseNotes: 400,

  bugTitle: 140,
  bugTestCaseCode: 24,
  bugSteps: 800,
  bugActual: 400,
  bugExpected: 400,
} as const;

export function trimCap(value: string, max: number): string {
  return value.trim().slice(0, max);
}
