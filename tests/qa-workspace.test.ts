import { describe, it, expect } from 'vitest';
import { utils, write } from 'xlsx';
import {
  buildQaBackup,
  cleanError,
  createQaWorkspaceActions,
  type QaNotice,
  type QaWorkspaceAdapter,
} from '../src/lib/qa-tracker/workspace';
import {
  createInMemoryQaWorkspaceAdapter,
  type InMemoryQaWorkspaceAdapter,
} from '../src/lib/qa-tracker/inMemoryWorkspaceAdapter';
import { parseQaWorkbook } from '../src/lib/qa-tracker/importXlsx';
import { parseQaBackupJson } from '../src/lib/qa-tracker/metrics';
import { CATEGORY_COLORS, type QaTestCaseDraft } from '../src/lib/qa-tracker/types';

/** A workspace driven only through its public interface, with every toast captured. */
function setup(
  adapter: QaWorkspaceAdapter & Pick<InMemoryQaWorkspaceAdapter, 'getSnapshot'> = createInMemoryQaWorkspaceAdapter(),
) {
  const notices: QaNotice[] = [];
  const ws = createQaWorkspaceActions({
    adapter,
    getSnapshot: adapter.getSnapshot,
    notify: (tone, text) => notices.push({ tone, text }),
  });
  return { adapter, ws, notices, snap: () => adapter.getSnapshot() };
}

const SYSTEM = { name: 'Work Flow Deliverable Management System', code: 'wfdms', environmentUrl: '', owner: 'EdTech', version: '' };

/** A test case carrying every optional field the old import and backup paths dropped. */
const FULL_CASE: QaTestCaseDraft = {
  code: 'ADM-01',
  module: 'Admin',
  testType: 'Negative',
  roleScope: 'Super Admin',
  preconditions: 'Account is active',
  steps: '1. Sign in as Super Admin 2. Open role picker',
  testData: 'user: admin@test',
  priority: 'High',
  scenario: 'S'.repeat(400),
  expectedResult: 'Role picker appears after login',
  actualResult: 'Picker missing on second login',
  bugTicket: 'ADM-001',
  testedBy: 'QA Lead',
  dateTested: '2026-12-01',
  status: 'Major',
  notes: 'Retest after hotfix',
};

describe('QA Workspace: systems', () => {
  it('creates, renames, moves phase, and deletes a system with toasts', async () => {
    const { ws, notices, snap } = setup();
    const id = await ws.createSystem(SYSTEM);
    expect(id).toBeTruthy();
    expect(snap().systems[0]).toMatchObject({ code: 'WFDMS', phase: 'In QA' });
    expect(notices.at(-1)).toEqual({ tone: 'ok', text: 'Registered WFDMS.' });

    expect(await ws.renameSystem(id!, '  WFDMS   v2 ')).toBe(true);
    expect(snap().systems[0].name).toBe('WFDMS v2');
    expect(notices.at(-1)).toEqual({ tone: 'ok', text: 'System name updated.' });

    expect(await ws.renameSystem(id!, '   ')).toBe(false);
    expect(notices.at(-1)).toEqual({ tone: 'error', text: 'System name cannot be empty.' });

    expect(await ws.setSystemPhase(id!, 'UAT')).toBe(true);
    expect(snap().systems[0].phase).toBe('UAT');

    await ws.addMilestone(id!, { title: 'Kickoff', phase: 'Phase 1', targetDate: '', owner: '' });
    expect(await ws.deleteSystem(id!)).toBe(true);
    expect(snap().systems).toHaveLength(0);
    expect(snap().milestones).toHaveLength(0);
  });
});

