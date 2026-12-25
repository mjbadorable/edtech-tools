import { mutation, query, type MutationCtx } from './_generated/server';
import type { Id } from './_generated/dataModel';
import { v } from 'convex/values';
import { requirePasscode } from './qaAuth';
import { MAX_IMPORT_ITEMS, bugKey, milestoneKey, normalizeImportRows, selectNewItems, testCaseKey } from './qaImportKeys';
import { QA_CAPS, trimCap } from './qaFieldCaps';
import { cleanSystemName } from './qaSystemName';
import {
  CATEGORY_COLORS,
  MAX_CATEGORIES_PER_SCOPE,
  assertCategoryColor,
  assertUniqueCategoryName,
  cleanCategoryName,
  sanitizeCategoryIds,
  type CategoryScope,
} from './qaCategories';
import {
  activityCategoryValidator,
  bugSeverityValidator,
  bugStatusValidator,
  categoryScopeValidator,
  milestoneStatusValidator,
  phaseValidator,
  testCasePriorityValidator,
  testCaseStatusValidator,
  testCaseTypeValidator,
  trashKindValidator,
} from './schema';

type ActivityCategory = 'phase' | 'milestone' | 'testCase' | 'bug' | 'meeting' | 'trash' | 'import' | 'system';

async function recordActivity(
  ctx: MutationCtx,
  systemId: Id<'qaSystems'>,
  category: ActivityCategory,
  summary: string,
  createdAt: number = Date.now(),
) {
  await ctx.db.insert('qaActivityLogs', {
    systemId,
    category,
    summary: trimCap(summary, 240),
    createdAt,
  });
}

export const verifyAccess = query({
  args: { passcode: v.string() },
  handler: async (_ctx, args) => {
    try {
      requirePasscode(args.passcode);
      return { ok: true as const };
    } catch (err) {
      return {
        ok: false as const,
        reason: err instanceof Error ? err.message : 'Invalid passcode.',
      };
    }
  },
});

export const getWorkspace = query({
  args: { passcode: v.string() },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const [systems, milestones, testCases, bugs, rawMeetings, categories, rawLogs] = await Promise.all([
      ctx.db.query('qaSystems').withIndex('by_updated').order('desc').collect(),
      ctx.db.query('qaMilestones').collect(),
      ctx.db.query('qaTestCases').collect(),
      ctx.db.query('qaBugs').collect(),
      ctx.db.query('qaMeetings').collect(),
      ctx.db.query('qaCategories').collect(),
      ctx.db.query('qaActivityLogs').collect(),
    ]);

    const activeMilestones = milestones.filter((m) => m.deletedAt === undefined);
    const activeTestCases = testCases.filter((t) => t.deletedAt === undefined);
    const activeBugs = bugs.filter((b) => b.deletedAt === undefined);
    const activeMeetings = rawMeetings.filter((m) => m.deletedAt === undefined);

    const resolvedTestCases = await Promise.all(
      activeTestCases.map(async (t) => ({
        id: t._id,
        systemId: t.systemId,
        code: t.code,
        module: t.module,
        testType: t.testType ?? 'FUNC',
        roleScope: t.roleScope ?? '',
        preconditions: t.preconditions ?? '',
        steps: t.steps ?? '',
        testData: t.testData ?? '',
        priority: t.priority ?? 'Medium',
        scenario: t.scenario,
        expectedResult: t.expectedResult,
        actualResult: t.actualResult ?? '',
        bugTicket: t.bugTicket ?? '',
        testedBy: t.testedBy ?? '',
        dateTested: t.dateTested ?? '',
        status: t.status,
        notes: t.notes,
        screenshots: await Promise.all(
          (t.screenshots ?? []).map(async (s) => ({
            storageId: s.storageId as string,
            fileName: s.fileName,
            fileType: s.fileType,
            fileSize: s.fileSize,
            url: await ctx.storage.getUrl(s.storageId),
            createdAt: s.createdAt,
          })),
        ),
        updatedAt: t.updatedAt,
        categoryIds: t.categoryIds ?? [],
      })),
    );

    const meetings = await Promise.all(
      activeMeetings
        .sort((a, b) => b.meetingDate.localeCompare(a.meetingDate) || b.createdAt - a.createdAt)
        .map(async (m) => ({
          id: m._id,
          systemId: m.systemId,
          title: m.title,
          meetingDate: m.meetingDate,
          attendees: m.attendees,
          summary: m.summary,
          fileName: m.fileName,
          fileType: m.fileType,
          fileSize: m.fileSize,
          fileUrl: m.storageId ? await ctx.storage.getUrl(m.storageId) : null,
          createdAt: m.createdAt,
          updatedAt: m.updatedAt,
          categoryIds: m.categoryIds ?? [],
        })),
    );

    const trash = [
      ...milestones
        .filter((m) => m.deletedAt !== undefined)
        .map((m) => ({
          id: m._id as string,
          systemId: m.systemId as string,
          kind: 'milestone' as const,
          code: undefined as string | undefined,
          title: m.title,
          subtitle: [m.phase, m.targetDate].filter(Boolean).join(' · '),
          status: m.status as string,
          deletedAt: m.deletedAt!,
        })),
      ...testCases
        .filter((t) => t.deletedAt !== undefined)
        .map((t) => ({
          id: t._id as string,
          systemId: t.systemId as string,
          kind: 'testCase' as const,
          code: t.code as string | undefined,
          title: t.scenario,
          subtitle: t.module,
          status: t.status as string,
          deletedAt: t.deletedAt!,
        })),
      ...bugs
        .filter((b) => b.deletedAt !== undefined)
        .map((b) => ({
          id: b._id as string,
          systemId: b.systemId as string,
          kind: 'bug' as const,
          code: (b.testCaseCode || undefined) as string | undefined,
          title: b.title,
          subtitle: `${b.severity} severity`,
          status: b.status as string,
          deletedAt: b.deletedAt!,
        })),
      ...rawMeetings
        .filter((m) => m.deletedAt !== undefined)
        .map((m) => ({
          id: m._id as string,
          systemId: m.systemId as string,
          kind: 'meeting' as const,
          code: undefined as string | undefined,
          title: m.title,
          subtitle: m.meetingDate,
          status: m.fileName ? 'Has file' : 'Minutes',
          deletedAt: m.deletedAt!,
        })),
    ].sort((a, b) => b.deletedAt - a.deletedAt);

    return {
      systems: systems.map((s) => ({
        id: s._id,
        name: s.name,
        code: s.code,
        environmentUrl: s.environmentUrl,
        owner: s.owner,
        version: s.version,
        phase: s.phase,
        notes: s.notes,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
      })),
      milestones: activeMilestones
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((m) => ({
          id: m._id,
          systemId: m.systemId,
          title: m.title,
          phase: m.phase ?? '',
          targetDate: m.targetDate,
          status: m.status,
          owner: m.owner,
          notes: m.notes,
          sortOrder: m.sortOrder,
          updatedAt: m.updatedAt,
          categoryIds: m.categoryIds ?? [],
        })),
      testCases: resolvedTestCases,
      bugs: activeBugs
        .sort((a, b) => b.createdAt - a.createdAt)
        .map((b) => ({
          id: b._id,
          systemId: b.systemId,
          title: b.title,
          severity: b.severity,
          status: b.status,
          testCaseCode: b.testCaseCode,
          stepsToReproduce: b.stepsToReproduce,
          actualResult: b.actualResult,
          expectedResult: b.expectedResult,
          createdAt: b.createdAt,
          updatedAt: b.updatedAt,
          categoryIds: b.categoryIds ?? [],
        })),
      meetings,
      categories: categories
        .sort((a, b) => a.createdAt - b.createdAt)
        .map((c) => ({
          id: c._id,
          systemId: c.systemId,
          scope: c.scope,
          name: c.name,
          color: c.color,
          createdAt: c.createdAt,
        })),
      trash,
      activityLogs: rawLogs
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 200)
        .map((l) => ({
          id: l._id as string,
          systemId: l.systemId as string,
          category: l.category,
          summary: l.summary,
          createdAt: l.createdAt,
        })),
    };
  },
});

