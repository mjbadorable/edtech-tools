/**
 * QA Workspace: every persistent QA record and every action on it, behind one interface.
 *
 * The workspace talks to storage only through a QaWorkspaceAdapter (the seam). Two adapters exist:
 * Convex (production, ./convexWorkspaceAdapter) and in-memory (tests and the dev preview,
 * ./inMemoryWorkspaceAdapter). Actions here own the user feedback: each failure becomes one
 * readable error toast and a false/null result, so callers never see a rejected promise.
 */
import { proposeCategories, type CategoryProposal } from './autoCategorize';
import type { QaImportResult } from './importXlsx';
import { nextTestCaseCode } from './metrics';
import type {
  BugPatch,
  BugSeverity,
  BugStatus,
  CategoryScope,
  MilestonePatch,
  MilestoneStatus,
  QaBackupBundle,
  QaBugDraft,
  QaCategory,
  QaImportRows,
  QaImportSummary,
  QaMeetingDraft,
  QaMeetingPatch,
  QaMilestoneDraft,
  QaSystem,
  QaSystemDraft,
  QaSystemPatch,
  QaTestCaseDraft,
  QaTrashKind,
  QaWorkspaceSnapshot,
  SystemPhase,
  TestCasePatch,
  TestCaseType,
} from './types';

/**
 * The storage port. Ids are plain strings; passcode and transport are the adapter's business.
 * Writes that return nothing resolve to an unused value (Convex resolves them to null).
 */
export interface QaWorkspaceAdapter {
  /** React hook: the latest snapshot, or undefined while it loads. */
  useSnapshot(): QaWorkspaceSnapshot | undefined;
  createSystem(input: QaSystemDraft): Promise<string>;
  updateSystemPhase(systemId: string, phase: SystemPhase): Promise<unknown>;
  updateSystemName(systemId: string, name: string): Promise<unknown>;
  updateSystem(systemId: string, patch: QaSystemPatch): Promise<unknown>;
  deleteSystem(systemId: string): Promise<unknown>;
  createMilestone(systemId: string, input: QaMilestoneDraft): Promise<string>;
  updateMilestone(milestoneId: string, patch: MilestonePatch): Promise<unknown>;
  updateMilestoneStatus(milestoneId: string, status: MilestoneStatus): Promise<unknown>;
  updateMilestonePhase(milestoneId: string, phase: string): Promise<unknown>;
  deleteMilestone(milestoneId: string): Promise<unknown>;
  createTestCase(systemId: string, input: QaTestCaseDraft): Promise<string>;
  updateTestCase(testCaseId: string, patch: TestCasePatch): Promise<unknown>;
  deleteTestCase(testCaseId: string): Promise<unknown>;
  addTestCaseScreenshot(testCaseId: string, file: File): Promise<unknown>;
  removeTestCaseScreenshot(testCaseId: string, storageId: string): Promise<unknown>;
  createBug(systemId: string, input: QaBugDraft): Promise<string>;
  updateBug(bugId: string, patch: BugPatch): Promise<unknown>;
  updateBugStatus(bugId: string, status: BugStatus): Promise<unknown>;
  deleteBug(bugId: string): Promise<unknown>;
  importSystemData(systemId: string, rows: QaImportRows): Promise<QaImportSummary>;
  createMeeting(systemId: string, input: QaMeetingDraft): Promise<string>;
  updateMeeting(meetingId: string, patch: QaMeetingPatch): Promise<unknown>;
  deleteMeeting(meetingId: string): Promise<unknown>;
  createCategory(systemId: string, scope: CategoryScope, name: string, color: string): Promise<string>;
  updateCategory(categoryId: string, name: string, color: string): Promise<unknown>;
  deleteCategory(categoryId: string): Promise<unknown>;
  setItemCategories(scope: CategoryScope, itemId: string, categoryIds: string[]): Promise<unknown>;
  applyAutoCategories(
    systemId: string,
    scope: CategoryScope,
    proposals: { name: string; itemIds: string[] }[],
  ): Promise<{ created: number; tagged: number }>;
  restoreTrashItem(kind: QaTrashKind, itemId: string): Promise<unknown>;
  purgeTrashItem(kind: QaTrashKind, itemId: string): Promise<unknown>;
  emptyTrash(systemId: string): Promise<{ purged: number }>;
}