describe('QA Workspace: milestones', () => {
  it('adds, edits every field, changes status and phase, and deletes', async () => {
    const { ws, notices, snap } = setup();
    const sys = (await ws.createSystem(SYSTEM))!;
    expect(await ws.addMilestone(sys, { title: 'UAT Walkthrough', phase: 'Phase 2', targetDate: '2026-12-20', owner: 'QA' })).toBe(true);
    const ms = snap().milestones[0];
    expect(ms).toMatchObject({ title: 'UAT Walkthrough', phase: 'Phase 2', status: 'Not Started', sortOrder: 0 });

    const patch = { title: 'UAT Sign-off', phase: 'Phase 3', targetDate: '2026-12-28', status: 'In Progress' as const, owner: 'Registrar', notes: 'Bring checklist' };
    expect(await ws.updateMilestone(ms.id, patch)).toBe(true);
    expect(snap().milestones[0]).toMatchObject(patch);
    expect(notices.at(-1)).toEqual({ tone: 'ok', text: '“UAT Sign-off” saved.' });

    await ws.setMilestoneStatus(ms.id, 'Done');
    expect(snap().milestones[0].status).toBe('Done');
    expect(notices.at(-1)).toEqual({ tone: 'ok', text: '“UAT Sign-off” marked Done.' });

    await ws.setMilestonePhase(ms.id, 'General');
    expect(snap().milestones[0].phase).toBe('General');
    expect(notices.at(-1)).toEqual({ tone: 'info', text: '“UAT Sign-off” moved to General.' });

    expect(await ws.deleteMilestone(ms.id)).toBe(true);
    expect(snap().milestones).toHaveLength(0);
  });

  it('rejects a one-letter title on edit and reports why', async () => {
    const { ws, notices, snap } = setup();
    const sys = (await ws.createSystem(SYSTEM))!;
    await ws.addMilestone(sys, { title: 'Kickoff', phase: 'Phase 1', targetDate: '', owner: '' });
    const ms = snap().milestones[0];
    const ok = await ws.updateMilestone(ms.id, { title: 'K', phase: 'Phase 1', targetDate: '', status: 'Done', owner: '', notes: '' });
    expect(ok).toBe(false);
    expect(notices.at(-1)).toEqual({ tone: 'error', text: 'Milestone title must be at least 2 characters.' });
    expect(snap().milestones[0].title).toBe('Kickoff');
  });
});

describe('QA Workspace: test cases, defects, and minutes', () => {
  it('numbers new test cases, updates optional fields, and deletes', async () => {
    const { ws, snap } = setup();
    const sys = (await ws.createSystem(SYSTEM))!;
    const input = { module: 'Login', testType: 'UI' as const, roleScope: 'Faculty', scenario: 'Open login', expectedResult: 'Form shows', testedBy: 'QA' };
    await ws.addTestCase(sys, input);
    await ws.addTestCase(sys, input);
    expect(snap().testCases.map((t) => t.code)).toEqual(['TC-001', 'TC-002']);

    const tc = snap().testCases[0];
    expect(await ws.updateTestCase(tc.id, { status: 'Fail', actualResult: 'Blank page', bugTicket: 'BUG-9' })).toBe(true);
    expect(snap().testCases[0]).toMatchObject({ status: 'Fail', actualResult: 'Blank page', bugTicket: 'BUG-9', roleScope: 'Faculty' });

    expect(await ws.deleteTestCase(tc.id)).toBe(true);
    expect(snap().testCases.map((t) => t.code)).toEqual(['TC-002']);
  });

  it('logs a defect, moves it through statuses with toasts, and deletes it', async () => {
    const { ws, notices, snap } = setup();
    const sys = (await ws.createSystem(SYSTEM))!;
    await ws.addBug(sys, { title: 'Save freezes', severity: 'High', testCaseCode: 'TC-001', actualResult: 'Spinner', expectedResult: 'Saved' });
    const bug = snap().bugs[0];
    expect(bug).toMatchObject({ status: 'Open', severity: 'High', stepsToReproduce: '' });

    await ws.setBugStatus(bug.id, 'Retest');
    expect(notices.at(-1)).toEqual({ tone: 'info', text: '“Save freezes” moved to Retest.' });
    await ws.setBugStatus(bug.id, 'Closed');
    expect(notices.at(-1)).toEqual({ tone: 'ok', text: '“Save freezes” moved to Closed.' });

    expect(await ws.deleteBug(bug.id)).toBe(true);
    expect(snap().bugs).toHaveLength(0);
  });

  it('records meeting minutes with an attached document and deletes them', async () => {
    const { ws, snap } = setup();
    const sys = (await ws.createSystem(SYSTEM))!;
    const file = new File(['minutes'], 'mom.pdf', { type: 'application/pdf' });
    expect(await ws.addMeeting(sys, { title: 'Week 1', meetingDate: '2026-12-02', attendees: 'QA, Dev', summary: 'Agreed scope', file })).toBe(true);
    expect(snap().meetings[0]).toMatchObject({ title: 'Week 1', fileName: 'mom.pdf', fileType: 'application/pdf', fileSize: 7 });
    expect(await ws.deleteMeeting(snap().meetings[0].id)).toBe(true);
    expect(snap().meetings).toHaveLength(0);
  });
});