export const createSystem = mutation({
  args: {
    passcode: v.string(),
    name: v.string(),
    code: v.string(),
    environmentUrl: v.string(),
    owner: v.string(),
    version: v.string(),
    phase: phaseValidator,
    notes: v.string(),
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const now = Date.now();
    const id = await ctx.db.insert('qaSystems', {
      name: trimCap(args.name, 100),
      code: trimCap(args.code, 20).toUpperCase(),
      environmentUrl: trimCap(args.environmentUrl, 240),
      owner: trimCap(args.owner, 80),
      version: trimCap(args.version, 40),
      phase: args.phase,
      notes: trimCap(args.notes, 600),
      createdAt: now,
      updatedAt: now,
    });
    await recordActivity(ctx, id, 'system', `Registered system ${trimCap(args.code, 20).toUpperCase()} (${trimCap(args.name, 100)})`, now);
    return id;
  },
});

export const updateSystemPhase = mutation({
  args: {
    passcode: v.string(),
    systemId: v.id('qaSystems'),
    phase: phaseValidator,
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const now = Date.now();
    await ctx.db.patch(args.systemId, { phase: args.phase, updatedAt: now });
    const label = args.phase === 'Signed Off' ? 'Released (Signed Off)' : args.phase === 'On Hold' ? 'Development' : args.phase;
    await recordActivity(ctx, args.systemId, 'phase', `Moved project phase to ${label}`, now);
  },
});

export const updateSystemName = mutation({
  args: {
    passcode: v.string(),
    systemId: v.id('qaSystems'),
    name: v.string(),
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const system = await ctx.db.get(args.systemId);
    if (!system) throw new Error('System not found.');
    await ctx.db.patch(args.systemId, { name: cleanSystemName(args.name), updatedAt: Date.now() });
  },
});

export const updateSystem = mutation({
  args: {
    passcode: v.string(),
    systemId: v.id('qaSystems'),
    name: v.string(),
    code: v.string(),
    environmentUrl: v.string(),
    owner: v.string(),
    version: v.string(),
    notes: v.string(),
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const system = await ctx.db.get(args.systemId);
    if (!system) throw new Error('System not found.');
    const name = cleanSystemName(args.name);
    const code = trimCap(args.code, 20).toUpperCase();
    if (code.length < 2) throw new Error('Short code must be at least 2 characters.');
    await ctx.db.patch(args.systemId, {
      name,
      code,
      environmentUrl: trimCap(args.environmentUrl, 240),
      owner: trimCap(args.owner, 80),
      version: trimCap(args.version, 40),
      notes: trimCap(args.notes, 600),
      updatedAt: Date.now(),
    });
  },
});

