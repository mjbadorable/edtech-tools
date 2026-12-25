/**
 * In-memory QA Workspace adapter: the same rules as the Convex mutations (trimming, caps,
 * duplicate-skipping import, category checks), with no network. Used by the unit tests and
 * the dev-only /qa-tracker/preview route.
 */
import { useSyncExternalStore } from 'react';
import {
  CATEGORY_COLORS,
  MAX_CATEGORIES_PER_SCOPE,
  assertCategoryColor,
  assertUniqueCategoryName,
  cleanCategoryName,
  sanitizeCategoryIds,
  type CategoryScope,
} from '../../../convex/qaCategories';
import { QA_CAPS, trimCap } from '../../../convex/qaFieldCaps';
import { bugKey, milestoneKey, normalizeImportRows, selectNewItems, testCaseKey } from '../../../convex/qaImportKeys';
import { cleanSystemName } from '../../../convex/qaSystemName';
import { MAX_TEST_CASE_SCREENSHOTS, validateScreenshotFile } from './screenshots';
import type { QaActivityCategory, QaActivityLog, QaBug, QaMeeting, QaMilestone, QaTestCase, QaTrashItem, QaTrashKind, QaWorkspaceSnapshot } from './types';
import type { QaWorkspaceAdapter } from './workspace';

type ScopedList = 'bugs' | 'testCases' | 'meetings' | 'milestones';

export type InMemoryQaWorkspaceAdapter = QaWorkspaceAdapter & {
  getSnapshot: () => QaWorkspaceSnapshot;
  subscribe: (listener: () => void) => () => void;
};