describe('QA Workspace: categories', () => {
  it('creates, renames, tags, auto-applies, and deletes categories per scope', async () => {
    const { ws, notices, snap } = setup();
    const sys = (await ws.createSystem(SYSTEM))!;
    await ws.addBug(sys, { title: 'Login fails', severity: 'High', testCaseCode: '', actualResult: '', expectedResult: '' });
    const bugId = snap().bugs[0].id;

    const api = () => ws.categoryApi(sys, 'bugs');
    await api().create('Auth', CATEGORY_COLORS[0]);
    await expect(api().create('auth', CATEGORY_COLORS[1])).rejects.toThrow('A category named "auth" already exists.');
    const cat = api().categories[0];
    expect(ws.categoryApi(sys, 'testCases').categories).toHaveLength(0);

    await api().update(cat.id, 'Authentication', CATEGORY_COLORS[2]);
    expect(api().categories[0]).toMatchObject({ name: 'Authentication', color: CATEGORY_COLORS[2] });

    await api().setItem(bugId, [cat.id, cat.id, 'not-a-category']);
    expect(snap().bugs[0].categoryIds).toEqual([cat.id]);

    const result = await api().applyAuto([{ name: 'UI', itemIds: [bugId] }]);
    expect(result).toEqual({ created: 1, tagged: 1 });
    expect(notices.at(-1)).toEqual({ tone: 'ok', text: 'Auto-categorize applied: 1 new category, 1 item tagged.' });

    await api().remove(cat.id);
    expect(api().categories.map((c) => c.name)).toEqual(['UI']);
    expect(snap().bugs[0].categoryIds).toHaveLength(1);
  });
});

describe('QA Workspace: lossless backup and import', () => {
  it('keeps every test-case field, a 400-character scenario, and milestone phase through import and backup', async () => {
    const { ws, notices, snap } = setup();
    const sys = (await ws.createSystem(SYSTEM))!;
    const target = await ws.importWorkbook({
      fileName: 'wfdms.xlsx',
      activeSystem: snap().systems[0],
      result: {
        milestones: [{ title: 'Pilot Testing', phase: 'Phase 2', targetDate: '2026-12-10', status: 'In Progress', owner: 'QA', notes: '' }],
        testCases: [FULL_CASE],
        bugs: [],
      },
    });
    expect(target).toBe(sys);
    expect(notices.at(-1)).toEqual({ tone: 'ok', text: 'Imported into WFDMS: 1 milestones, 1 test cases, 0 defects.' });

    const stored = snap().testCases[0];
    expect(stored).toMatchObject(FULL_CASE);
    expect(stored.scenario).toHaveLength(400);

    const backup = buildQaBackup(snap(), new Date('2026-12-14T00:00:00Z'));
    const sysBackup = backup.systems[0];
    expect(sysBackup.milestones[0].phase).toBe('Phase 2');
    expect(sysBackup.testCases[0]).toEqual(FULL_CASE);

    // The backup parses with the published schema and restores to the same backup.
    const parsed = parseQaBackupJson(JSON.stringify(backup));
    const fresh = setup();
    const freshSys = (await fresh.ws.createSystem(SYSTEM))!;
    await fresh.ws.importWorkbook({
      fileName: 'backup.json',
      activeSystem: fresh.snap().systems[0],
      result: parsed.systems[0],
    });
    expect(freshSys).toBeTruthy();
    expect(buildQaBackup(fresh.snap(), new Date('2026-12-14T00:00:00Z')).systems[0]).toEqual(sysBackup);
  });

  it('imports a real workbook into a new system named from the file and backs up its phases', async () => {
    const { ws, snap } = setup();
    const wb = utils.book_new();
    utils.book_append_sheet(
      wb,
      utils.aoa_to_sheet([
        ['TASK TITLE', 'RESPONSIBLE', 'START DATE', 'DUE DATE', 'COMPLETION'],
        ['PHASE TWO', null, null, null, null],
        ['Start of UAT', 'EdTech', 45636, 45639, 'Done'],
      ]),
      'WFDMS Timeline',
    );
    const result = parseQaWorkbook(new Uint8Array(write(wb, { type: 'array', bookType: 'xlsx' })));
    const target = await ws.importWorkbook({ fileName: 'WFDMS QA.xlsx', activeSystem: null, result });
    expect(snap().systems[0]).toMatchObject({ id: target, code: 'WFDMS', name: 'Work Flow Deliverable Management System' });
    expect(buildQaBackup(snap(), new Date()).systems[0].milestones[0]).toMatchObject({ title: 'Start of UAT', phase: 'Phase 2', status: 'Done' });
  });
});