export const deleteSystem = mutation({
  args: {
    passcode: v.string(),
    systemId: v.id('qaSystems'),
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const [milestones, testCases, bugs, meetings, categories, logs] = await Promise.all([
      ctx.db.query('qaMilestones').withIndex('by_system', (q) => q.eq('systemId', args.systemId)).collect(),
      ctx.db.query('qaTestCases').withIndex('by_system', (q) => q.eq('systemId', args.systemId)).collect(),
      ctx.db.query('qaBugs').withIndex('by_system', (q) => q.eq('systemId', args.systemId)).collect(),
      ctx.db.query('qaMeetings').withIndex('by_system', (q) => q.eq('systemId', args.systemId)).collect(),
      ctx.db.query('qaCategories').withIndex('by_system_scope', (q) => q.eq('systemId', args.systemId)).collect(),
      ctx.db.query('qaActivityLogs').withIndex('by_system', (q) => q.eq('systemId', args.systemId)).collect(),
    ]);
    await Promise.all([
      ...categories.map((c) => ctx.db.delete(c._id)),
      ...milestones.map((m) => ctx.db.delete(m._id)),
      ...testCases.flatMap((t) => (t.screenshots ?? []).map((s) => ctx.storage.delete(s.storageId))),
      ...testCases.map((t) => ctx.db.delete(t._id)),
      ...bugs.map((b) => ctx.db.delete(b._id)),
      ...meetings.map((m) => (m.storageId ? ctx.storage.delete(m.storageId) : Promise.resolve())),
      ...meetings.map((m) => ctx.db.delete(m._id)),
      ...logs.map((l) => ctx.db.delete(l._id)),
    ]);
    await ctx.db.delete(args.systemId);
  },
});

export const createMilestone = mutation({
  args: {
    passcode: v.string(),
    systemId: v.id('qaSystems'),
    title: v.string(),
    phase: v.optional(v.string()),
    targetDate: v.string(),
    status: milestoneStatusValidator,
    owner: v.string(),
    notes: v.string(),
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const existing = await ctx.db
      .query('qaMilestones')
      .withIndex('by_system', (q) => q.eq('systemId', args.systemId))
      .collect();
    const now = Date.now();
    await ctx.db.patch(args.systemId, { updatedAt: now });
    return ctx.db.insert('qaMilestones', {
      systemId: args.systemId,
      title: trimCap(args.title, 120),
      phase: args.phase ? trimCap(args.phase, 40) : 'Phase 1',
      targetDate: trimCap(args.targetDate, 20),
      status: args.status,
      owner: trimCap(args.owner, 80),
      notes: trimCap(args.notes, 400),
      sortOrder: existing.length,
      updatedAt: now,
    });
  },
});

export const updateMilestone = mutation({
  args: {
    passcode: v.string(),
    milestoneId: v.id('qaMilestones'),
    title: v.string(),
    phase: v.string(),
    targetDate: v.string(),
    status: milestoneStatusValidator,
    owner: v.string(),
    notes: v.string(),
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const existing = await ctx.db.get(args.milestoneId);
    if (!existing) throw new Error('Milestone not found.');
    const title = trimCap(args.title, 120);
    if (title.length < 2) throw new Error('Milestone title must be at least 2 characters.');
    const now = Date.now();
    await ctx.db.patch(args.milestoneId, {
      title,
      phase: trimCap(args.phase, 40) || 'Phase 1',
      targetDate: trimCap(args.targetDate, 20),
      status: args.status,
      owner: trimCap(args.owner, 80),
      notes: trimCap(args.notes, 400),
      updatedAt: now,
    });
    await ctx.db.patch(existing.systemId, { updatedAt: now });
  },
});

export const updateMilestonePhase = mutation({
  args: {
    passcode: v.string(),
    milestoneId: v.id('qaMilestones'),
    phase: v.string(),
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    await ctx.db.patch(args.milestoneId, { phase: trimCap(args.phase, 40), updatedAt: Date.now() });
  },
});

export const updateMilestoneStatus = mutation({
  args: {
    passcode: v.string(),
    milestoneId: v.id('qaMilestones'),
    status: milestoneStatusValidator,
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const doc = await ctx.db.get(args.milestoneId);
    const now = Date.now();
    await ctx.db.patch(args.milestoneId, { status: args.status, updatedAt: now });
    if (doc) await recordActivity(ctx, doc.systemId, 'milestone', `Milestone “${doc.title}” marked ${args.status}`, now);
  },
});

export const deleteMilestone = mutation({
  args: { passcode: v.string(), milestoneId: v.id('qaMilestones') },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const doc = await ctx.db.get(args.milestoneId);
    if (!doc) return;
    const now = Date.now();
    await ctx.db.patch(args.milestoneId, { deletedAt: now });
    await recordActivity(ctx, doc.systemId, 'trash', `Moved milestone “${doc.title}” to Trash`, now);
  },
});

export const createTestCase = mutation({
  args: {
    passcode: v.string(),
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
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const now = Date.now();
    await ctx.db.patch(args.systemId, { updatedAt: now });
    return ctx.db.insert('qaTestCases', {
      systemId: args.systemId,
      code: trimCap(args.code, 24),
      module: trimCap(args.module, 80),
      testType: args.testType ?? 'FUNC',
      roleScope: args.roleScope ? trimCap(args.roleScope, 40) : '',
      preconditions: args.preconditions ? trimCap(args.preconditions, 240) : '',
      steps: args.steps ? trimCap(args.steps, 600) : '',
      testData: args.testData ? trimCap(args.testData, 240) : '',
      priority: args.priority ?? 'Medium',
      scenario: trimCap(args.scenario, 400),
      expectedResult: trimCap(args.expectedResult, 300),
      actualResult: args.actualResult ? trimCap(args.actualResult, 400) : '',
      bugTicket: args.bugTicket ? trimCap(args.bugTicket, 40) : '',
      testedBy: args.testedBy ? trimCap(args.testedBy, 60) : '',
      dateTested: args.dateTested ? trimCap(args.dateTested, 24) : '',
      status: args.status,
      notes: trimCap(args.notes, 400),
      updatedAt: now,
    });
  },
});