export function createInMemoryQaWorkspaceAdapter(
  initial: Partial<QaWorkspaceSnapshot> = {},
  now: () => number = Date.now,
): InMemoryQaWorkspaceAdapter {
  let state: QaWorkspaceSnapshot = {
    systems: initial.systems ?? [],
    milestones: initial.milestones ?? [],
    testCases: initial.testCases ?? [],
    bugs: initial.bugs ?? [],
    meetings: initial.meetings ?? [],
    categories: initial.categories ?? [],
    trash: initial.trash ?? [],
    activityLogs: initial.activityLogs ?? [],
  };
  const trashedMilestones = new Map<string, QaMilestone>();
  const trashedTestCases = new Map<string, QaTestCase>();
  const trashedBugs = new Map<string, QaBug>();
  const trashedMeetings = new Map<string, QaMeeting>();
  let seq = 0;
  const listeners = new Set<() => void>();
  const newId = (prefix: string) => `${prefix}-mem-${++seq}`;

  /** Replace the snapshot (never mutate it, so React sees a new reference) and notify. */
  function commit(next: Partial<QaWorkspaceSnapshot>) {
    state = { ...state, ...next };
    state.systems = [...state.systems].sort((a, b) => b.updatedAt - a.updatedAt);
    for (const l of listeners) l();
  }

  function touchSystem(systemId: string, at: number) {
    if (!state.systems.some((s) => s.id === systemId)) throw new Error('System not found.');
    return state.systems.map((s) => (s.id === systemId ? { ...s, updatedAt: at } : s));
  }

  function patchItem<K extends Exclude<keyof QaWorkspaceSnapshot, 'trash' | 'activityLogs'>>(
    list: K,
    id: string,
    patch: Partial<QaWorkspaceSnapshot[K][number]>,
    missing: string,
  ) {
    const items = state[list] as { id: string }[];
    if (!items.some((x) => x.id === id)) throw new Error(missing);
    commit({ [list]: items.map((x) => (x.id === id ? { ...x, ...patch } : x)) } as Partial<QaWorkspaceSnapshot>);
  }

  const logEvent = (systemId: string, category: QaActivityCategory, summary: string, at: number = now()): QaActivityLog[] => [
    { id: newId('log'), systemId, category, summary: trimCap(summary, 240), createdAt: at },
    ...(state.activityLogs ?? []),
  ].slice(0, 200);

  const remove = (list: keyof QaWorkspaceSnapshot, id: string) =>
    commit({ [list]: (state[list] as { id: string }[]).filter((x) => x.id !== id) } as Partial<QaWorkspaceSnapshot>);

  const categoriesIn = (systemId: string, scope: CategoryScope) =>
    state.categories.filter((c) => c.systemId === systemId && c.scope === scope);

  function setIds(scope: CategoryScope, itemId: string, ids: string[]) {
    const list = scope as ScopedList;
    commit({ [list]: (state[list] as { id: string }[]).map((x) => (x.id === itemId ? { ...x, categoryIds: ids } : x)) });
  }

  async function createCategory(systemId: string, scope: CategoryScope, rawName: string, rawColor: string) {
    if (!state.systems.some((s) => s.id === systemId)) throw new Error('System not found.');
    const name = cleanCategoryName(rawName);
    const color = assertCategoryColor(rawColor);
    const existing = categoriesIn(systemId, scope);
    if (existing.length >= MAX_CATEGORIES_PER_SCOPE) {
      throw new Error(`You can have up to ${MAX_CATEGORIES_PER_SCOPE} categories per tab.`);
    }
    assertUniqueCategoryName(name, existing);
    const id = newId('cat');
    commit({ categories: [...state.categories, { id, systemId, scope, name, color, createdAt: now() }] });
    return id;
  }

  const getSnapshot = () => state;
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  return {
    getSnapshot,
    subscribe,
    useSnapshot: () => useSyncExternalStore(subscribe, getSnapshot, getSnapshot),

    async createSystem(input) {
      const at = now();
      const id = newId('sys');
      commit({
        systems: [
          ...state.systems,
          {
            id,
            name: trimCap(input.name, 100),
            code: trimCap(input.code, 20).toUpperCase(),
            environmentUrl: trimCap(input.environmentUrl, 240),
            owner: trimCap(input.owner, 80),
            version: trimCap(input.version, 40),
            phase: input.phase,
            notes: trimCap(input.notes, 600),
            createdAt: at,
            updatedAt: at,
          },
        ],
        activityLogs: logEvent(id, 'system', `Registered system ${trimCap(input.code, 20).toUpperCase()} (${trimCap(input.name, 100)})`, at),
      });
      return id;
    },
    async updateSystemPhase(systemId, phase) {
      const at = now();
      patchItem('systems', systemId, { phase, updatedAt: at }, 'System not found.');
      const label = phase === 'Signed Off' ? 'Released (Signed Off)' : phase === 'On Hold' ? 'Development' : phase;
      commit({ activityLogs: logEvent(systemId, 'phase', `Moved project phase to ${label}`, at) });
    },
    async updateSystemName(systemId, name) {
      patchItem('systems', systemId, { name: cleanSystemName(name), updatedAt: now() }, 'System not found.');
    },
    async updateSystem(systemId, patch) {
      const code = trimCap(patch.code, 20).toUpperCase();
      if (code.length < 2) throw new Error('Short code must be at least 2 characters.');
      patchItem(
        'systems',
        systemId,
        {
          name: cleanSystemName(patch.name),
          code,
          environmentUrl: trimCap(patch.environmentUrl, 240),
          owner: trimCap(patch.owner, 80),
          version: trimCap(patch.version, 40),
          notes: trimCap(patch.notes, 600),
          updatedAt: now(),
        },
        'System not found.',
      );
    },
    async deleteSystem(systemId) {
      const keep = <T extends { systemId: string }>(items: T[]) => items.filter((x) => x.systemId !== systemId);
      for (const [id, m] of trashedMilestones) if (m.systemId === systemId) trashedMilestones.delete(id);
      for (const [id, t] of trashedTestCases) if (t.systemId === systemId) trashedTestCases.delete(id);
      for (const [id, b] of trashedBugs) if (b.systemId === systemId) trashedBugs.delete(id);
      for (const [id, m] of trashedMeetings) if (m.systemId === systemId) trashedMeetings.delete(id);
      commit({
        systems: state.systems.filter((s) => s.id !== systemId),
        milestones: keep(state.milestones),
        testCases: keep(state.testCases),
        bugs: keep(state.bugs),
        meetings: keep(state.meetings),
        categories: keep(state.categories),
        trash: keep(state.trash ?? []),
        activityLogs: keep(state.activityLogs ?? []),
      });
    },

    async createMilestone(systemId, input) {
      const at = now();
      const id = newId('ms');
      const sortOrder = state.milestones.filter((m) => m.systemId === systemId).length;
      commit({
        systems: touchSystem(systemId, at),
        milestones: [
          ...state.milestones,
          {
            id,
            systemId,
            title: trimCap(input.title, 120),
            phase: input.phase ? trimCap(input.phase, 40) : 'Phase 1',
            targetDate: trimCap(input.targetDate, 20),
            status: input.status,
            owner: trimCap(input.owner, 80),
            notes: trimCap(input.notes, 400),
            sortOrder,
            updatedAt: at,
            categoryIds: [],
          },
        ],
      });
      return id;
    },
    async updateMilestone(milestoneId, patch) {
      const title = trimCap(patch.title, 120);
      if (title.length < 2) throw new Error('Milestone title must be at least 2 characters.');
      patchItem(
        'milestones',
        milestoneId,
        {
          title,
          phase: trimCap(patch.phase, 40) || 'Phase 1',
          targetDate: trimCap(patch.targetDate, 20),
          status: patch.status,
          owner: trimCap(patch.owner, 80),
          notes: trimCap(patch.notes, 400),
          updatedAt: now(),
        },
        'Milestone not found.',
      );
    },
    async updateMilestoneStatus(milestoneId, status) {
      patchItem('milestones', milestoneId, { status, updatedAt: now() }, 'Milestone not found.');
    },
    async updateMilestonePhase(milestoneId, phase) {
      patchItem('milestones', milestoneId, { phase: trimCap(phase, 40), updatedAt: now() }, 'Milestone not found.');
    },
    async deleteMilestone(milestoneId) {
      const item = state.milestones.find((m) => m.id === milestoneId);
      if (!item) return;
      trashedMilestones.set(milestoneId, item);
      const entry: QaTrashItem = {
        id: item.id,
        systemId: item.systemId,
        kind: 'milestone',
        title: item.title,
        subtitle: [item.phase, item.targetDate].filter(Boolean).join(' · '),
        status: item.status,
        deletedAt: now(),
      };
      commit({
        milestones: state.milestones.filter((m) => m.id !== milestoneId),
        trash: [entry, ...(state.trash ?? [])],
        activityLogs: logEvent(item.systemId, 'trash', `Moved milestone “${item.title}” to Trash`),
      });
    },

    async createTestCase(systemId, input) {
      const at = now();
      const id = newId('tc');
      const [row] = normalizeImportRows({ milestones: [], testCases: [input], bugs: [] }).testCases;
      if (!row) throw new Error('Test case is missing a required field.');
      commit({
        systems: touchSystem(systemId, at),
        testCases: [...state.testCases, { id, systemId, ...row, updatedAt: at, categoryIds: [] }],
      });
      return id;
    },
    async updateTestCase(testCaseId, p) {
      const patch: Record<string, unknown> = { updatedAt: now() };
      if (p.module !== undefined && p.module.trim()) patch.module = trimCap(p.module, 80);
      if (p.testType !== undefined) patch.testType = p.testType;
      if (p.roleScope !== undefined) patch.roleScope = trimCap(p.roleScope, 40);
      if (p.preconditions !== undefined) patch.preconditions = trimCap(p.preconditions, 240);
      if (p.steps !== undefined) patch.steps = trimCap(p.steps, 600);
      if (p.testData !== undefined) patch.testData = trimCap(p.testData, 240);
      if (p.priority !== undefined) patch.priority = p.priority;
      if (p.scenario !== undefined) patch.scenario = trimCap(p.scenario, 400);
      if (p.expectedResult !== undefined) patch.expectedResult = trimCap(p.expectedResult, 300);
      if (p.actualResult !== undefined) patch.actualResult = trimCap(p.actualResult, 400);
      if (p.bugTicket !== undefined) patch.bugTicket = trimCap(p.bugTicket, 40);
      if (p.testedBy !== undefined) patch.testedBy = trimCap(p.testedBy, 60);
      if (p.dateTested !== undefined) patch.dateTested = trimCap(p.dateTested, 24);
      if (p.notes !== undefined) patch.notes = trimCap(p.notes, 400);
      if (p.status !== undefined) {
        patch.status = p.status;
        if (p.dateTested === undefined && p.status !== 'Pending') {
          patch.dateTested = new Date(now()).toISOString().slice(0, 10);
        }
      }
      patchItem('testCases', testCaseId, patch, 'Test case not found.');
    },
    async deleteTestCase(testCaseId) {
      const item = state.testCases.find((t) => t.id === testCaseId);
      if (!item) return;
      trashedTestCases.set(testCaseId, item);
      const entry: QaTrashItem = {
        id: item.id,
        systemId: item.systemId,
        kind: 'testCase',
        code: item.code,
        title: item.scenario,
        subtitle: item.module,
        status: item.status,
        deletedAt: now(),
      };
      commit({
        testCases: state.testCases.filter((t) => t.id !== testCaseId),
        trash: [entry, ...(state.trash ?? [])],
        activityLogs: logEvent(item.systemId, 'trash', `Moved test case ${item.code} to Trash`),
      });
    },
    async addTestCaseScreenshot(testCaseId, file) {
      const check = validateScreenshotFile(file);
      if (!check.ok) throw new Error(check.error);
      const item = state.testCases.find((t) => t.id === testCaseId);
      if (!item) throw new Error('Test case not found.');
      const existing = item.screenshots ?? [];
      if (existing.length >= MAX_TEST_CASE_SCREENSHOTS) {
        throw new Error(`Up to ${MAX_TEST_CASE_SCREENSHOTS} screenshots per test case.`);
      }
      const at = now();
      const storageId = newId('img');
      const url = typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
        ? URL.createObjectURL(file)
        : `memory://${storageId}`;
      const next = [
        ...existing,
        {
          storageId,
          fileName: trimCap(file.name || 'screenshot.png', 160),
          fileType: file.type || 'image/png',
          fileSize: file.size,
          url,
          createdAt: at,
        },
      ];
      commit({
        systems: touchSystem(item.systemId, at),
        testCases: state.testCases.map((t) => (t.id === testCaseId ? { ...t, screenshots: next, updatedAt: at } : t)),
        activityLogs: logEvent(item.systemId, 'testCase', `Attached screenshot to ${item.code}`, at),
      });
    },
    async removeTestCaseScreenshot(testCaseId, storageId) {
      const item = state.testCases.find((t) => t.id === testCaseId);
      if (!item) throw new Error('Test case not found.');
      const existing = item.screenshots ?? [];
      if (!existing.some((s) => s.storageId === storageId)) return;
      const at = now();
      const next = existing.filter((s) => s.storageId !== storageId);
      commit({
        systems: touchSystem(item.systemId, at),
        testCases: state.testCases.map((t) => (t.id === testCaseId ? { ...t, screenshots: next, updatedAt: at } : t)),
        activityLogs: logEvent(item.systemId, 'testCase', `Removed screenshot from ${item.code}`, at),
      });
    },

    async createBug(systemId, input) {
      const at = now();
      const id = newId('bug');
      const [row] = normalizeImportRows({ milestones: [], testCases: [], bugs: [input] }).bugs;
      if (!row) throw new Error('Defect title must be at least 3 characters.');
      commit({
        systems: touchSystem(systemId, at),
        bugs: [{ id, systemId, ...row, createdAt: at, updatedAt: at, categoryIds: [] }, ...state.bugs],
      });
      return id;
    },
    async updateBug(bugId, patch) {
      const title = trimCap(patch.title, QA_CAPS.bugTitle);
      if (title.length < 3) throw new Error('Defect title must be at least 3 characters.');
      const existing = state.bugs.find((b) => b.id === bugId);
      if (!existing) throw new Error('Defect not found.');
      const at = now();
      patchItem(
        'bugs',
        bugId,
        {
          title,
          severity: patch.severity,
          status: patch.status,
          testCaseCode: trimCap(patch.testCaseCode, QA_CAPS.bugTestCaseCode),
          stepsToReproduce: trimCap(patch.stepsToReproduce, QA_CAPS.bugSteps),
          actualResult: trimCap(patch.actualResult, QA_CAPS.bugActual),
          expectedResult: trimCap(patch.expectedResult, QA_CAPS.bugExpected),
          updatedAt: at,
        },
        'Defect not found.',
      );
      commit({ systems: touchSystem(existing.systemId, at) });
    },
    async updateBugStatus(bugId, status) {
      patchItem('bugs', bugId, { status, updatedAt: now() }, 'Defect not found.');
    },
    async deleteBug(bugId) {
      const item = state.bugs.find((b) => b.id === bugId);
      if (!item) return;
      trashedBugs.set(bugId, item);
      const entry: QaTrashItem = {
        id: item.id,
        systemId: item.systemId,
        kind: 'bug',
        code: item.testCaseCode || undefined,
        title: item.title,
        subtitle: `${item.severity} severity`,
        status: item.status,
        deletedAt: now(),
      };
      commit({
        bugs: state.bugs.filter((b) => b.id !== bugId),
        trash: [entry, ...(state.trash ?? [])],
        activityLogs: logEvent(item.systemId, 'trash', `Moved defect “${item.title}” to Trash`),
      });
    },

    async importSystemData(systemId, rows) {
      const at = now();
      const systems = touchSystem(systemId, at);
      const own = <T extends { systemId: string }>(items: T[]) => items.filter((x) => x.systemId === systemId);
      const { milestones, testCases, bugs } = normalizeImportRows(rows);
      const newMilestones = selectNewItems(milestones, new Set(own(state.milestones).map((m) => milestoneKey(m.title))), (m) => milestoneKey(m.title));
      const newCases = selectNewItems(testCases, new Set(own(state.testCases).map((t) => testCaseKey(t.code))), (t) => testCaseKey(t.code));
      const newBugs = selectNewItems(bugs, new Set(own(state.bugs).map((b) => bugKey(b.testCaseCode, b.title))), (b) => bugKey(b.testCaseCode, b.title));
      let sortOrder = own(state.milestones).length;
      commit({
        systems: newMilestones.length + newCases.length + newBugs.length > 0 ? systems : state.systems,
        milestones: [
          ...state.milestones,
          ...newMilestones.map((m) => ({ id: newId('ms'), systemId, ...m, phase: m.phase ?? '', sortOrder: sortOrder++, updatedAt: at, categoryIds: [] })),
        ],
        testCases: [...state.testCases, ...newCases.map((t) => ({ id: newId('tc'), systemId, ...t, updatedAt: at, categoryIds: [] }))],
        bugs: [...newBugs.map((b) => ({ id: newId('bug'), systemId, ...b, createdAt: at, updatedAt: at, categoryIds: [] })), ...state.bugs],
      });
      return {
        milestonesAdded: newMilestones.length,
        milestonesSkipped: rows.milestones.length - newMilestones.length,
        testCasesAdded: newCases.length,
        testCasesSkipped: rows.testCases.length - newCases.length,
        bugsAdded: newBugs.length,
        bugsSkipped: rows.bugs.length - newBugs.length,
      };
    },

    async createMeeting(systemId, input) {
      const at = now();
      const id = newId('mtg');
      const meeting = {
        id,
        systemId,
        title: trimCap(input.title, 140),
        meetingDate: trimCap(input.meetingDate, 20),
        attendees: trimCap(input.attendees, 240),
        summary: trimCap(input.summary, 1500),
        fileName: input.file ? trimCap(input.file.name, 160) : undefined,
        fileType: input.file?.type ? trimCap(input.file.type, 120) : undefined,
        fileSize: input.file?.size,
        fileUrl: null,
        createdAt: at,
        updatedAt: at,
        categoryIds: [],
      };
      const meetings = [...state.meetings, meeting].sort(
        (a, b) => b.meetingDate.localeCompare(a.meetingDate) || b.createdAt - a.createdAt,
      );
      commit({ systems: touchSystem(systemId, at), meetings });
      return id;
    },
    async updateMeeting(meetingId, patch) {
      const existing = state.meetings.find((m) => m.id === meetingId);
      if (!existing) throw new Error('Meeting minutes not found.');
      const title = trimCap(patch.title, 140);
      if (title.length < 2) throw new Error('Meeting title must be at least 2 characters.');
      const meetingDate = trimCap(patch.meetingDate, 20);
      if (meetingDate.length < 4) throw new Error('Meeting date is required.');
      const at = now();
      const meetings = state.meetings
        .map((m) =>
          m.id === meetingId
            ? {
                ...m,
                title,
                meetingDate,
                attendees: trimCap(patch.attendees, 240),
                summary: trimCap(patch.summary, 1500),
                updatedAt: at,
              }
            : m,
        )
        .sort((a, b) => b.meetingDate.localeCompare(a.meetingDate) || b.createdAt - a.createdAt);
      commit({ systems: touchSystem(existing.systemId, at), meetings });
    },
    async deleteMeeting(meetingId) {
      const item = state.meetings.find((m) => m.id === meetingId);
      if (!item) return;
      trashedMeetings.set(meetingId, item);
      const entry: QaTrashItem = {
        id: item.id,
        systemId: item.systemId,
        kind: 'meeting',
        title: item.title,
        subtitle: item.meetingDate,
        status: item.fileName ? 'Has file' : 'Minutes',
        deletedAt: now(),
      };
      commit({
        meetings: state.meetings.filter((m) => m.id !== meetingId),
        trash: [entry, ...(state.trash ?? [])],
      });
    },

    createCategory,
    async updateCategory(categoryId, rawName, rawColor) {
      const category = state.categories.find((c) => c.id === categoryId);
      if (!category) throw new Error('Category not found.');
      const name = cleanCategoryName(rawName);
      const color = assertCategoryColor(rawColor);
      assertUniqueCategoryName(name, categoriesIn(category.systemId, category.scope), categoryId);
      patchItem('categories', categoryId, { name, color }, 'Category not found.');
    },
    async deleteCategory(categoryId) {
      const category = state.categories.find((c) => c.id === categoryId);
      if (!category) return;
      const list = category.scope as ScopedList;
      commit({
        categories: state.categories.filter((c) => c.id !== categoryId),
        [list]: (state[list] as { id: string; categoryIds?: string[] }[]).map((x) =>
          x.categoryIds?.includes(categoryId) ? { ...x, categoryIds: x.categoryIds.filter((id) => id !== categoryId) } : x,
        ),
      });
    },
    async setItemCategories(scope, itemId, categoryIds) {
      const item = (state[scope as ScopedList] as { id: string; systemId: string }[]).find((x) => x.id === itemId);
      if (!item) throw new Error('Item not found.');
      setIds(scope, itemId, sanitizeCategoryIds(categoryIds, categoriesIn(item.systemId, scope).map((c) => c.id)));
    },
    async applyAutoCategories(systemId, scope, proposals) {
      if (!state.systems.some((s) => s.id === systemId)) throw new Error('System not found.');
      const existing = [...categoriesIn(systemId, scope)];
      const byName = new Map(existing.map((c) => [c.name.toLowerCase(), c.id] as const));
      let created = 0;
      const wanted = new Map<string, string[]>();
      for (const proposal of proposals) {
        const name = cleanCategoryName(proposal.name);
        let id = byName.get(name.toLowerCase());
        if (!id) {
          if (existing.length >= MAX_CATEGORIES_PER_SCOPE) continue;
          const used = new Set(existing.map((c) => c.color));
          const color = CATEGORY_COLORS.find((c) => !used.has(c)) ?? CATEGORY_COLORS[existing.length % CATEGORY_COLORS.length];
          id = await createCategory(systemId, scope, name, color);
          existing.push(state.categories.find((c) => c.id === id)!);
          byName.set(name.toLowerCase(), id);
          created++;
        }
        for (const itemId of proposal.itemIds) wanted.set(itemId, [...(wanted.get(itemId) ?? []), id]);
      }
      const allowed = existing.map((c) => c.id);
      let tagged = 0;
      for (const [itemId, add] of wanted) {
        const item = (state[scope as ScopedList] as { id: string; systemId: string; categoryIds?: string[] }[]).find(
          (x) => x.id === itemId,
        );
        if (!item || item.systemId !== systemId) continue;
        const current = item.categoryIds ?? [];
        const next = sanitizeCategoryIds([...current, ...add], allowed);
        if (next.length === current.length && next.every((id, i) => id === current[i])) continue;
        setIds(scope, itemId, next);
        tagged++;
      }
      return { created, tagged };
    },

    async restoreTrashItem(kind: QaTrashKind, itemId: string) {
      const at = now();
      const nextTrash = (state.trash ?? []).filter((x) => !(x.kind === kind && x.id === itemId));
      switch (kind) {
        case 'milestone': {
          const item = trashedMilestones.get(itemId);
          if (!item) throw new Error('Milestone not found.');
          trashedMilestones.delete(itemId);
          commit({
            systems: touchSystem(item.systemId, at),
            milestones: [...state.milestones, { ...item, updatedAt: at }].sort((a, b) => a.sortOrder - b.sortOrder),
            trash: nextTrash,
          });
          return;
        }
        case 'testCase': {
          const item = trashedTestCases.get(itemId);
          if (!item) throw new Error('Test case not found.');
          trashedTestCases.delete(itemId);
          commit({
            systems: touchSystem(item.systemId, at),
            testCases: [...state.testCases, { ...item, updatedAt: at }],
            trash: nextTrash,
            activityLogs: logEvent(item.systemId, 'trash', `Restored test case ${item.code} from Trash`, at),
          });
          return;
        }
        case 'bug': {
          const item = trashedBugs.get(itemId);
          if (!item) throw new Error('Defect not found.');
          trashedBugs.delete(itemId);
          commit({
            systems: touchSystem(item.systemId, at),
            bugs: [{ ...item, updatedAt: at }, ...state.bugs].sort((a, b) => b.createdAt - a.createdAt),
            trash: nextTrash,
          });
          return;
        }
        case 'meeting': {
          const item = trashedMeetings.get(itemId);
          if (!item) throw new Error('Meeting minutes not found.');
          trashedMeetings.delete(itemId);
          commit({
            systems: touchSystem(item.systemId, at),
            meetings: [...state.meetings, { ...item, updatedAt: at }].sort(
              (a, b) => b.meetingDate.localeCompare(a.meetingDate) || b.createdAt - a.createdAt,
            ),
            trash: nextTrash,
          });
          return;
        }
      }
    },

    async purgeTrashItem(kind: QaTrashKind, itemId: string) {
      if (kind === 'milestone') trashedMilestones.delete(itemId);
      else if (kind === 'testCase') trashedTestCases.delete(itemId);
      else if (kind === 'bug') trashedBugs.delete(itemId);
      else if (kind === 'meeting') trashedMeetings.delete(itemId);
      commit({
        trash: (state.trash ?? []).filter((x) => !(x.kind === kind && x.id === itemId)),
      });
    },

    async emptyTrash(systemId: string) {
      const current = state.trash ?? [];
      const toRemove = current.filter((x) => x.systemId === systemId);
      for (const item of toRemove) {
        if (item.kind === 'milestone') trashedMilestones.delete(item.id);
        else if (item.kind === 'testCase') trashedTestCases.delete(item.id);
        else if (item.kind === 'bug') trashedBugs.delete(item.id);
        else if (item.kind === 'meeting') trashedMeetings.delete(item.id);
      }
      commit({
        trash: current.filter((x) => x.systemId !== systemId),
      });
      return { purged: toRemove.length };
    },
  };
}