describe('QA Workspace: error unwrapping and toasts', () => {
  it('cleanError keeps only the server message from a Convex error', () => {
    const raw = new Error('[CONVEX M(qaTracker:updateMilestone)] [Request ID: abc] Server Error\nUncaught Error: Milestone not found.\n    at handler (../convex/qaTracker.ts:280:31)');
    expect(cleanError(raw, 'fallback')).toBe('Milestone not found.');
    expect(cleanError(new Error('Plain message'), 'fallback')).toBe('Plain message');
    expect(cleanError('not an error', 'fallback')).toBe('fallback');
  });

  it('turns an adapter rejection into one error toast and a false result, never a throw', async () => {
    const base = createInMemoryQaWorkspaceAdapter();
    const failing: QaWorkspaceAdapter = {
      ...base,
      updateBugStatus: () => Promise.reject(new Error('[CONVEX M(qaTracker:updateBugStatus)] Uncaught Error: Bug is locked. at handler')),
      deleteTestCase: () => Promise.reject('offline'),
    };
    const { ws, notices, snap } = setup({ ...failing, getSnapshot: base.getSnapshot });
    const sys = (await ws.createSystem(SYSTEM))!;
    await ws.addBug(sys, { title: 'Save freezes', severity: 'Low', testCaseCode: '', actualResult: '', expectedResult: '' });

    await expect(ws.setBugStatus(snap().bugs[0].id, 'Closed')).resolves.toBe(false);
    expect(notices.at(-1)).toEqual({ tone: 'error', text: 'Bug is locked.' });

    await expect(ws.deleteTestCase('tc-1')).resolves.toBe(false);
    expect(notices.at(-1)).toEqual({ tone: 'error', text: 'Could not move the test case to Trash.' });
    expect(notices.filter((n) => n.tone === 'error')).toHaveLength(2);
  });
});

