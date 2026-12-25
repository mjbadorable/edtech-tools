/**
 * Convex QA Workspace adapter. Binds the passcode once and calls the real Convex functions
 * through the generated, type-checked `api`, so a renamed or reshaped mutation fails the build.
 */
import type { ConvexReactClient } from 'convex/react';
import { useQuery } from 'convex/react';
import { api } from '../../../convex/_generated/api';
import type { Id, TableNames } from '../../../convex/_generated/dataModel';
import { validateScreenshotFile } from './screenshots';
import type { QaWorkspaceSnapshot } from './types';
import type { QaWorkspaceAdapter } from './workspace';

/** Ids cross the seam as strings; Convex validates them again with v.id() on the server. */
const id = <T extends TableNames>(value: string) => value as Id<T>;

export function createConvexQaWorkspaceAdapter(client: ConvexReactClient, passcode: string): QaWorkspaceAdapter {
  const m = api.qaTracker;
  return {
    useSnapshot: (): QaWorkspaceSnapshot | undefined => useQuery(m.getWorkspace, { passcode }),

    createSystem: (input) => client.mutation(m.createSystem, { passcode, ...input }),
    updateSystemPhase: (systemId, phase) =>
      client.mutation(m.updateSystemPhase, { passcode, systemId: id<'qaSystems'>(systemId), phase }),
    updateSystemName: (systemId, name) =>
      client.mutation(m.updateSystemName, { passcode, systemId: id<'qaSystems'>(systemId), name }),
    updateSystem: (systemId, patch) =>
      client.mutation(m.updateSystem, { passcode, systemId: id<'qaSystems'>(systemId), ...patch }),
    deleteSystem: (systemId) => client.mutation(m.deleteSystem, { passcode, systemId: id<'qaSystems'>(systemId) }),

    createMilestone: (systemId, input) =>
      client.mutation(m.createMilestone, { passcode, systemId: id<'qaSystems'>(systemId), ...input }),
    updateMilestone: (milestoneId, patch) =>
      client.mutation(m.updateMilestone, { passcode, milestoneId: id<'qaMilestones'>(milestoneId), ...patch }),
    updateMilestoneStatus: (milestoneId, status) =>
      client.mutation(m.updateMilestoneStatus, { passcode, milestoneId: id<'qaMilestones'>(milestoneId), status }),
    updateMilestonePhase: (milestoneId, phase) =>
      client.mutation(m.updateMilestonePhase, { passcode, milestoneId: id<'qaMilestones'>(milestoneId), phase }),
    deleteMilestone: (milestoneId) =>
      client.mutation(m.deleteMilestone, { passcode, milestoneId: id<'qaMilestones'>(milestoneId) }),

    createTestCase: (systemId, input) =>
      client.mutation(m.createTestCase, { passcode, systemId: id<'qaSystems'>(systemId), ...input }),
    updateTestCase: (testCaseId, patch) =>
      client.mutation(m.updateTestCase, { passcode, testCaseId: id<'qaTestCases'>(testCaseId), ...patch }),
    deleteTestCase: (testCaseId) =>
      client.mutation(m.deleteTestCase, { passcode, testCaseId: id<'qaTestCases'>(testCaseId) }),
    async addTestCaseScreenshot(testCaseId, file) {
      const check = validateScreenshotFile(file);
      if (!check.ok) throw new Error(check.error);
      const uploadUrl = await client.mutation(m.generateTestCaseUploadUrl, { passcode });
      const res = await fetch(uploadUrl, {
        method: 'POST',
        headers: { 'Content-Type': file.type || 'image/png' },
        body: file,
      });
      if (!res.ok) throw new Error('Screenshot upload failed.');
      const { storageId } = (await res.json()) as { storageId?: Id<'_storage'> };
      if (!storageId) throw new Error('Screenshot upload did not return a storage ID.');
      return client.mutation(m.addTestCaseScreenshot, {
        passcode,
        testCaseId: id<'qaTestCases'>(testCaseId),
        storageId,
        fileName: file.name || 'screenshot.png',
        fileType: file.type || 'image/png',
        fileSize: file.size,
      });
    },
    removeTestCaseScreenshot: (testCaseId, storageId) =>
      client.mutation(m.removeTestCaseScreenshot, {
        passcode,
        testCaseId: id<'qaTestCases'>(testCaseId),
        storageId: storageId as Id<'_storage'>,
      }),

    createBug: (systemId, input) => client.mutation(m.createBug, { passcode, systemId: id<'qaSystems'>(systemId), ...input }),
    updateBug: (bugId, patch) => client.mutation(m.updateBug, { passcode, bugId: id<'qaBugs'>(bugId), ...patch }),
    updateBugStatus: (bugId, status) => client.mutation(m.updateBugStatus, { passcode, bugId: id<'qaBugs'>(bugId), status }),
    deleteBug: (bugId) => client.mutation(m.deleteBug, { passcode, bugId: id<'qaBugs'>(bugId) }),

    importSystemData: (systemId, rows) =>
      client.mutation(m.importSystemData, { passcode, systemId: id<'qaSystems'>(systemId), ...rows }),

    async createMeeting(systemId, { file, ...minutes }) {
      let storageId: Id<'_storage'> | undefined;
      if (file) {
        const uploadUrl = await client.mutation(m.generateMeetingUploadUrl, { passcode });
        const res = await fetch(uploadUrl, {
          method: 'POST',
          headers: { 'Content-Type': file.type || 'application/octet-stream' },
          body: file,
        });
        if (!res.ok) throw new Error('Document upload failed.');
        storageId = ((await res.json()) as { storageId?: Id<'_storage'> }).storageId;
      }
      return client.mutation(m.createMeeting, {
        passcode,
        systemId: id<'qaSystems'>(systemId),
        ...minutes,
        fileName: file?.name,
        fileType: file?.type || undefined,
        fileSize: file?.size,
        storageId,
      });
    },
    updateMeeting: (meetingId, patch) =>
      client.mutation(m.updateMeeting, { passcode, meetingId: id<'qaMeetings'>(meetingId), ...patch }),
    deleteMeeting: (meetingId) => client.mutation(m.deleteMeeting, { passcode, meetingId: id<'qaMeetings'>(meetingId) }),

    createCategory: (systemId, scope, name, color) =>
      client.mutation(m.createCategory, { passcode, systemId: id<'qaSystems'>(systemId), scope, name, color }),
    updateCategory: (categoryId, name, color) =>
      client.mutation(m.updateCategory, { passcode, categoryId: id<'qaCategories'>(categoryId), name, color }),
    deleteCategory: (categoryId) =>
      client.mutation(m.deleteCategory, { passcode, categoryId: id<'qaCategories'>(categoryId) }),
    setItemCategories: (scope, itemId, categoryIds) =>
      client.mutation(m.setItemCategories, { passcode, scope, itemId, categoryIds: categoryIds.map(id<'qaCategories'>) }),
    applyAutoCategories: (systemId, scope, proposals) =>
      client.mutation(m.applyAutoCategories, { passcode, systemId: id<'qaSystems'>(systemId), scope, proposals }),

    restoreTrashItem: (kind, itemId) => client.mutation(m.restoreTrashItem, { passcode, kind, itemId }),
    purgeTrashItem: (kind, itemId) => client.mutation(m.purgeTrashItem, { passcode, kind, itemId }),
    emptyTrash: (systemId) => client.mutation(m.emptyTrash, { passcode, systemId: id<'qaSystems'>(systemId) }),
  };
}
