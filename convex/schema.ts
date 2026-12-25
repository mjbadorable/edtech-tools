import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

export const categoryScopeValidator = v.union(
  v.literal('bugs'),
  v.literal('testCases'),
  v.literal('meetings'),
  v.literal('milestones'),
);

export const trashKindValidator = v.union(
  v.literal('milestone'),
  v.literal('testCase'),
  v.literal('bug'),
  v.literal('meeting'),
);

export const activityCategoryValidator = v.union(
  v.literal('phase'),
  v.literal('milestone'),
  v.literal('testCase'),
  v.literal('bug'),
  v.literal('meeting'),
  v.literal('trash'),
  v.literal('import'),
  v.literal('system'),
);

const categoryIdsField = v.optional(v.array(v.id('qaCategories')));

export const phaseValidator = v.union(
  v.literal('Planning'),
  v.literal('In QA'),
  v.literal('UAT'),
  v.literal('Signed Off'),
  v.literal('On Hold'),
);

export const milestoneStatusValidator = v.union(
  v.literal('Not Started'),
  v.literal('In Progress'),
  v.literal('Blocked'),
  v.literal('Done'),
);

export const testCaseStatusValidator = v.union(
  v.literal('Pending'),
  v.literal('Pass'),
  v.literal('Fail'),
  v.literal('Blocked'),
  v.literal('Minor'),
  v.literal('Major'),
  v.literal('Critical'),
  v.literal('Blocker'),
  v.literal('Out of Scope'),
  v.literal('Deferred'),
);

export const testCaseTypeValidator = v.union(
  v.literal('UI'),
  v.literal('FUNC'),
  v.literal('Negative'),
  v.literal('Out of the Box'),
);

export const testCasePriorityValidator = v.union(
  v.literal('High'),
  v.literal('Medium'),
  v.literal('Low'),
);

export const testCaseScreenshotValidator = v.object({
  storageId: v.id('_storage'),
  fileName: v.string(),
  fileType: v.string(),
  fileSize: v.number(),
  createdAt: v.number(),
});

export const bugSeverityValidator = v.union(
  v.literal('Critical'),
  v.literal('High'),
  v.literal('Medium'),
  v.literal('Low'),
);

export const bugStatusValidator = v.union(
  v.literal('Open'),
  v.literal('In Progress'),
  v.literal('Retest'),
  v.literal('Closed'),
);

export default defineSchema({
  qaSystems: defineTable({
    name: v.string(),
    code: v.string(),
    environmentUrl: v.string(),
    owner: v.string(),
    version: v.string(),
    phase: phaseValidator,
    notes: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index('by_updated', ['updatedAt']),

  qaMilestones: defineTable({
    systemId: v.id('qaSystems'),
    title: v.string(),
    phase: v.optional(v.string()),
    targetDate: v.string(),
    status: milestoneStatusValidator,
    owner: v.string(),
    notes: v.string(),
    sortOrder: v.number(),
    updatedAt: v.number(),
    deletedAt: v.optional(v.number()),
    categoryIds: categoryIdsField,
  }).index('by_system', ['systemId', 'sortOrder']),

  qaTestCases: defineTable({
    systemId: v.id('qaSystems'),
    code: v.string(),
    module: v.string(),
    testType: v.optional(testCaseTypeValidator),
    roleScope: v.optional(v.string()),
    preconditions: v.optional(v.string()),
    steps: v.optional(v.string()),
    testData: v.optional(v.string()),
    priority: v.optional(testCasePriorityValidator),
    scenario: v.string(),
    expectedResult: v.string(),
    actualResult: v.optional(v.string()),
    bugTicket: v.optional(v.string()),
    testedBy: v.optional(v.string()),
    dateTested: v.optional(v.string()),
    status: testCaseStatusValidator,
    notes: v.string(),
    screenshots: v.optional(v.array(testCaseScreenshotValidator)),
    updatedAt: v.number(),
    deletedAt: v.optional(v.number()),
    categoryIds: categoryIdsField,
  }).index('by_system', ['systemId']),

  qaBugs: defineTable({
    systemId: v.id('qaSystems'),
    title: v.string(),
    severity: bugSeverityValidator,
    status: bugStatusValidator,
    testCaseCode: v.string(),
    stepsToReproduce: v.string(),
    actualResult: v.string(),
    expectedResult: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
    deletedAt: v.optional(v.number()),
    categoryIds: categoryIdsField,
  }).index('by_system', ['systemId']),

  qaMeetings: defineTable({
    systemId: v.id('qaSystems'),
    title: v.string(),
    meetingDate: v.string(),
    attendees: v.string(),
    summary: v.string(),
    fileName: v.optional(v.string()),
    fileType: v.optional(v.string()),
    fileSize: v.optional(v.number()),
    storageId: v.optional(v.id('_storage')),
    createdAt: v.number(),
    updatedAt: v.number(),
    deletedAt: v.optional(v.number()),
    categoryIds: categoryIdsField,
  }).index('by_system', ['systemId']),
  qaCategories: defineTable({
    systemId: v.id('qaSystems'),
    scope: categoryScopeValidator,
    name: v.string(),
    color: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index('by_system_scope', ['systemId', 'scope']),
  qaActivityLogs: defineTable({
    systemId: v.id('qaSystems'),
    category: activityCategoryValidator,
    summary: v.string(),
    createdAt: v.number(),
  }).index('by_system', ['systemId', 'createdAt']),
});