describe('importSystemData row normalising (shared by Convex and the in-memory adapter)', () => {
  it('keeps the six optional test-case fields and caps scenario at 400 like createTestCase', async () => {
    const { normalizeImportRows } = await import('../convex/qaImportKeys');
    const rows = normalizeImportRows({
      milestones: [{ title: ' Kickoff ', phase: ' Phase 3 ', targetDate: '', status: 'Done', owner: '', notes: '' }],
      testCases: [{ ...FULL_CASE, scenario: 'x'.repeat(450), roleScope: 'r'.repeat(50) }],
      bugs: [],
    });
    expect(rows.milestones[0]).toMatchObject({ title: 'Kickoff', phase: 'Phase 3' });
    expect(rows.testCases[0]).toMatchObject({
      testType: 'Negative',
      roleScope: 'r'.repeat(40),
      actualResult: FULL_CASE.actualResult,
      bugTicket: FULL_CASE.bugTicket,
      testedBy: FULL_CASE.testedBy,
      dateTested: FULL_CASE.dateTested,
    });
    expect(rows.testCases[0].scenario).toHaveLength(400);
  });

  it('preserves preconditions, steps, testData, and priority across create, update, and JSON backup', async () => {
    const { ws, snap } = setup();
    const sys = (await ws.createSystem(SYSTEM))!;
    const ok = await ws.addTestCase(sys, {
      module: 'Login Page',
      testType: 'FUNC',
      priority: 'High',
      roleScope: 'Student',
      preconditions: 'User has a valid account',
      scenario: 'Valid Login',
      steps: '1. Enter valid username 2. Enter valid password 3. Click Login',
      testData: 'Username: user1 / Password: Pass@123',
      expectedResult: 'User logs in and redirects to Dashboard',
      testedBy: 'Marvin',
    });
    expect(ok).toBe(true);
    const tc = snap().testCases[0];
    expect(tc).toMatchObject({
      preconditions: 'User has a valid account',
      steps: '1. Enter valid username 2. Enter valid password 3. Click Login',
      testData: 'Username: user1 / Password: Pass@123',
      priority: 'High',
    });

    await ws.updateTestCase(tc.id, { priority: 'Low', testData: 'N/A', actualResult: 'Redirected cleanly' });
    expect(snap().testCases[0]).toMatchObject({
      priority: 'Low',
      testData: 'N/A',
      actualResult: 'Redirected cleanly',
    });

    const backup = buildQaBackup(snap(), new Date('2026-12-16T00:00:00Z'));
    expect(backup.systems[0].testCases[0]).toMatchObject({
      preconditions: 'User has a valid account',
      steps: '1. Enter valid username 2. Enter valid password 3. Click Login',
      testData: 'N/A',
      priority: 'Low',
    });
  });

  it('edits an existing defect via updateBug and rejects too-short titles', async () => {
    const { ws, snap, notices } = setup();
    const sys = (await ws.createSystem(SYSTEM))!;
    await ws.addBug(sys, {
      title: 'Login fails with Caps Lock',
      severity: 'Medium',
      testCaseCode: 'TC-001',
      stepsToReproduce: '1. Enable Caps Lock 2. Click Login',
      actualResult: 'Invalid password',
      expectedResult: 'Logs in cleanly',
    });
    const bug = snap().bugs[0];
    const ok = await ws.updateBug(bug.id, {
      title: 'Login fails when Caps Lock is ON',
      severity: 'High',
      status: 'In Progress',
      testCaseCode: 'TC-001',
      stepsToReproduce: '1. Turn Caps Lock ON 2. Submit form',
      actualResult: 'Rejected',
      expectedResult: 'Shows Caps Lock warning',
    });
    expect(ok).toBe(true);
    expect(snap().bugs[0]).toMatchObject({
      title: 'Login fails when Caps Lock is ON',
      severity: 'High',
      status: 'In Progress',
    });

    const bad = await ws.updateBug(bug.id, {
      title: 'x',
      severity: 'Low',
      status: 'Open',
      testCaseCode: '',
      stepsToReproduce: '',
      actualResult: '',
      expectedResult: '',
    });
    expect(bad).toBe(false);
    expect(notices.at(-1)?.tone).toBe('error');
  });

  it('exports defects to .xlsx and provides valid starter test-case templates', async () => {
    const { buildQaBugsWorkbookBytes, qaBugsFileName, QA_BUGS_HEADERS } = await import('../src/lib/qa-tracker/exportXlsx');
    const { QA_TEST_CASE_TEMPLATES } = await import('../src/lib/qa-tracker/templates');
    const { read, utils } = await import('xlsx');

    expect(QA_TEST_CASE_TEMPLATES.map((p) => p.cases.length)).toEqual([10, 6, 4]);
    expect(qaBugsFileName('SYS', new Date('2026-12-16T00:00:00Z'))).toBe('SYS - Defect Log 2026-12-16.xlsx');

    const bytes = buildQaBugsWorkbookBytes({ code: 'SYS', name: 'Sample' }, [
      {
        id: 'b1',
        systemId: 's1',
        title: 'Submit freezes',
        severity: 'High',
        status: 'Open',
        testCaseCode: 'TC-001',
        stepsToReproduce: '1. Click Submit',
        actualResult: 'Button stays disabled',
        expectedResult: 'Saves cleanly',
        createdAt: 1,
        updatedAt: Date.UTC(2026, 11, 16),
      },
    ]);
    const wb = read(bytes, { type: 'array' });
    const rows = utils.sheet_to_json<string[]>(wb.Sheets['SYS Defects'], { header: 1 });
    expect(rows[0]).toEqual([...QA_BUGS_HEADERS]);
    expect(rows[1][0]).toBe('BUG-001');
    expect(rows[1][1]).toBe('Submit freezes');
    expect(rows[1][6]).toBe('High');
  });
});