export const updateTestCase = mutation({
  args: {
    passcode: v.string(),
    testCaseId: v.id('qaTestCases'),
    module: v.optional(v.string()),
    testType: v.optional(testCaseTypeValidator),
    roleScope: v.optional(v.string()),
    preconditions: v.optional(v.string()),
    steps: v.optional(v.string()),
    testData: v.optional(v.string()),
    priority: v.optional(testCasePriorityValidator),
    scenario: v.optional(v.string()),
    expectedResult: v.optional(v.string()),
    actualResult: v.optional(v.string()),
    bugTicket: v.optional(v.string()),
    testedBy: v.optional(v.string()),
    dateTested: v.optional(v.string()),
    notes: v.optional(v.string()),
    status: v.optional(testCaseStatusValidator),
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const patch: Record<string, unknown> = { updatedAt: Date.now() };
    if (args.module !== undefined && args.module.trim()) patch.module = trimCap(args.module, 80);
    if (args.testType !== undefined) patch.testType = args.testType;
    if (args.roleScope !== undefined) patch.roleScope = trimCap(args.roleScope, 40);
    if (args.preconditions !== undefined) patch.preconditions = trimCap(args.preconditions, 240);
    if (args.steps !== undefined) patch.steps = trimCap(args.steps, 600);
    if (args.testData !== undefined) patch.testData = trimCap(args.testData, 240);
    if (args.priority !== undefined) patch.priority = args.priority;
    if (args.scenario !== undefined) patch.scenario = trimCap(args.scenario, 400);
    if (args.expectedResult !== undefined) patch.expectedResult = trimCap(args.expectedResult, 300);
    if (args.actualResult !== undefined) patch.actualResult = trimCap(args.actualResult, 400);
    if (args.bugTicket !== undefined) patch.bugTicket = trimCap(args.bugTicket, 40);
    if (args.testedBy !== undefined) patch.testedBy = trimCap(args.testedBy, 60);
    if (args.dateTested !== undefined) patch.dateTested = trimCap(args.dateTested, 24);
    if (args.notes !== undefined) patch.notes = trimCap(args.notes, 400);
    if (args.status !== undefined) {
      patch.status = args.status;
      if (args.dateTested === undefined && args.status !== 'Pending') {
        patch.dateTested = new Date().toISOString().slice(0, 10);
      }
    }
    await ctx.db.patch(args.testCaseId, patch);
    if (args.status !== undefined) {
      const doc = await ctx.db.get(args.testCaseId);
      if (doc) await recordActivity(ctx, doc.systemId, 'testCase', `Test case ${doc.code} marked ${args.status}`);
    }
  },
});

export const updateTestCaseStatus = mutation({
  args: {
    passcode: v.string(),
    testCaseId: v.id('qaTestCases'),
    status: testCaseStatusValidator,
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    await ctx.db.patch(args.testCaseId, { status: args.status, updatedAt: Date.now() });
  },
});

const MAX_TEST_CASE_SCREENSHOTS = 6;
const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;
const ALLOWED_SCREENSHOT_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

export const generateTestCaseUploadUrl = mutation({
  args: { passcode: v.string() },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    return ctx.storage.generateUploadUrl();
  },
});

export const addTestCaseScreenshot = mutation({
  args: {
    passcode: v.string(),
    testCaseId: v.id('qaTestCases'),
    storageId: v.id('_storage'),
    fileName: v.string(),
    fileType: v.string(),
    fileSize: v.number(),
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const doc = await ctx.db.get(args.testCaseId);
    if (!doc) {
      await ctx.storage.delete(args.storageId);
      throw new Error('Test case not found.');
    }
    const existing = doc.screenshots ?? [];
    if (existing.length >= MAX_TEST_CASE_SCREENSHOTS) {
      await ctx.storage.delete(args.storageId);
      throw new Error(`Up to ${MAX_TEST_CASE_SCREENSHOTS} screenshots per test case.`);
    }
    const fileType = args.fileType.trim().toLowerCase();
    if (!ALLOWED_SCREENSHOT_TYPES.has(fileType)) {
      await ctx.storage.delete(args.storageId);
      throw new Error('Only PNG, JPEG, WebP, or GIF screenshots are supported.');
    }
    if (args.fileSize <= 0 || args.fileSize > MAX_SCREENSHOT_BYTES) {
      await ctx.storage.delete(args.storageId);
      throw new Error('Screenshot must be 5 MB or smaller.');
    }
    const now = Date.now();
    const next = [
      ...existing,
      {
        storageId: args.storageId,
        fileName: trimCap(args.fileName || 'screenshot.png', 160),
        fileType,
        fileSize: args.fileSize,
        createdAt: now,
      },
    ];
    await ctx.db.patch(args.testCaseId, { screenshots: next, updatedAt: now });
    await ctx.db.patch(doc.systemId, { updatedAt: now });
    await recordActivity(ctx, doc.systemId, 'testCase', `Attached screenshot to ${doc.code}`, now);
  },
});

export const removeTestCaseScreenshot = mutation({
  args: {
    passcode: v.string(),
    testCaseId: v.id('qaTestCases'),
    storageId: v.id('_storage'),
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const doc = await ctx.db.get(args.testCaseId);
    if (!doc) throw new Error('Test case not found.');
    const existing = doc.screenshots ?? [];
    if (!existing.some((s) => s.storageId === args.storageId)) return;
    const next = existing.filter((s) => s.storageId !== args.storageId);
    const now = Date.now();
    await ctx.storage.delete(args.storageId);
    await ctx.db.patch(args.testCaseId, { screenshots: next, updatedAt: now });
    await ctx.db.patch(doc.systemId, { updatedAt: now });
    await recordActivity(ctx, doc.systemId, 'testCase', `Removed screenshot from ${doc.code}`, now);
  },
});

export const deleteTestCase = mutation({
  args: { passcode: v.string(), testCaseId: v.id('qaTestCases') },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const doc = await ctx.db.get(args.testCaseId);
    if (!doc) return;
    const now = Date.now();
    await ctx.db.patch(args.testCaseId, { deletedAt: now });
    await recordActivity(ctx, doc.systemId, 'trash', `Moved test case ${doc.code} to Trash`, now);
  },
});

