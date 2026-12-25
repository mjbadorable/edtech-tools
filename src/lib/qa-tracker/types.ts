import { z } from 'zod';

export const SYSTEM_PHASES = ['Planning', 'In QA', 'UAT', 'Signed Off', 'On Hold'] as const;
export type SystemPhase = (typeof SYSTEM_PHASES)[number];

export const MILESTONE_STATUSES = ['Not Started', 'In Progress', 'Blocked', 'Done'] as const;
export type MilestoneStatus = (typeof MILESTONE_STATUSES)[number];

export const TEST_CASE_STATUSES = [
  'Pending',
  'Pass',
  'Minor',
  'Major',
  'Critical',
  'Blocker',
  'Out of Scope',
  'Deferred',
  'Fail',
  'Blocked',
] as const;
export type TestCaseStatus = (typeof TEST_CASE_STATUSES)[number];

/** Primary manual-QA statuses shown in the UI legend & filter pills. */
export const MANUAL_QA_STATUSES = [
  'Pending',
  'Pass',
  'Minor',
  'Major',
  'Critical',
  'Blocker',
  'Out of Scope',
  'Deferred',
] as const;

export const TEST_CASE_TYPES = ['UI', 'FUNC', 'Negative', 'Out of the Box'] as const;
export type TestCaseType = (typeof TEST_CASE_TYPES)[number];

export const TEST_CASE_PRIORITIES = ['High', 'Medium', 'Low'] as const;
export type TestCasePriority = (typeof TEST_CASE_PRIORITIES)[number];

export const BUG_SEVERITIES = ['Critical', 'High', 'Medium', 'Low'] as const;
export type BugSeverity = (typeof BUG_SEVERITIES)[number];

export const BUG_STATUSES = ['Open', 'In Progress', 'Retest', 'Closed'] as const;
export type BugStatus = (typeof BUG_STATUSES)[number];

export const qaSystemInputSchema = z.object({
  name: z.string().trim().min(2, 'System name is required').max(100),
  code: z.string().trim().min(2, 'Short code is required').max(20),
  environmentUrl: z.string().trim().max(240).optional().default(''),
  owner: z.string().trim().max(80).optional().default(''),
  version: z.string().trim().max(40).optional().default(''),
  phase: z.enum(SYSTEM_PHASES).default('In QA'),
  notes: z.string().trim().max(600).optional().default(''),
});

export const MILESTONE_PHASES = ['Phase 1', 'Phase 2', 'Phase 3', 'General'] as const;

export const qaMilestoneInputSchema = z.object({
  title: z.string().trim().min(2, 'Milestone title is required').max(120),
  phase: z.string().trim().max(40).optional(),
  targetDate: z.string().trim().max(20).optional().default(''),
  status: z.enum(MILESTONE_STATUSES).default('Not Started'),
  owner: z.string().trim().max(80).optional().default(''),
  notes: z.string().trim().max(400).optional().default(''),
});

export const qaTestCaseInputSchema = z.object({
  code: z.string().trim().min(2, 'Test case code is required').max(24),
  module: z.string().trim().min(1, 'Module is required').max(80),
  testType: z.enum(TEST_CASE_TYPES).optional().default('FUNC'),
  roleScope: z.string().trim().max(40).optional().default(''),
  preconditions: z.string().trim().max(240).optional().default(''),
  steps: z.string().trim().max(600).optional().default(''),
  testData: z.string().trim().max(240).optional().default(''),
  priority: z.enum(TEST_CASE_PRIORITIES).optional().default('Medium'),
  scenario: z.string().trim().min(3, 'Scenario is required').max(400),
  expectedResult: z.string().trim().min(2, 'Expected result is required').max(300),
  actualResult: z.string().trim().max(400).optional().default(''),
  bugTicket: z.string().trim().max(40).optional().default(''),
  testedBy: z.string().trim().max(60).optional().default(''),
  dateTested: z.string().trim().max(24).optional().default(''),
  status: z.enum(TEST_CASE_STATUSES).default('Pending'),
  notes: z.string().trim().max(400).optional().default(''),
});