describe('QA Workspace: Trash (soft-delete, restore, purge, empty)', () => {
  it('moves deleted milestones, test cases, defects, and minutes to Trash and restores them cleanly', async () => {
    const { ws, snap } = setup();
    const sys = (await ws.createSystem(SYSTEM))!;
    await ws.addMilestone(sys, { title: 'Sign-off review', phase: 'Phase 1', targetDate: '2026-12-20', owner: 'EdTech' });
    await ws.addTestCase(sys, {
      code: 'TC-001',
      module: 'Auth',
      testType: 'FUNC',
      roleScope: 'Admin',
      scenario: 'Valid Login',
      expectedResult: 'Logs in',
      testedBy: 'Marvin',
    });
    await ws.addBug(sys, {
      title: 'Button freezes',
      severity: 'High',
      testCaseCode: 'TC-001',
      actualResult: 'Frozen',
      expectedResult: 'Submits',
    });
    await ws.addMeeting(sys, {
      title: 'Kickoff MOM',
      meetingDate: '2026-12-16',
      attendees: 'EdTech',
      summary: 'Aligned scope',
      file: null,
    });

    const msId = snap().milestones[0].id;
    const tcId = snap().testCases[0].id;
    const bugId = snap().bugs[0].id;
    const mtgId = snap().meetings[0].id;

    await ws.deleteMilestone(msId);
    await ws.deleteTestCase(tcId);
    await ws.deleteBug(bugId);
    await ws.deleteMeeting(mtgId);

    // Active lists and JSON backups exclude trashed items
    expect(snap().milestones).toHaveLength(0);
    expect(snap().testCases).toHaveLength(0);
    expect(snap().bugs).toHaveLength(0);
    expect(snap().meetings).toHaveLength(0);
    expect(snap().trash).toHaveLength(4);
    const backup = buildQaBackup(snap(), new Date('2026-12-16T00:00:00Z'));
    expect(backup.systems[0].testCases).toHaveLength(0);
    expect(backup.systems[0].bugs).toHaveLength(0);

    // Restore the test case and defect
    await ws.restoreTrashItem('testCase', tcId);
    await ws.restoreTrashItem('bug', bugId);
    expect(snap().testCases).toHaveLength(1);
    expect(snap().testCases[0].code).toBe('TC-001');
    expect(snap().bugs).toHaveLength(1);
    expect(snap().trash).toHaveLength(2);

    // Permanently purge the milestone
    await ws.purgeTrashItem('milestone', msId);
    expect(snap().trash).toHaveLength(1);
    expect(snap().trash![0].kind).toBe('meeting');

    // Empty remaining Trash
    await ws.emptyTrash(sys);
    expect(snap().trash).toHaveLength(0);
  });

  it('guides project progression from In QA -> UAT -> Signed Off via computeReleaseGates', async () => {
    const { computeReleaseGates } = await import('../src/lib/qa-tracker/v2Helpers');
    const ms = [
      { id: 'm1', systemId: 's1', title: 'QA Done', phase: 'Phase 1', targetDate: '2026-12-10', status: 'Done' as const, owner: 'EdTech', notes: '', sortOrder: 0, updatedAt: 1 },
    ];
    const tcs = [
      { id: 't1', systemId: 's1', code: 'TC-001', module: 'Auth', scenario: 'Login', expectedResult: 'Works', status: 'Pass' as const, notes: '', updatedAt: 1 },
    ];

    const inQa = computeReleaseGates({ phase: 'In QA' }, ms, tcs, [], '2026-12-16');
    expect(inQa.qaGatesMet).toBe(true);
    expect(inQa.headline).toBe('Ready for UAT');
    expect(inQa.nextStage).toMatchObject({ label: 'Proceed to UAT', targetPhase: 'UAT', canAdvance: true });

    const inUat = computeReleaseGates({ phase: 'UAT' }, ms, tcs, [], '2026-12-16');
    expect(inUat.headline).toBe('In UAT — ready for sign-off');
    expect(inUat.nextStage).toMatchObject({ label: 'Approve UAT & Release', targetPhase: 'Signed Off', canAdvance: true });

    const released = computeReleaseGates({ phase: 'Signed Off' }, ms, tcs, [], '2026-12-16');
    expect(released.ready).toBe(true);
    expect(released.headline).toBe('Signed off & Released');
    expect(released.nextStage).toBeNull();
  });

  it('supports bulk finish and bulk move-to-Trash across milestones, test cases, and defects', async () => {
    const { ws, snap } = setup();
    const sys = (await ws.createSystem(SYSTEM))!;
    await ws.addMilestone(sys, { title: 'M1', phase: 'Phase 1', targetDate: '', owner: '' });
    await ws.addMilestone(sys, { title: 'M2', phase: 'Phase 1', targetDate: '', owner: '' });
    await ws.addTestCase(sys, {
      code: 'TC-001',
      module: 'Auth',
      testType: 'FUNC',
      roleScope: '',
      scenario: 'Login 1',
      expectedResult: 'OK',
      testedBy: '',
    });
    await ws.addTestCase(sys, {
      code: 'TC-002',
      module: 'Auth',
      testType: 'FUNC',
      roleScope: '',
      scenario: 'Login 2',
      expectedResult: 'OK',
      testedBy: '',
    });
    await ws.addBug(sys, { title: 'Bug 1', severity: 'Medium', testCaseCode: '', actualResult: '', expectedResult: '' });
    await ws.addBug(sys, { title: 'Bug 2', severity: 'Low', testCaseCode: '', actualResult: '', expectedResult: '' });

    const msIds = snap().milestones.map((m) => m.id);
    const tcIds = snap().testCases.map((t) => t.id);
    const bugIds = snap().bugs.map((b) => b.id);

    expect(await ws.bulkFinishMilestones(msIds)).toBe(true);
    expect(snap().milestones.every((m) => m.status === 'Done')).toBe(true);

    expect(await ws.bulkPassTestCases(tcIds)).toBe(true);
    expect(snap().testCases.every((t) => t.status === 'Pass')).toBe(true);

    expect(await ws.bulkCloseBugs(bugIds)).toBe(true);
    expect(snap().bugs.every((b) => b.status === 'Closed')).toBe(true);

    expect(await ws.bulkDeleteMilestones(msIds)).toBe(true);
    expect(await ws.bulkDeleteTestCases(tcIds)).toBe(true);
    expect(await ws.bulkDeleteBugs(bugIds)).toBe(true);

    expect(snap().milestones).toHaveLength(0);
    expect(snap().testCases).toHaveLength(0);
    expect(snap().bugs).toHaveLength(0);
    expect(snap().trash).toHaveLength(6);
  });

  it('edits system settings and meeting minutes and rejects invalid short values', async () => {
    const { ws, snap, notices } = setup();
    const sys = (await ws.createSystem(SYSTEM))!;
    await ws.addMeeting(sys, {
      title: 'Kickoff MOM',
      meetingDate: '2026-12-10',
      attendees: 'EdTech',
      summary: 'Initial notes',
      file: null,
    });
    const mtgId = snap().meetings[0].id;

    expect(
      await ws.updateSystem(sys, {
        name: 'Faculty Deliverable System',
        code: 'fds',
        environmentUrl: 'https://staging.usa.edu.ph/fds',
        owner: 'EdTech Unit',
        version: 'v2.4.0',
        notes: 'Ready for UAT',
      }),
    ).toBe(true);
    expect(snap().systems[0]).toMatchObject({
      name: 'Faculty Deliverable System',
      code: 'FDS',
      environmentUrl: 'https://staging.usa.edu.ph/fds',
      owner: 'EdTech Unit',
      version: 'v2.4.0',
      notes: 'Ready for UAT',
    });

    expect(
      await ws.updateMeeting(mtgId, {
        title: 'UAT Alignment MOM',
        meetingDate: '2026-12-16',
        attendees: 'EdTech, Registrar',
        summary: 'Approved UAT schedule',
      }),
    ).toBe(true);
    expect(snap().meetings[0]).toMatchObject({
      title: 'UAT Alignment MOM',
      meetingDate: '2026-12-16',
      attendees: 'EdTech, Registrar',
      summary: 'Approved UAT schedule',
    });

    // Rejects invalid short code / title cleanly with error toast
    expect(
      await ws.updateSystem(sys, {
        name: 'Valid Name',
        code: 'X',
        environmentUrl: '',
        owner: '',
        version: '',
        notes: '',
      }),
    ).toBe(false);
    expect(notices.at(-1)?.tone).toBe('error');

    expect(
      await ws.updateMeeting(mtgId, {
        title: 'A',
        meetingDate: '2026-12-16',
        attendees: '',
        summary: '',
      }),
    ).toBe(false);
    expect(notices.at(-1)?.tone).toBe('error');
  });

  it('computes independent side-by-side summaries for multiple systems via computeAllSystemSummaries', async () => {
    const { computeAllSystemSummaries } = await import('../src/lib/qa-tracker/v2Helpers');
    const { ws, snap } = setup();
    const sysA = (await ws.createSystem({ ...SYSTEM, name: 'System Alpha', code: 'ALPHA' }))!;
    const sysB = (await ws.createSystem({ ...SYSTEM, name: 'System Beta', code: 'BETA', phase: 'UAT' }))!;

    await ws.addMilestone(sysA, { title: 'Kickoff', phase: 'Phase 1', targetDate: '2026-12-10', owner: 'EdTech' });
    await ws.setMilestoneStatus(snap().milestones[0].id, 'Done');
    await ws.addTestCase(sysA, {
      code: 'TC-001',
      module: 'Auth',
      testType: 'FUNC',
      roleScope: '',
      scenario: 'Login',
      expectedResult: 'OK',
      testedBy: '',
    });
    await ws.updateTestCase(snap().testCases[0].id, { status: 'Pass' });

    await ws.addBug(sysB, {
      title: 'Crash on export',
      severity: 'Critical',
      testCaseCode: '',
      actualResult: 'Blank page',
      expectedResult: 'Downloads',
    });

    const summaries = computeAllSystemSummaries(snap(), '2026-12-16');
    expect(summaries).toHaveLength(2);
    const a = summaries.find((s) => s.system.id === sysA)!;
    const b = summaries.find((s) => s.system.id === sysB)!;

    expect(a.metrics.passRatePct).toBe(100);
    expect(a.release.qaGatesMet).toBe(true);
    expect(b.metrics.openBugs.critical).toBe(1);
    expect(b.release.qaGatesMet).toBe(false);
  });

  it('records activity logs and restores a JSON backup without duplicating existing systems or rows', async () => {
    const { ws, snap } = setup();
    const sys = (await ws.createSystem(SYSTEM))!;
    await ws.setSystemPhase(sys, 'UAT');
    await ws.addTestCase(sys, {
      code: 'TC-001',
      module: 'Auth',
      testType: 'FUNC',
      roleScope: '',
      scenario: 'Login',
      expectedResult: 'OK',
      testedBy: '',
    });
    const tcId = snap().testCases[0].id;
    await ws.deleteTestCase(tcId);
    await ws.restoreTrashItem('testCase', tcId);

    expect((snap().activityLogs ?? []).length).toBeGreaterThanOrEqual(4);
    expect(snap().activityLogs!.some((l) => l.category === 'phase' && l.summary.includes('UAT'))).toBe(true);
    expect(snap().activityLogs!.some((l) => l.category === 'trash' && l.summary.includes('Restored'))).toBe(true);

    const backup = buildQaBackup(snap(), new Date('2026-12-16T00:00:00Z'));
    const fresh = setup();
    const restoredId = await fresh.ws.restoreJsonBackup(backup);
    expect(restoredId).toBeTruthy();
    expect(fresh.snap().systems).toHaveLength(1);
    expect(fresh.snap().testCases).toHaveLength(1);

    // Restoring the same backup again skips duplicates
    await fresh.ws.restoreJsonBackup(backup);
    expect(fresh.snap().systems).toHaveLength(1);
    expect(fresh.snap().testCases).toHaveLength(1);
  });

  it('generates Grade Report follow-up notices and filtered Excel workbooks locally', async () => {
    const { buildFollowUpNotice, buildFilteredFacultyWorkbookBytes, FOLLOW_UP_HEADERS, followUpFileName } =
      await import('../src/lib/grade-engine/followUp');
    const { read, utils } = await import('xlsx');

    const faculty = [
      {
        teacher: 'DELA CRUZ, JUAN',
        status: 'NOT YET ENCODED' as const,
        encodedPeriods: 0,
        totalPeriods: 3,
        classes: [
          {
            college: 'College of Technology',
            program: 'BSCS',
            subject: 'CS 101',
            section: '1A',
            prelim: 'PENDING' as const,
            midTerm: 'PENDING' as const,
            final: 'PENDING' as const,
            prelimStage: 'PENDING' as const,
            midTermStage: 'PENDING' as const,
            finalStage: 'PENDING' as const,
          },
        ],
      },
    ];
    const notice = buildFollowUpNotice({
      scopeLabel: 'College of Technology',
      semester: '1st Sem AY 2026-2027',
      faculty,
      approvals: { completed: 10, submittedToDean: 2, submittedToProgramHead: 3, pending: 3, total: 18 },
    });
    expect(notice).toContain('Grade Encoding Follow-Up — College of Technology (1st Sem AY 2026-2027)');
    expect(notice).toContain('Pending at Dean: 2');
    expect(notice).toContain('1. DELA CRUZ, JUAN — 1 class pending');

    expect(followUpFileName('College of Technology', new Date('2026-12-16T00:00:00Z'))).toBe(
      'Grade-Follow-Up-College-of-Technology-2026-12-16.xlsx',
    );
    const bytes = buildFilteredFacultyWorkbookBytes({ scopeLabel: 'College of Technology', faculty });
    const wb = read(bytes, { type: 'array' });
    const rows = utils.sheet_to_json<string[]>(wb.Sheets[wb.SheetNames[0]], { header: 1 });
    expect(rows[0]).toEqual([...FOLLOW_UP_HEADERS]);
    expect(rows[1][0]).toBe('DELA CRUZ, JUAN');
    expect(rows[1][8]).toBe('Not Yet Submitted');
  });
});