export const createBug = mutation({
  args: {
    passcode: v.string(),
    systemId: v.id('qaSystems'),
    title: v.string(),
    severity: bugSeverityValidator,
    status: bugStatusValidator,
    testCaseCode: v.string(),
    stepsToReproduce: v.string(),
    actualResult: v.string(),
    expectedResult: v.string(),
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const now = Date.now();
    await ctx.db.patch(args.systemId, { updatedAt: now });
    return ctx.db.insert('qaBugs', {
      systemId: args.systemId,
      title: trimCap(args.title, 140),
      severity: args.severity,
      status: args.status,
      testCaseCode: trimCap(args.testCaseCode, 24),
      stepsToReproduce: trimCap(args.stepsToReproduce, 800),
      actualResult: trimCap(args.actualResult, 400),
      expectedResult: trimCap(args.expectedResult, 400),
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const updateBug = mutation({
  args: {
    passcode: v.string(),
    bugId: v.id('qaBugs'),
    title: v.string(),
    severity: bugSeverityValidator,
    status: bugStatusValidator,
    testCaseCode: v.string(),
    stepsToReproduce: v.string(),
    actualResult: v.string(),
    expectedResult: v.string(),
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const existing = await ctx.db.get(args.bugId);
    if (!existing) throw new Error('Defect not found.');
    const title = trimCap(args.title, QA_CAPS.bugTitle);
    if (title.length < 3) throw new Error('Defect title must be at least 3 characters.');
    const now = Date.now();
    await ctx.db.patch(args.bugId, {
      title,
      severity: args.severity,
      status: args.status,
      testCaseCode: trimCap(args.testCaseCode, QA_CAPS.bugTestCaseCode),
      stepsToReproduce: trimCap(args.stepsToReproduce, QA_CAPS.bugSteps),
      actualResult: trimCap(args.actualResult, QA_CAPS.bugActual),
      expectedResult: trimCap(args.expectedResult, QA_CAPS.bugExpected),
      updatedAt: now,
    });
    await ctx.db.patch(existing.systemId, { updatedAt: now });
  },
});

export const updateBugStatus = mutation({
  args: {
    passcode: v.string(),
    bugId: v.id('qaBugs'),
    status: bugStatusValidator,
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const doc = await ctx.db.get(args.bugId);
    const now = Date.now();
    await ctx.db.patch(args.bugId, { status: args.status, updatedAt: now });
    if (doc) await recordActivity(ctx, doc.systemId, 'bug', `Defect “${doc.title}” moved to ${args.status}`, now);
  },
});

export const deleteBug = mutation({
  args: { passcode: v.string(), bugId: v.id('qaBugs') },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const doc = await ctx.db.get(args.bugId);
    if (!doc) return;
    const now = Date.now();
    await ctx.db.patch(args.bugId, { deletedAt: now });
    await recordActivity(ctx, doc.systemId, 'trash', `Moved defect “${doc.title}” to Trash`, now);
  },
});

/**
 * Bulk import from the Excel importer. Items already stored for this system (same milestone title,
 * test case code, or bug ticket + title, ignoring case and spacing) are skipped, so importing the
 * same workbook twice adds nothing the second time.
 */
export const importSystemData = mutation({
  args: {
    passcode: v.string(),
    systemId: v.id('qaSystems'),
    milestones: v.array(
      v.object({
        title: v.string(),
        phase: v.optional(v.string()),
        targetDate: v.string(),
        status: milestoneStatusValidator,
        owner: v.string(),
        notes: v.string(),
      }),
    ),
    testCases: v.array(
      v.object({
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
      }),
    ),
    bugs: v.array(
      v.object({
        title: v.string(),
        severity: bugSeverityValidator,
        status: bugStatusValidator,
        testCaseCode: v.string(),
        stepsToReproduce: v.string(),
        actualResult: v.string(),
        expectedResult: v.string(),
      }),
    ),
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    if (
      args.milestones.length > MAX_IMPORT_ITEMS ||
      args.testCases.length > MAX_IMPORT_ITEMS ||
      args.bugs.length > MAX_IMPORT_ITEMS
    ) {
      throw new Error(`An import can carry at most ${MAX_IMPORT_ITEMS} milestones, test cases and bugs each.`);
    }
    const system = await ctx.db.get(args.systemId);
    if (!system) throw new Error('System not found.');

    const [existingMilestones, existingCases, existingBugs] = await Promise.all([
      ctx.db.query('qaMilestones').withIndex('by_system', (q) => q.eq('systemId', args.systemId)).collect(),
      ctx.db.query('qaTestCases').withIndex('by_system', (q) => q.eq('systemId', args.systemId)).collect(),
      ctx.db.query('qaBugs').withIndex('by_system', (q) => q.eq('systemId', args.systemId)).collect(),
    ]);

    // Same trimming and length caps as the single-item mutations; rows missing a required field are dropped.
    const { milestones, testCases, bugs } = normalizeImportRows(args);

    const activeExistingMilestones = existingMilestones.filter((m) => m.deletedAt === undefined);
    const activeExistingCases = existingCases.filter((t) => t.deletedAt === undefined);
    const activeExistingBugs = existingBugs.filter((b) => b.deletedAt === undefined);

    const newMilestones = selectNewItems(milestones, new Set(activeExistingMilestones.map((m) => milestoneKey(m.title))), (m) => milestoneKey(m.title));
    const newCases = selectNewItems(testCases, new Set(activeExistingCases.map((t) => testCaseKey(t.code))), (t) => testCaseKey(t.code));
    const newBugs = selectNewItems(bugs, new Set(activeExistingBugs.map((b) => bugKey(b.testCaseCode, b.title))), (b) => bugKey(b.testCaseCode, b.title));

    const now = Date.now();
    let sortOrder = existingMilestones.length;
    for (const m of newMilestones) {
      await ctx.db.insert('qaMilestones', { systemId: args.systemId, ...m, sortOrder: sortOrder++, updatedAt: now });
    }
    for (const t of newCases) {
      await ctx.db.insert('qaTestCases', { systemId: args.systemId, ...t, updatedAt: now });
    }
    for (const b of newBugs) {
      await ctx.db.insert('qaBugs', { systemId: args.systemId, ...b, createdAt: now, updatedAt: now });
    }
    if (newMilestones.length + newCases.length + newBugs.length > 0) {
      await ctx.db.patch(args.systemId, { updatedAt: now });
      await recordActivity(
        ctx,
        args.systemId,
        'import',
        `Imported ${newMilestones.length} milestones, ${newCases.length} test cases, ${newBugs.length} defects`,
        now,
      );
    }

    return {
      milestonesAdded: newMilestones.length,
      milestonesSkipped: args.milestones.length - newMilestones.length,
      testCasesAdded: newCases.length,
      testCasesSkipped: args.testCases.length - newCases.length,
      bugsAdded: newBugs.length,
      bugsSkipped: args.bugs.length - newBugs.length,
    };
  },
});

export const generateMeetingUploadUrl = mutation({
  args: { passcode: v.string() },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    return ctx.storage.generateUploadUrl();
  },
});

export const createMeeting = mutation({
  args: {
    passcode: v.string(),
    systemId: v.id('qaSystems'),
    title: v.string(),
    meetingDate: v.string(),
    attendees: v.string(),
    summary: v.string(),
    fileName: v.optional(v.string()),
    fileType: v.optional(v.string()),
    fileSize: v.optional(v.number()),
    storageId: v.optional(v.id('_storage')),
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const now = Date.now();
    await ctx.db.patch(args.systemId, { updatedAt: now });
    return ctx.db.insert('qaMeetings', {
      systemId: args.systemId,
      title: trimCap(args.title, 140),
      meetingDate: trimCap(args.meetingDate, 20),
      attendees: trimCap(args.attendees, 240),
      summary: trimCap(args.summary, 1500),
      fileName: args.fileName ? trimCap(args.fileName, 160) : undefined,
      fileType: args.fileType ? trimCap(args.fileType, 120) : undefined,
      fileSize: args.fileSize,
      storageId: args.storageId,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const updateMeeting = mutation({
  args: {
    passcode: v.string(),
    meetingId: v.id('qaMeetings'),
    title: v.string(),
    meetingDate: v.string(),
    attendees: v.string(),
    summary: v.string(),
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const existing = await ctx.db.get(args.meetingId);
    if (!existing) throw new Error('Meeting minutes not found.');
    const title = trimCap(args.title, 140);
    if (title.length < 2) throw new Error('Meeting title must be at least 2 characters.');
    const meetingDate = trimCap(args.meetingDate, 20);
    if (meetingDate.length < 4) throw new Error('Meeting date is required.');
    const now = Date.now();
    await ctx.db.patch(args.meetingId, {
      title,
      meetingDate,
      attendees: trimCap(args.attendees, 240),
      summary: trimCap(args.summary, 1500),
      updatedAt: now,
    });
    await ctx.db.patch(existing.systemId, { updatedAt: now });
  },
});

export const deleteMeeting = mutation({
  args: { passcode: v.string(), meetingId: v.id('qaMeetings') },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const doc = await ctx.db.get(args.meetingId);
    if (!doc) return;
    await ctx.db.patch(args.meetingId, { deletedAt: Date.now() });
  },
});

// ---------------------------------------------------------------------------
// Trash: restore soft-deleted items, permanently delete one, or empty Trash.
// ---------------------------------------------------------------------------

export const restoreTrashItem = mutation({
  args: {
    passcode: v.string(),
    kind: trashKindValidator,
    itemId: v.string(),
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const now = Date.now();
    switch (args.kind) {
      case 'milestone': {
        const id = ctx.db.normalizeId('qaMilestones', args.itemId);
        const doc = id ? await ctx.db.get(id) : null;
        if (!id || !doc) throw new Error('Milestone not found.');
        await ctx.db.patch(id, { deletedAt: undefined, updatedAt: now });
        await ctx.db.patch(doc.systemId, { updatedAt: now });
        await recordActivity(ctx, doc.systemId, 'trash', `Restored milestone “${doc.title}” from Trash`, now);
        return;
      }
      case 'testCase': {
        const id = ctx.db.normalizeId('qaTestCases', args.itemId);
        const doc = id ? await ctx.db.get(id) : null;
        if (!id || !doc) throw new Error('Test case not found.');
        await ctx.db.patch(id, { deletedAt: undefined, updatedAt: now });
        await ctx.db.patch(doc.systemId, { updatedAt: now });
        await recordActivity(ctx, doc.systemId, 'trash', `Restored test case ${doc.code} from Trash`, now);
        return;
      }
      case 'bug': {
        const id = ctx.db.normalizeId('qaBugs', args.itemId);
        const doc = id ? await ctx.db.get(id) : null;
        if (!id || !doc) throw new Error('Defect not found.');
        await ctx.db.patch(id, { deletedAt: undefined, updatedAt: now });
        await ctx.db.patch(doc.systemId, { updatedAt: now });
        await recordActivity(ctx, doc.systemId, 'trash', `Restored defect “${doc.title}” from Trash`, now);
        return;
      }
      case 'meeting': {
        const id = ctx.db.normalizeId('qaMeetings', args.itemId);
        const doc = id ? await ctx.db.get(id) : null;
        if (!id || !doc) throw new Error('Meeting minutes not found.');
        await ctx.db.patch(id, { deletedAt: undefined, updatedAt: now });
        await ctx.db.patch(doc.systemId, { updatedAt: now });
        await recordActivity(ctx, doc.systemId, 'trash', `Restored minutes “${doc.title}” from Trash`, now);
        return;
      }
    }
  },
});

export const purgeTrashItem = mutation({
  args: {
    passcode: v.string(),
    kind: trashKindValidator,
    itemId: v.string(),
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    switch (args.kind) {
      case 'milestone': {
        const id = ctx.db.normalizeId('qaMilestones', args.itemId);
        if (id && (await ctx.db.get(id))) await ctx.db.delete(id);
        return;
      }
      case 'testCase': {
        const id = ctx.db.normalizeId('qaTestCases', args.itemId);
        const doc = id ? await ctx.db.get(id) : null;
        if (doc?.screenshots?.length) {
          await Promise.all(doc.screenshots.map((s) => ctx.storage.delete(s.storageId)));
        }
        if (id && doc) await ctx.db.delete(id);
        return;
      }
      case 'bug': {
        const id = ctx.db.normalizeId('qaBugs', args.itemId);
        if (id && (await ctx.db.get(id))) await ctx.db.delete(id);
        return;
      }
      case 'meeting': {
        const id = ctx.db.normalizeId('qaMeetings', args.itemId);
        const doc = id ? await ctx.db.get(id) : null;
        if (doc?.storageId) await ctx.storage.delete(doc.storageId);
        if (id && doc) await ctx.db.delete(id);
        return;
      }
    }
  },
});

export const emptyTrash = mutation({
  args: {
    passcode: v.string(),
    systemId: v.id('qaSystems'),
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const [milestones, testCases, bugs, meetings] = await Promise.all([
      ctx.db.query('qaMilestones').withIndex('by_system', (q) => q.eq('systemId', args.systemId)).collect(),
      ctx.db.query('qaTestCases').withIndex('by_system', (q) => q.eq('systemId', args.systemId)).collect(),
      ctx.db.query('qaBugs').withIndex('by_system', (q) => q.eq('systemId', args.systemId)).collect(),
      ctx.db.query('qaMeetings').withIndex('by_system', (q) => q.eq('systemId', args.systemId)).collect(),
    ]);
    let purged = 0;
    for (const m of milestones) {
      if (m.deletedAt !== undefined) {
        await ctx.db.delete(m._id);
        purged++;
      }
    }
    for (const t of testCases) {
      if (t.deletedAt !== undefined) {
        if (t.screenshots?.length) {
          await Promise.all(t.screenshots.map((s) => ctx.storage.delete(s.storageId)));
        }
        await ctx.db.delete(t._id);
        purged++;
      }
    }
    for (const b of bugs) {
      if (b.deletedAt !== undefined) {
        await ctx.db.delete(b._id);
        purged++;
      }
    }
    for (const m of meetings) {
      if (m.deletedAt !== undefined) {
        if (m.storageId) await ctx.storage.delete(m.storageId);
        await ctx.db.delete(m._id);
        purged++;
      }
    }
    return { purged };
  },
});

// ---------------------------------------------------------------------------
// Categories: user-defined labels per system and per tab (Plane-style).
// ---------------------------------------------------------------------------

async function categoriesInScope(ctx: MutationCtx, systemId: Id<'qaSystems'>, scope: CategoryScope) {
  return ctx.db
    .query('qaCategories')
    .withIndex('by_system_scope', (q) => q.eq('systemId', systemId).eq('scope', scope))
    .collect();
}

/** Resolve an item id for the scope's table and return its system plus a typed patch. */
async function loadScopedItem(ctx: MutationCtx, scope: CategoryScope, itemId: string) {
  switch (scope) {
    case 'bugs': {
      const id = ctx.db.normalizeId('qaBugs', itemId);
      const doc = id ? await ctx.db.get(id) : null;
      if (!id || !doc) return null;
      return { doc, setIds: (ids: Id<'qaCategories'>[]) => ctx.db.patch(id, { categoryIds: ids }) };
    }
    case 'testCases': {
      const id = ctx.db.normalizeId('qaTestCases', itemId);
      const doc = id ? await ctx.db.get(id) : null;
      if (!id || !doc) return null;
      return { doc, setIds: (ids: Id<'qaCategories'>[]) => ctx.db.patch(id, { categoryIds: ids }) };
    }
    case 'meetings': {
      const id = ctx.db.normalizeId('qaMeetings', itemId);
      const doc = id ? await ctx.db.get(id) : null;
      if (!id || !doc) return null;
      return { doc, setIds: (ids: Id<'qaCategories'>[]) => ctx.db.patch(id, { categoryIds: ids }) };
    }
    case 'milestones': {
      const id = ctx.db.normalizeId('qaMilestones', itemId);
      const doc = id ? await ctx.db.get(id) : null;
      if (!id || !doc) return null;
      return { doc, setIds: (ids: Id<'qaCategories'>[]) => ctx.db.patch(id, { categoryIds: ids }) };
    }
  }
}

async function itemsInScope(ctx: MutationCtx, systemId: Id<'qaSystems'>, scope: CategoryScope) {
  switch (scope) {
    case 'bugs':
      return ctx.db.query('qaBugs').withIndex('by_system', (q) => q.eq('systemId', systemId)).collect();
    case 'testCases':
      return ctx.db.query('qaTestCases').withIndex('by_system', (q) => q.eq('systemId', systemId)).collect();
    case 'meetings':
      return ctx.db.query('qaMeetings').withIndex('by_system', (q) => q.eq('systemId', systemId)).collect();
    case 'milestones':
      return ctx.db.query('qaMilestones').withIndex('by_system', (q) => q.eq('systemId', systemId)).collect();
  }
}

export const createCategory = mutation({
  args: {
    passcode: v.string(),
    systemId: v.id('qaSystems'),
    scope: categoryScopeValidator,
    name: v.string(),
    color: v.string(),
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    if (!(await ctx.db.get(args.systemId))) throw new Error('System not found.');
    const name = cleanCategoryName(args.name);
    const color = assertCategoryColor(args.color);
    const existing = await categoriesInScope(ctx, args.systemId, args.scope);
    if (existing.length >= MAX_CATEGORIES_PER_SCOPE) {
      throw new Error(`You can have up to ${MAX_CATEGORIES_PER_SCOPE} categories per tab.`);
    }
    assertUniqueCategoryName(name, existing.map((c) => ({ id: c._id, name: c.name })));
    const now = Date.now();
    return ctx.db.insert('qaCategories', {
      systemId: args.systemId,
      scope: args.scope,
      name,
      color,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const updateCategory = mutation({
  args: {
    passcode: v.string(),
    categoryId: v.id('qaCategories'),
    name: v.string(),
    color: v.string(),
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const category = await ctx.db.get(args.categoryId);
    if (!category) throw new Error('Category not found.');
    const name = cleanCategoryName(args.name);
    const color = assertCategoryColor(args.color);
    const existing = await categoriesInScope(ctx, category.systemId, category.scope);
    assertUniqueCategoryName(
      name,
      existing.map((c) => ({ id: c._id, name: c.name })),
      category._id,
    );
    await ctx.db.patch(args.categoryId, { name, color, updatedAt: Date.now() });
  },
});

export const deleteCategory = mutation({
  args: { passcode: v.string(), categoryId: v.id('qaCategories') },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const category = await ctx.db.get(args.categoryId);
    if (!category) return;
    const items = await itemsInScope(ctx, category.systemId, category.scope);
    for (const item of items) {
      const ids = item.categoryIds ?? [];
      if (!ids.includes(category._id)) continue;
      const scoped = await loadScopedItem(ctx, category.scope, item._id);
      await scoped?.setIds(ids.filter((id) => id !== category._id));
    }
    await ctx.db.delete(args.categoryId);
  },
});

export const setItemCategories = mutation({
  args: {
    passcode: v.string(),
    scope: categoryScopeValidator,
    itemId: v.string(),
    categoryIds: v.array(v.id('qaCategories')),
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const scoped = await loadScopedItem(ctx, args.scope, args.itemId);
    if (!scoped) throw new Error('Item not found.');
    const allowed = await categoriesInScope(ctx, scoped.doc.systemId, args.scope);
    const ids = sanitizeCategoryIds(
      args.categoryIds,
      allowed.map((c) => c._id),
    ) as Id<'qaCategories'>[];
    await scoped.setIds(ids);
  },
});

const MAX_AUTO_PROPOSALS = MAX_CATEGORIES_PER_SCOPE;
const MAX_AUTO_ITEMS = 2000;

/**
 * Apply auto-categorize proposals in one transaction: reuse categories with the
 * same name, create missing ones (palette colors, within the per-tab cap), and
 * ADD tags to the listed items of this system. Never removes existing tags.
 */
export const applyAutoCategories = mutation({
  args: {
    passcode: v.string(),
    systemId: v.id('qaSystems'),
    scope: categoryScopeValidator,
    proposals: v.array(v.object({ name: v.string(), itemIds: v.array(v.string()) })),
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    if (!(await ctx.db.get(args.systemId))) throw new Error('System not found.');
    if (args.proposals.length > MAX_AUTO_PROPOSALS) throw new Error('Too many categories at once.');
    const totalItems = args.proposals.reduce((n, p) => n + p.itemIds.length, 0);
    if (totalItems > MAX_AUTO_ITEMS) throw new Error('Too many items at once.');

    const existing = await categoriesInScope(ctx, args.systemId, args.scope);
    const byName = new Map(existing.map((c) => [c.name.toLowerCase(), c._id] as const));
    let count = existing.length;
    let created = 0;
    const now = Date.now();

    // Resolve every proposal to a category id first.
    const wanted = new Map<string, Id<'qaCategories'>[]>();
    for (const proposal of args.proposals) {
      const name = cleanCategoryName(proposal.name);
      let id = byName.get(name.toLowerCase());
      if (!id) {
        if (count >= MAX_CATEGORIES_PER_SCOPE) continue;
        const used = new Set(existing.map((c) => c.color));
        const color = CATEGORY_COLORS.find((c) => !used.has(c)) ?? CATEGORY_COLORS[count % CATEGORY_COLORS.length];
        id = await ctx.db.insert('qaCategories', {
          systemId: args.systemId,
          scope: args.scope,
          name,
          color,
          createdAt: now,
          updatedAt: now,
        });
        existing.push({ _id: id, _creationTime: now, systemId: args.systemId, scope: args.scope, name, color, createdAt: now, updatedAt: now });
        byName.set(name.toLowerCase(), id);
        count++;
        created++;
      }
      for (const itemId of proposal.itemIds) {
        const list = wanted.get(itemId) ?? [];
        list.push(id);
        wanted.set(itemId, list);
      }
    }

    const allowed = existing.map((c) => c._id);
    let tagged = 0;
    for (const [itemId, add] of wanted) {
      const scoped = await loadScopedItem(ctx, args.scope, itemId);
      if (!scoped || scoped.doc.systemId !== args.systemId) continue;
      const current = scoped.doc.categoryIds ?? [];
      const next = sanitizeCategoryIds([...current, ...add], allowed) as Id<'qaCategories'>[];
      if (next.length === current.length && next.every((id, i) => id === current[i])) continue;
      await scoped.setIds(next);
      tagged++;
    }
    return { created, tagged };
  },
});
