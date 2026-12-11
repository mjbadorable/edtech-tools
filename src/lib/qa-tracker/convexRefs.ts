import { makeFunctionReference } from 'convex/server';
import type {
  BugSeverity,
  BugStatus,
  CategoryScope,
  MilestoneStatus,
  QaBug,
  QaBugInput,
  QaCategory,
  QaMeeting,
  QaMilestone,
  QaMilestoneInput,
  QaSystem,
  QaTestCase,
  QaTestCaseInput,
  SystemPhase,
  TestCaseStatus,
  TestCaseType,
} from './types';

/** What importSystemData added to Convex, and what it skipped as already stored or invalid. */
export interface QaImportSummary {
  milestonesAdded: number;
  milestonesSkipped: number;
  testCasesAdded: number;
  testCasesSkipped: number;
  bugsAdded: number;
  bugsSkipped: number;
}

export interface QaWorkspaceSnapshot {
  systems: QaSystem[];
  milestones: QaMilestone[];
  testCases: QaTestCase[];
  bugs: QaBug[];
  meetings: QaMeeting[];
  categories: QaCategory[];
}

export const qaApi = {
  verifyAccess: makeFunctionReference<
    'query',
    { passcode: string },
    { ok: true } | { ok: false; reason: string }
  >('qaTracker:verifyAccess'),
  getWorkspace: makeFunctionReference<'query', { passcode: string }, QaWorkspaceSnapshot>(
    'qaTracker:getWorkspace',
  ),
  createSystem: makeFunctionReference<
    'mutation',
    {
      passcode: string;
      name: string;
      code: string;
      environmentUrl: string;
      owner: string;
      version: string;
      phase: SystemPhase;
      notes: string;
    },
    string
  >('qaTracker:createSystem'),
  updateSystemPhase: makeFunctionReference<
    'mutation',
    { passcode: string; systemId: string; phase: SystemPhase },
    null
  >('qaTracker:updateSystemPhase'),
  updateSystemName: makeFunctionReference<
    'mutation',
    { passcode: string; systemId: string; name: string },
    null
  >('qaTracker:updateSystemName'),
  deleteSystem: makeFunctionReference<'mutation', { passcode: string; systemId: string }, null>(
    'qaTracker:deleteSystem',
  ),
  createMilestone: makeFunctionReference<
    'mutation',
    {
      passcode: string;
      systemId: string;
      title: string;
      phase?: string;
      targetDate: string;
      status: MilestoneStatus;
      owner: string;
      notes: string;
    },
    string
  >('qaTracker:createMilestone'),
  updateMilestone: makeFunctionReference<
    'mutation',
    {
      passcode: string;
      milestoneId: string;
      title: string;
      phase: string;
      targetDate: string;
      status: MilestoneStatus;
      owner: string;
      notes: string;
    },
    null
  >('qaTracker:updateMilestone'),
  updateMilestonePhase: makeFunctionReference<
    'mutation',
    { passcode: string; milestoneId: string; phase: string },
    null
  >('qaTracker:updateMilestonePhase'),
  updateMilestoneStatus: makeFunctionReference<
    'mutation',
    { passcode: string; milestoneId: string; status: MilestoneStatus },
    null
  >('qaTracker:updateMilestoneStatus'),
  deleteMilestone: makeFunctionReference<'mutation', { passcode: string; milestoneId: string }, null>(
    'qaTracker:deleteMilestone',
  ),
  createTestCase: makeFunctionReference<
    'mutation',
    {
      passcode: string;
      systemId: string;
      code: string;
      module: string;
      testType?: TestCaseType;
      roleScope?: string;
      scenario: string;
      expectedResult: string;
      actualResult?: string;
      bugTicket?: string;
      testedBy?: string;
      dateTested?: string;
      status: TestCaseStatus;
      notes: string;
    },
    string
  >('qaTracker:createTestCase'),
  updateTestCase: makeFunctionReference<
    'mutation',
    {
      passcode: string;
      testCaseId: string;
      testType?: TestCaseType;
      roleScope?: string;
      actualResult?: string;
      bugTicket?: string;
      testedBy?: string;
      dateTested?: string;
      notes?: string;
      status?: TestCaseStatus;
    },
    null
  >('qaTracker:updateTestCase'),
  updateTestCaseStatus: makeFunctionReference<
    'mutation',
    { passcode: string; testCaseId: string; status: TestCaseStatus },
    null
  >('qaTracker:updateTestCaseStatus'),
  deleteTestCase: makeFunctionReference<'mutation', { passcode: string; testCaseId: string }, null>(
    'qaTracker:deleteTestCase',
  ),
  createBug: makeFunctionReference<
    'mutation',
    {
      passcode: string;
      systemId: string;
      title: string;
      severity: BugSeverity;
      status: BugStatus;
      testCaseCode: string;
      stepsToReproduce: string;
      actualResult: string;
      expectedResult: string;
    },
    string
  >('qaTracker:createBug'),
  importSystemData: makeFunctionReference<
    'mutation',
    {
      passcode: string;
      systemId: string;
      milestones: QaMilestoneInput[];
      testCases: QaTestCaseInput[];
      bugs: QaBugInput[];
    },
    QaImportSummary
  >('qaTracker:importSystemData'),
  updateBugStatus: makeFunctionReference<
    'mutation',
    { passcode: string; bugId: string; status: BugStatus },
    null
  >('qaTracker:updateBugStatus'),
  deleteBug: makeFunctionReference<'mutation', { passcode: string; bugId: string }, null>(
    'qaTracker:deleteBug',
  ),
  generateMeetingUploadUrl: makeFunctionReference<'mutation', { passcode: string }, string>(
    'qaTracker:generateMeetingUploadUrl',
  ),
  createMeeting: makeFunctionReference<
    'mutation',
    {
      passcode: string;
      systemId: string;
      title: string;
      meetingDate: string;
      attendees: string;
      summary: string;
      fileName?: string;
      fileType?: string;
      fileSize?: number;
      storageId?: string;
    },
    string
  >('qaTracker:createMeeting'),
  deleteMeeting: makeFunctionReference<'mutation', { passcode: string; meetingId: string }, null>(
    'qaTracker:deleteMeeting',
  ),
  createCategory: makeFunctionReference<
    'mutation',
    { passcode: string; systemId: string; scope: CategoryScope; name: string; color: string },
    string
  >('qaTracker:createCategory'),
  updateCategory: makeFunctionReference<
    'mutation',
    { passcode: string; categoryId: string; name: string; color: string },
    null
  >('qaTracker:updateCategory'),
  deleteCategory: makeFunctionReference<'mutation', { passcode: string; categoryId: string }, null>(
    'qaTracker:deleteCategory',
  ),
  setItemCategories: makeFunctionReference<
    'mutation',
    { passcode: string; scope: CategoryScope; itemId: string; categoryIds: string[] },
    null
  >('qaTracker:setItemCategories'),
  applyAutoCategories: makeFunctionReference<
    'mutation',
    {
      passcode: string;
      systemId: string;
      scope: CategoryScope;
      proposals: { name: string; itemIds: string[] }[];
    },
    { created: number; tagged: number }
  >('qaTracker:applyAutoCategories'),
};