export const qaBugInputSchema = z.object({
  title: z.string().trim().min(3, 'Bug title is required').max(140),
  severity: z.enum(BUG_SEVERITIES).default('Medium'),
  status: z.enum(BUG_STATUSES).default('Open'),
  testCaseCode: z.string().trim().max(24).optional().default(''),
  stepsToReproduce: z.string().trim().max(800).optional().default(''),
  actualResult: z.string().trim().max(400).optional().default(''),
  expectedResult: z.string().trim().max(400).optional().default(''),
});

export type QaMilestoneInput = z.infer<typeof qaMilestoneInputSchema>;
export type QaTestCaseInput = z.input<typeof qaTestCaseInputSchema>;
export type QaBugInput = z.infer<typeof qaBugInputSchema>;

export interface QaSystem extends z.infer<typeof qaSystemInputSchema> {
  id: string;
  createdAt: number;
  updatedAt: number;
}

export interface QaMilestone extends z.infer<typeof qaMilestoneInputSchema> {
  id: string;
  systemId: string;
  sortOrder: number;
  updatedAt: number;
  categoryIds?: string[];
}

/** Every editable milestone field, as the Edit milestone dialog saves it (qaTracker:updateMilestone). */
export type MilestonePatch = {
  title: string;
  phase: string;
  targetDate: string;
  status: MilestoneStatus;
  owner: string;
  notes: string;
};

/** A new QA System as the register form and the Excel importer create it (qaTracker:createSystem). */
export type QaSystemDraft = {
  name: string;
  code: string;
  environmentUrl: string;
  owner: string;
  version: string;
  phase: SystemPhase;
  notes: string;
};

/** Editable metadata for an existing QA System (qaTracker:updateSystem). */
export type QaSystemPatch = {
  name: string;
  code: string;
  environmentUrl: string;
  owner: string;
  version: string;
  notes: string;
};

/** A new milestone (qaTracker:createMilestone); also one imported milestone row. */
export type QaMilestoneDraft = {
  title: string;
  phase?: string;
  targetDate: string;
  status: MilestoneStatus;
  owner: string;
  notes: string;
};

/** A new test case (qaTracker:createTestCase); also one imported test-case row. */
export type QaTestCaseDraft = {
  code: string;
  module: string;
  testType?: TestCaseType;
  roleScope?: string;
  preconditions?: string;
  steps?: string;
  testData?: string;
  priority?: TestCasePriority;
  scenario: string;
  expectedResult: string;
  actualResult?: string;
  bugTicket?: string;
  testedBy?: string;
  dateTested?: string;
  status: TestCaseStatus;
  notes: string;
};

/** The test-case fields the inline editor and quick status buttons change (qaTracker:updateTestCase). */
export type TestCasePatch = {
  module?: string;
  testType?: TestCaseType;
  roleScope?: string;
  preconditions?: string;
  steps?: string;
  testData?: string;
  priority?: TestCasePriority;
  scenario?: string;
  expectedResult?: string;
  actualResult?: string;
  bugTicket?: string;
  testedBy?: string;
  dateTested?: string;
  notes?: string;
  status?: TestCaseStatus;
};

export interface QaTestCaseScreenshot {
  storageId: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  url: string | null;
  createdAt: number;
}

export interface QaTestCase
  extends Omit<
    z.output<typeof qaTestCaseInputSchema>,
    'testType' | 'roleScope' | 'preconditions' | 'steps' | 'testData' | 'priority' | 'actualResult' | 'bugTicket' | 'testedBy' | 'dateTested'
  > {
  id: string;
  systemId: string;
  testType?: TestCaseType;
  roleScope?: string;
  preconditions?: string;
  steps?: string;
  testData?: string;
  priority?: TestCasePriority;
  actualResult?: string;
  bugTicket?: string;
  testedBy?: string;
  dateTested?: string;
  screenshots?: QaTestCaseScreenshot[];
  updatedAt: number;
  categoryIds?: string[];
}

export interface QaBug extends z.infer<typeof qaBugInputSchema> {
  id: string;
  systemId: string;
  createdAt: number;
  updatedAt: number;
  categoryIds?: string[];
}

