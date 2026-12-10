import { mutation, query } from './_generated/server';
import { v } from 'convex/values';
import { requirePasscode } from './qaAuth';
import { MAX_IMPORT_ITEMS, bugKey, milestoneKey, selectNewItems, testCaseKey } from './qaImportKeys';
import { cleanSystemName } from './qaSystemName';
import {
  bugSeverityValidator,
  bugStatusValidator,
  milestoneStatusValidator,
  phaseValidator,
  testCaseStatusValidator,
  testCaseTypeValidator,
} from './schema';

const trimCap = (value: string, max: number) => value.trim().slice(0, max);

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
    const [systems, milestones, testCases, bugs, rawMeetings] = await Promise.all([
      ctx.db.query('qaSystems').withIndex('by_updated').order('desc').collect(),
      ctx.db.query('qaMilestones').collect(),
      ctx.db.query('qaTestCases').collect(),
      ctx.db.query('qaBugs').collect(),
      ctx.db.query('qaMeetings').collect(),
    ]);

    const meetings = await Promise.all(
      rawMeetings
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
        })),
    );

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
      milestones: milestones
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
        })),
      testCases: testCases.map((t) => ({
        id: t._id,
        systemId: t.systemId,
        code: t.code,
        module: t.module,
        testType: t.testType ?? 'FUNC',
        roleScope: t.roleScope ?? '',
        scenario: t.scenario,
        expectedResult: t.expectedResult,
        actualResult: t.actualResult ?? '',
        bugTicket: t.bugTicket ?? '',
        testedBy: t.testedBy ?? '',
        dateTested: t.dateTested ?? '',
        status: t.status,
        notes: t.notes,
        updatedAt: t.updatedAt,
      })),
      bugs: bugs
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
        })),
      meetings,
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
    await ctx.db.patch(args.systemId, { phase: args.phase, updatedAt: Date.now() });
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

export const deleteSystem = mutation({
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
    await Promise.all([
      ...milestones.map((m) => ctx.db.delete(m._id)),
      ...testCases.map((t) => ctx.db.delete(t._id)),
      ...bugs.map((b) => ctx.db.delete(b._id)),
      ...meetings.map((m) => (m.storageId ? ctx.storage.delete(m.storageId) : Promise.resolve())),
      ...meetings.map((m) => ctx.db.delete(m._id)),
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
    await ctx.db.patch(args.milestoneId, { status: args.status, updatedAt: Date.now() });
  },
});

export const deleteMilestone = mutation({
  args: { passcode: v.string(), milestoneId: v.id('qaMilestones') },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    await ctx.db.delete(args.milestoneId);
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
    testType: v.optional(testCaseTypeValidator),
    roleScope: v.optional(v.string()),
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
    if (args.testType !== undefined) patch.testType = args.testType;
    if (args.roleScope !== undefined) patch.roleScope = trimCap(args.roleScope, 40);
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

export const deleteTestCase = mutation({
  args: { passcode: v.string(), testCaseId: v.id('qaTestCases') },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    await ctx.db.delete(args.testCaseId);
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

export const updateBugStatus = mutation({
  args: {
    passcode: v.string(),
    bugId: v.id('qaBugs'),
    status: bugStatusValidator,
  },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    await ctx.db.patch(args.bugId, { status: args.status, updatedAt: Date.now() });
  },
});

export const deleteBug = mutation({
  args: { passcode: v.string(), bugId: v.id('qaBugs') },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    await ctx.db.delete(args.bugId);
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
    const milestones = args.milestones
      .map((m) => ({
        title: trimCap(m.title, 120),
        phase: m.phase ? trimCap(m.phase, 40) : undefined,
        targetDate: trimCap(m.targetDate, 20),
        status: m.status,
        owner: trimCap(m.owner, 80),
        notes: trimCap(m.notes, 400),
      }))
      .filter((m) => m.title.length >= 2);
    const testCases = args.testCases
      .map((t) => ({
        code: trimCap(t.code, 24),
        module: trimCap(t.module, 80),
        scenario: trimCap(t.scenario, 240),
        expectedResult: trimCap(t.expectedResult, 300),
        status: t.status,
        notes: trimCap(t.notes, 400),
      }))
      .filter((t) => t.code.length >= 2 && t.module.length >= 1 && t.scenario.length >= 3 && t.expectedResult.length >= 2);
    const bugs = args.bugs
      .map((b) => ({
        title: trimCap(b.title, 140),
        severity: b.severity,
        status: b.status,
        testCaseCode: trimCap(b.testCaseCode, 24),
        stepsToReproduce: trimCap(b.stepsToReproduce, 800),
        actualResult: trimCap(b.actualResult, 400),
        expectedResult: trimCap(b.expectedResult, 400),
      }))
      .filter((b) => b.title.length >= 3);

    const newMilestones = selectNewItems(milestones, new Set(existingMilestones.map((m) => milestoneKey(m.title))), (m) => milestoneKey(m.title));
    const newCases = selectNewItems(testCases, new Set(existingCases.map((t) => testCaseKey(t.code))), (t) => testCaseKey(t.code));
    const newBugs = selectNewItems(bugs, new Set(existingBugs.map((b) => bugKey(b.testCaseCode, b.title))), (b) => bugKey(b.testCaseCode, b.title));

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

export const deleteMeeting = mutation({
  args: { passcode: v.string(), meetingId: v.id('qaMeetings') },
  handler: async (ctx, args) => {
    requirePasscode(args.passcode);
    const doc = await ctx.db.get(args.meetingId);
    if (doc?.storageId) {
      await ctx.storage.delete(doc.storageId);
    }
    await ctx.db.delete(args.meetingId);
  },
});