export type QaNoticeTone = 'ok' | 'info' | 'error';
export type QaNotice = { tone: QaNoticeTone; text: string };

/** Everything a tab needs to read and change its own categories. */
export interface CategoryApi {
  categories: QaCategory[];
  create: (name: string, color: string) => Promise<void>;
  update: (id: string, name: string, color: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  setItem: (itemId: string, categoryIds: string[]) => Promise<void>;
  /** Analyze this tab's items and suggest categories (runs in the browser). */
  analyze: () => CategoryProposal[];
  /** Create missing categories and add the suggested tags. */
  applyAuto: (proposals: CategoryProposal[]) => Promise<{ created: number; tagged: number }>;
}

/** Convex wraps server errors ("[CONVEX M(...)] ... Uncaught Error: <message> at ..."); keep the message. */
export function cleanError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : fallback;
  const m = raw.match(/Uncaught Error: (.+?)(?:\s+at |\n|$)/);
  return m ? m[1] : raw;
}

/** Every record of every system, with no field dropped, in the qaBackupSchema shape. */
export function buildQaBackup(snapshot: QaWorkspaceSnapshot, now: Date): QaBackupBundle {
  return {
    version: 1,
    exportedAt: now.toISOString(),
    systems: snapshot.systems.map((s) => ({
      name: s.name,
      code: s.code,
      environmentUrl: s.environmentUrl,
      owner: s.owner,
      version: s.version,
      phase: s.phase,
      notes: s.notes,
      milestones: snapshot.milestones
        .filter((m) => m.systemId === s.id)
        .map(({ title, phase, targetDate, status, owner, notes }) => ({ title, phase, targetDate, status, owner, notes })),
      testCases: snapshot.testCases
        .filter((t) => t.systemId === s.id)
        .map((t) => ({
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
        })),
      bugs: snapshot.bugs
        .filter((b) => b.systemId === s.id)
        .map(({ title, severity, status, testCaseCode, stepsToReproduce, actualResult, expectedResult }) => ({
          title,
          severity,
          status,
          testCaseCode,
          stepsToReproduce,
          actualResult,
          expectedResult,
        })),
    })),
  };
}

/** Parsed rows from the Excel importer or a JSON backup; optional schema fields get their defaults. */
export type QaImportSource = Pick<QaImportResult, 'milestones' | 'bugs'> & {
  testCases: (Omit<QaTestCaseDraft, 'status' | 'notes'> & { status?: QaTestCaseDraft['status']; notes?: string })[];
};

function toImportRows(source: QaImportSource): QaImportRows {
  return {
    milestones: source.milestones,
    testCases: source.testCases.map((t) => ({ ...t, status: t.status ?? 'Pending', notes: t.notes ?? '' })),
    bugs: source.bugs,
  };
}

/** Name and short code for a system created by importing a workbook into an empty workspace. */
function systemFromFileName(fileName: string): QaSystemDraft {
  const base = fileName.replace(/\.(xlsx|xls|json)$/i, '').trim() || 'QA System';
  const wfdms = /wfdms/i.test(base);
  return {
    name: wfdms ? 'Work Flow Deliverable Management System' : base.slice(0, 100),
    code: wfdms ? 'WFDMS' : base.replace(/[^a-z0-9]/gi, '').slice(0, 10).toUpperCase() || 'QA',
    environmentUrl: '',
    owner: 'EdTech',
    version: '',
    phase: 'In QA',
    notes: '',
  };
}

export interface QaWorkspaceDeps {
  adapter: QaWorkspaceAdapter;
  /** The latest snapshot, read when an action needs a title or the next test-case code. */
  getSnapshot: () => QaWorkspaceSnapshot | undefined;
  notify: (tone: QaNoticeTone, text: string) => void;
}

export type QaWorkspaceActions = ReturnType<typeof createQaWorkspaceActions>;