/** A new defect (qaTracker:createBug); also one imported defect row. */
export type QaBugDraft = {
  title: string;
  severity: BugSeverity;
  status: BugStatus;
  testCaseCode: string;
  stepsToReproduce: string;
  actualResult: string;
  expectedResult: string;
};

/** Editable defect fields saved by qaTracker:updateBug. */
export type BugPatch = QaBugDraft;

/** Rows handed to qaTracker:importSystemData for one QA System. */
export type QaImportRows = {
  milestones: QaMilestoneDraft[];
  testCases: QaTestCaseDraft[];
  bugs: QaBugDraft[];
};

/** What importSystemData added, and what it skipped as already stored or invalid. */
export interface QaImportSummary {
  milestonesAdded: number;
  milestonesSkipped: number;
  testCasesAdded: number;
  testCasesSkipped: number;
  bugsAdded: number;
  bugsSkipped: number;
}

export const qaMeetingInputSchema = z.object({
  title: z.string().trim().min(2, 'Meeting title is required').max(140),
  meetingDate: z.string().trim().min(4, 'Meeting date is required').max(20),
  attendees: z.string().trim().max(240).optional().default(''),
  summary: z.string().trim().max(1500).optional().default(''),
});

export interface QaMeeting extends z.infer<typeof qaMeetingInputSchema> {
  id: string;
  systemId: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  fileUrl?: string | null;
  createdAt: number;
  updatedAt: number;
  categoryIds?: string[];
}

export const qaBackupSchema = z.object({
  version: z.literal(1),
  exportedAt: z.string(),
  systems: z.array(
    qaSystemInputSchema.extend({
      milestones: z.array(qaMilestoneInputSchema).default([]),
      testCases: z.array(qaTestCaseInputSchema).default([]),
      bugs: z.array(qaBugInputSchema).default([]),
    }),
  ),
});

export type QaBackupBundle = z.infer<typeof qaBackupSchema>;

export type ReleaseReadiness = 'Not Started' | 'Blocked' | 'In Progress' | 'Ready for Sign-Off';

export interface QaSystemMetrics {
  testCounts: { total: number; pass: number; fail: number; blocked: number; pending: number };
  passRatePct: number | null;
  milestoneCounts: {
    total: number;
    done: number;
    inProgress: number;
    blocked: number;
    notStarted: number;
    pct: number | null;
  };
  openBugs: { total: number; critical: number; high: number; medium: number; low: number };
  readiness: ReleaseReadiness;
}

export type { CategoryScope } from '../../../convex/qaCategories';
export { CATEGORY_COLORS, MAX_CATEGORY_NAME } from '../../../convex/qaCategories';

export interface QaCategory {
  id: string;
  systemId: string;
  scope: import('../../../convex/qaCategories').CategoryScope;
  name: string;
  color: string;
  createdAt: number;
}

/** A new set of meeting minutes, with the optional source document to store alongside it. */
export type QaMeetingDraft = {
  title: string;
  meetingDate: string;
  attendees: string;
  summary: string;
  file: File | null;
};

export type QaTrashKind = 'milestone' | 'testCase' | 'bug' | 'meeting';

export interface QaTrashItem {
  id: string;
  systemId: string;
  kind: QaTrashKind;
  code?: string;
  title: string;
  subtitle: string;
  status: string;
  deletedAt: number;
}

/** Editable fields for existing meeting minutes (qaTracker:updateMeeting). */
export type QaMeetingPatch = {
  title: string;
  meetingDate: string;
  attendees: string;
  summary: string;
};

export type QaActivityCategory =
  | 'phase'
  | 'milestone'
  | 'testCase'
  | 'bug'
  | 'meeting'
  | 'trash'
  | 'import'
  | 'system';

export interface QaActivityLog {
  id: string;
  systemId: string;
  category: QaActivityCategory;
  summary: string;
  createdAt: number;
}

/** Every persistent record in the QA Workspace, as qaTracker:getWorkspace returns it. */
export interface QaWorkspaceSnapshot {
  systems: QaSystem[];
  milestones: QaMilestone[];
  testCases: QaTestCase[];
  bugs: QaBug[];
  meetings: QaMeeting[];
  categories: QaCategory[];
  trash?: QaTrashItem[];
  activityLogs?: QaActivityLog[];
}