export function createQaWorkspaceActions({ adapter, getSnapshot, notify }: QaWorkspaceDeps) {
  /** Run one adapter call; on failure show one error toast and report it as not ok. */
  async function attempt<T>(fn: () => Promise<T>, fallback: string): Promise<{ ok: true; value: T } | { ok: false }> {
    try {
      return { ok: true, value: await fn() };
    } catch (err) {
      notify('error', cleanError(err, fallback));
      return { ok: false };
    }
  }

  const titleOf = (list: 'milestones' | 'bugs', id: string, fallback: string) =>
    getSnapshot()?.[list].find((x) => x.id === id)?.title ?? fallback;

  const createSystem = async (input: Omit<QaSystemDraft, 'phase' | 'notes'> & Partial<QaSystemDraft>) => {
    const draft: QaSystemDraft = {
      name: input.name.trim(),
      code: input.code.trim(),
      environmentUrl: input.environmentUrl.trim(),
      owner: input.owner.trim(),
      version: input.version.trim(),
      phase: input.phase ?? 'In QA',
      notes: input.notes ?? '',
    };
    const r = await attempt(() => adapter.createSystem(draft), 'Could not register the system.');
    if (!r.ok) return null;
    notify('ok', `Registered ${draft.code.toUpperCase()}.`);
    return r.value;
  };

  return {
    createSystem,

    async renameSystem(systemId: string, rawName: string) {
      const name = rawName.replace(/\s+/g, ' ').trim();
      if (!name) {
        notify('error', 'System name cannot be empty.');
        return false;
      }
      if (getSnapshot()?.systems.find((s) => s.id === systemId)?.name === name) return true;
      const r = await attempt(() => adapter.updateSystemName(systemId, name), 'Could not rename the system.');
      if (r.ok) notify('ok', 'System name updated.');
      return r.ok;
    },

    async updateSystem(systemId: string, patch: QaSystemPatch) {
      const r = await attempt(() => adapter.updateSystem(systemId, patch), 'Could not save system settings.');
      if (r.ok) notify('ok', 'System settings saved.');
      return r.ok;
    },

    async setSystemPhase(systemId: string, phase: SystemPhase) {
      const r = await attempt(() => adapter.updateSystemPhase(systemId, phase), 'Could not change the phase.');
      if (r.ok) {
        const label = phase === 'Signed Off' ? 'Released (Signed Off)' : phase === 'On Hold' ? 'Development' : phase;
        notify(phase === 'Signed Off' || phase === 'UAT' ? 'ok' : 'info', `Project moved to ${label}.`);
      }
      return r.ok;
    },

    async deleteSystem(systemId: string) {
      return (await attempt(() => adapter.deleteSystem(systemId), 'Could not delete the system.')).ok;
    },

    async addMilestone(systemId: string, input: { title: string; phase: string; targetDate: string; owner: string }) {
      const draft: QaMilestoneDraft = { ...input, status: 'Not Started', notes: '' };
      return (await attempt(() => adapter.createMilestone(systemId, draft), 'Could not add the milestone.')).ok;
    },

    async updateMilestone(milestoneId: string, patch: MilestonePatch) {
      const r = await attempt(() => adapter.updateMilestone(milestoneId, patch), 'Could not save milestone changes.');
      if (r.ok) notify('ok', `“${patch.title.trim()}” saved.`);
      return r.ok;
    },

    async setMilestoneStatus(milestoneId: string, status: MilestoneStatus) {
      const title = titleOf('milestones', milestoneId, 'Milestone');
      const r = await attempt(() => adapter.updateMilestoneStatus(milestoneId, status), 'Could not update the milestone.');
      if (r.ok) notify(status === 'Done' ? 'ok' : 'info', `“${title}” marked ${status}.`);
      return r.ok;
    },

    async setMilestonePhase(milestoneId: string, phase: string) {
      const title = titleOf('milestones', milestoneId, 'Milestone');
      const r = await attempt(() => adapter.updateMilestonePhase(milestoneId, phase), 'Could not move the milestone.');
      if (r.ok) notify('info', `“${title}” moved to ${phase}.`);
      return r.ok;
    },

    async deleteMilestone(milestoneId: string) {
      const r = await attempt(() => adapter.deleteMilestone(milestoneId), 'Could not move the milestone to Trash.');
      if (r.ok) notify('info', 'Milestone moved to Trash.');
      return r.ok;
    },

    async addTestCase(
      systemId: string,
      input: {
        code?: string;
        module: string;
        testType: TestCaseType;
        roleScope: string;
        preconditions?: string;
        steps?: string;
        testData?: string;
        priority?: QaTestCaseDraft['priority'];
        scenario: string;
        expectedResult: string;
        testedBy: string;
      },
    ) {
      const codes = (getSnapshot()?.testCases ?? []).filter((t) => t.systemId === systemId).map((t) => t.code);
      const draft: QaTestCaseDraft = {
        ...input,
        code: input.code?.trim() || nextTestCaseCode(codes),
        status: 'Pending',
        notes: '',
      };
      return (await attempt(() => adapter.createTestCase(systemId, draft), 'Could not add the test case.')).ok;
    },

    async updateTestCase(testCaseId: string, patch: TestCasePatch) {
      return (await attempt(() => adapter.updateTestCase(testCaseId, patch), 'Could not save the test case.')).ok;
    },

    async deleteTestCase(testCaseId: string) {
      const r = await attempt(() => adapter.deleteTestCase(testCaseId), 'Could not move the test case to Trash.');
      if (r.ok) notify('info', 'Test case moved to Trash.');
      return r.ok;
    },

    async addTestCaseScreenshot(testCaseId: string, file: File) {
      const r = await attempt(() => adapter.addTestCaseScreenshot(testCaseId, file), 'Could not attach screenshot.');
      if (r.ok) notify('ok', 'Screenshot attached.');
      return r.ok;
    },

    async removeTestCaseScreenshot(testCaseId: string, storageId: string) {
      const r = await attempt(
        () => adapter.removeTestCaseScreenshot(testCaseId, storageId),
        'Could not remove screenshot.',
      );
      if (r.ok) notify('info', 'Screenshot removed.');
      return r.ok;
    },

    async addBug(
      systemId: string,
      input: {
        title: string;
        severity: BugSeverity;
        testCaseCode: string;
        stepsToReproduce?: string;
        actualResult: string;
        expectedResult: string;
      },
    ) {
      const draft: QaBugDraft = { ...input, status: 'Open', stepsToReproduce: input.stepsToReproduce ?? '' };
      return (await attempt(() => adapter.createBug(systemId, draft), 'Could not log the defect.')).ok;
    },

    async updateBug(bugId: string, patch: BugPatch) {
      const r = await attempt(() => adapter.updateBug(bugId, patch), 'Could not save defect changes.');
      if (r.ok) notify('ok', `“${patch.title}” saved.`);
      return r.ok;
    },

    async setBugStatus(bugId: string, status: BugStatus) {
      const title = titleOf('bugs', bugId, 'Defect');
      const r = await attempt(() => adapter.updateBugStatus(bugId, status), 'Could not move the defect.');
      if (r.ok) notify(status === 'Closed' ? 'ok' : 'info', `“${title}” moved to ${status}.`);
      return r.ok;
    },

    async deleteBug(bugId: string) {
      const r = await attempt(() => adapter.deleteBug(bugId), 'Could not move the defect to Trash.');
      if (r.ok) notify('info', 'Defect moved to Trash.');
      return r.ok;
    },

    async addMeeting(systemId: string, input: QaMeetingDraft) {
      return (await attempt(() => adapter.createMeeting(systemId, input), 'Could not save meeting minutes.')).ok;
    },

    async updateMeeting(meetingId: string, patch: QaMeetingPatch) {
      const r = await attempt(() => adapter.updateMeeting(meetingId, patch), 'Could not save meeting minutes.');
      if (r.ok) notify('ok', `“${patch.title.trim()}” saved.`);
      return r.ok;
    },

    async deleteMeeting(meetingId: string) {
      const r = await attempt(() => adapter.deleteMeeting(meetingId), 'Could not move meeting minutes to Trash.');
      if (r.ok) notify('info', 'Meeting minutes moved to Trash.');
      return r.ok;
    },

    async restoreTrashItem(kind: QaTrashKind, itemId: string) {
      const r = await attempt(() => adapter.restoreTrashItem(kind, itemId), 'Could not restore item from Trash.');
      if (r.ok) notify('ok', 'Restored from Trash.');
      return r.ok;
    },

    async purgeTrashItem(kind: QaTrashKind, itemId: string) {
      const r = await attempt(() => adapter.purgeTrashItem(kind, itemId), 'Could not permanently delete item.');
      if (r.ok) notify('info', 'Permanently deleted.');
      return r.ok;
    },

    async emptyTrash(systemId: string) {
      const r = await attempt(() => adapter.emptyTrash(systemId), 'Could not empty Trash.');
      if (r.ok) {
        const n = r.value.purged;
        notify('info', n === 0 ? 'Trash is already empty.' : `Emptied Trash (${n} ${n === 1 ? 'item' : 'items'} removed).`);
      }
      return r.ok;
    },

    async bulkFinishMilestones(ids: string[]) {
      if (ids.length === 0) return true;
      const r = await attempt(
        () => Promise.all(ids.map((id) => adapter.updateMilestoneStatus(id, 'Done'))),
        'Could not update selected milestones.',
      );
      if (r.ok) notify('ok', `Marked ${ids.length} ${ids.length === 1 ? 'milestone' : 'milestones'} Done.`);
      return r.ok;
    },

    async bulkDeleteMilestones(ids: string[]) {
      if (ids.length === 0) return true;
      const r = await attempt(
        () => Promise.all(ids.map((id) => adapter.deleteMilestone(id))),
        'Could not move selected milestones to Trash.',
      );
      if (r.ok) notify('info', `Moved ${ids.length} ${ids.length === 1 ? 'milestone' : 'milestones'} to Trash.`);
      return r.ok;
    },

    async bulkPassTestCases(ids: string[]) {
      if (ids.length === 0) return true;
      const r = await attempt(
        () => Promise.all(ids.map((id) => adapter.updateTestCase(id, { status: 'Pass' }))),
        'Could not update selected test cases.',
      );
      if (r.ok) notify('ok', `Marked ${ids.length} ${ids.length === 1 ? 'test case' : 'test cases'} Passed.`);
      return r.ok;
    },

    async bulkDeleteTestCases(ids: string[]) {
      if (ids.length === 0) return true;
      const r = await attempt(
        () => Promise.all(ids.map((id) => adapter.deleteTestCase(id))),
        'Could not move selected test cases to Trash.',
      );
      if (r.ok) notify('info', `Moved ${ids.length} ${ids.length === 1 ? 'test case' : 'test cases'} to Trash.`);
      return r.ok;
    },

    async bulkCloseBugs(ids: string[]) {
      if (ids.length === 0) return true;
      const r = await attempt(
        () => Promise.all(ids.map((id) => adapter.updateBugStatus(id, 'Closed'))),
        'Could not close selected defects.',
      );
      if (r.ok) notify('ok', `Marked ${ids.length} ${ids.length === 1 ? 'defect' : 'defects'} Closed.`);
      return r.ok;
    },

    async bulkDeleteBugs(ids: string[]) {
      if (ids.length === 0) return true;
      const r = await attempt(
        () => Promise.all(ids.map((id) => adapter.deleteBug(id))),
        'Could not move selected defects to Trash.',
      );
      if (r.ok) notify('info', `Moved ${ids.length} ${ids.length === 1 ? 'defect' : 'defects'} to Trash.`);
      return r.ok;
    },

    /**
     * Import parsed rows into the active system, or into a new system named from the file when
     * none exists. Returns the target system id, or null when the import failed.
     */
    async importWorkbook({
      fileName,
      activeSystem,
      result,
    }: {
      fileName: string;
      activeSystem: Pick<QaSystem, 'id' | 'code'> | null;
      result: QaImportSource;
    }) {
      let target = activeSystem;
      if (!target) {
        const draft = systemFromFileName(fileName);
        const id = await createSystem(draft);
        if (!id) return null;
        target = { id, code: draft.code };
      }
      const { id: targetId, code } = target;
      const r = await attempt(() => adapter.importSystemData(targetId, toImportRows(result)), 'The import failed.');
      if (!r.ok) return null;
      const s = r.value;
      const skipped = s.milestonesSkipped + s.testCasesSkipped + s.bugsSkipped;
      notify(
        'ok',
        `Imported into ${code}: ${s.milestonesAdded} milestones, ${s.testCasesAdded} test cases, ${s.bugsAdded} defects.` +
          (skipped > 0 ? ` ${skipped} already existed and were skipped.` : ''),
      );
      return targetId;
    },

    /**
     * Restore a validated JSON backup bundle: reuses an existing system with the same short code
     * (merging non-duplicate items) or registers a new system if none matches.
     */
    async restoreJsonBackup(bundle: QaBackupBundle) {
      let systemsCreated = 0;
      let milestonesAdded = 0;
      let testCasesAdded = 0;
      let bugsAdded = 0;
      let lastSystemId: string | null = null;

      for (const sys of bundle.systems) {
        const existing = (getSnapshot()?.systems ?? []).find(
          (s) => s.code.trim().toLowerCase() === sys.code.trim().toLowerCase(),
        );
        let targetId = existing?.id ?? null;
        if (!targetId) {
          const created = await attempt(
            () =>
              adapter.createSystem({
                name: sys.name,
                code: sys.code,
                environmentUrl: sys.environmentUrl ?? '',
                owner: sys.owner ?? '',
                version: sys.version ?? '',
                phase: sys.phase ?? 'In QA',
                notes: sys.notes ?? '',
              }),
            `Could not restore system ${sys.code}.`,
          );
          if (!created.ok) return null;
          targetId = created.value;
          systemsCreated++;
        }
        lastSystemId = targetId;

        const r = await attempt(
          () =>
            adapter.importSystemData(targetId!, {
              milestones: sys.milestones.map((m) => ({
                title: m.title,
                phase: m.phase ?? '',
                targetDate: m.targetDate ?? '',
                status: m.status,
                owner: m.owner ?? '',
                notes: m.notes ?? '',
              })),
              testCases: sys.testCases.map((t) => ({
                code: t.code,
                module: t.module,
                testType: t.testType,
                roleScope: t.roleScope,
                preconditions: t.preconditions,
                steps: t.steps,
                testData: t.testData,
                priority: t.priority,
                scenario: t.scenario,
                expectedResult: t.expectedResult,
                actualResult: t.actualResult,
                bugTicket: t.bugTicket,
                testedBy: t.testedBy,
                dateTested: t.dateTested,
                status: t.status,
                notes: t.notes ?? '',
              })),
              bugs: sys.bugs.map((b) => ({
                title: b.title,
                severity: b.severity,
                status: b.status,
                testCaseCode: b.testCaseCode ?? '',
                stepsToReproduce: b.stepsToReproduce ?? '',
                actualResult: b.actualResult ?? '',
                expectedResult: b.expectedResult ?? '',
              })),
            }),
          `Could not restore data for ${sys.code}.`,
        );
        if (!r.ok) return null;
        milestonesAdded += r.value.milestonesAdded;
        testCasesAdded += r.value.testCasesAdded;
        bugsAdded += r.value.bugsAdded;
      }

      notify(
        'ok',
        `Backup restored: ${systemsCreated > 0 ? `${systemsCreated} new ${systemsCreated === 1 ? 'system' : 'systems'}, ` : ''}${milestonesAdded} milestones, ${testCasesAdded} test cases, ${bugsAdded} defects.`,
      );
      return lastSystemId;
    },

    /** Categories and category actions for one tab of one system. */
    categoryApi(systemId: string, scope: CategoryScope): CategoryApi {
      const snap = getSnapshot();
      const categories = (snap?.categories ?? []).filter((c) => c.systemId === systemId && c.scope === scope);
      const inSystem = <T extends { systemId: string }>(items: T[] | undefined) => (items ?? []).filter((x) => x.systemId === systemId);
      return {
        categories,
        analyze: () =>
          proposeCategories(
            scope,
            {
              testCases: inSystem(snap?.testCases),
              bugs: inSystem(snap?.bugs),
              meetings: inSystem(snap?.meetings),
              milestones: inSystem(snap?.milestones),
            },
            categories,
          ),
        // The category manager shows these errors inline, so they still reject.
        applyAuto: async (proposals) => {
          const result = await adapter.applyAutoCategories(
            systemId,
            scope,
            proposals.map((p) => ({ name: p.name, itemIds: p.itemIds })),
          );
          notify(
            'ok',
            `Auto-categorize applied: ${result.created} new ${result.created === 1 ? 'category' : 'categories'}, ` +
              `${result.tagged} ${result.tagged === 1 ? 'item' : 'items'} tagged.`,
          );
          return result;
        },
        create: async (name, color) => {
          await adapter.createCategory(systemId, scope, name, color);
        },
        update: async (categoryId, name, color) => {
          await adapter.updateCategory(categoryId, name, color);
        },
        remove: async (categoryId) => {
          await adapter.deleteCategory(categoryId);
        },
        setItem: async (itemId, categoryIds) => {
          await attempt(() => adapter.setItemCategories(scope, itemId, categoryIds), 'Could not update categories.');
        },
      };
    },
  };
}
