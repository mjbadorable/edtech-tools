import { describe, it, expect } from 'vitest';
import { utils, write } from 'xlsx';
import {
  buildQaSummaryText,
  computeSystemMetrics,
  nextTestCaseCode,
  parseQaBackupJson,
} from '../src/lib/qa-tracker/metrics';
import { qaReportFileName, renderQaSignOffPdfBlob } from '../src/lib/qa-tracker/pdf';
import { parseQaWorkbook } from '../src/lib/qa-tracker/importXlsx';
import { bugKey, milestoneKey, selectNewItems, testCaseKey } from '../convex/qaImportKeys';
import {
  qaBugInputSchema,
  qaMilestoneInputSchema,
  qaSystemInputSchema,
  qaTestCaseInputSchema,
  type QaBug,
  type QaMilestone,
  type QaSystem,
  type QaTestCase,
} from '../src/lib/qa-tracker/types';

const sampleSystem: QaSystem = {
  id: 'sys-1',
  name: 'In-House School Management System',
  code: 'SMS',
  environmentUrl: 'https://staging.usa.edu.ph',
  owner: 'ITS / EdTech',
  version: 'v1.0',
  phase: 'In QA',
  notes: '',
  createdAt: 1,
  updatedAt: 1,
};

describe('qa-tracker schemas', () => {
  it('validates and trims system, milestone, test case, and bug inputs', () => {
    expect(qaSystemInputSchema.parse({ name: '  WFDMS  ', code: ' WFDMS ' }).name).toBe('WFDMS');
    expect(qaMilestoneInputSchema.parse({ title: '  UAT Pilot  ' }).status).toBe('Not Started');
    expect(
      qaTestCaseInputSchema.parse({
        code: 'TC-001',
        module: 'Enrollment',
        scenario: 'Enroll a regular student',
        expectedResult: 'Student appears in section roster',
      }).status,
    ).toBe('Pending');
    expect(qaBugInputSchema.parse({ title: 'Save button freezes on empty form' }).severity).toBe('Medium');
  });

  it('rejects empty required fields', () => {
    expect(() => qaSystemInputSchema.parse({ name: '', code: '' })).toThrow();
    expect(() => qaBugInputSchema.parse({ title: 'a' })).toThrow();
  });
});

describe('computeSystemMetrics', () => {
  it('reports Not Started when a system has no items', () => {
    const m = computeSystemMetrics([], [], []);
    expect(m.readiness).toBe('Not Started');
    expect(m.passRatePct).toBeNull();
    expect(m.milestoneCounts.pct).toBeNull();
  });

  it('marks Blocked when there is an open Critical bug or blocked test case', () => {
    const m = computeSystemMetrics(
      [{ status: 'Done' }],
      [{ status: 'Pass' }],
      [{ status: 'Open', severity: 'Critical' }],
    );
    expect(m.readiness).toBe('Blocked');
    expect(m.openBugs.critical).toBe(1);
  });

  it('marks Ready for Sign-Off when all milestones are Done, all tests Pass, and no Critical/High bugs remain', () => {
    const m = computeSystemMetrics(
      [{ status: 'Done' }, { status: 'Done' }],
      [{ status: 'Pass' }, { status: 'Pass' }],
      [
        { status: 'Closed', severity: 'Critical' },
        { status: 'Open', severity: 'Low' },
      ],
    );
    expect(m.readiness).toBe('Ready for Sign-Off');
    expect(m.passRatePct).toBe(100);
    expect(m.milestoneCounts.pct).toBe(100);
    expect(m.openBugs.total).toBe(1);
  });
});

describe('helpers & PDF export', () => {
  it('increments TC-NNN codes cleanly', () => {
    expect(nextTestCaseCode([])).toBe('TC-001');
    expect(nextTestCaseCode(['TC-001', 'TC-009', 'OTHER'])).toBe('TC-010');
  });

  it('builds a concise plain-text QA summary including active defects', () => {
    const milestones: QaMilestone[] = [
      { id: 'm1', systemId: 'sys-1', title: 'Functional QA', targetDate: '2026-12-15', status: 'Done', owner: 'Marvin', notes: '', sortOrder: 0, updatedAt: 1 },
    ];
    const testCases: QaTestCase[] = [
      { id: 't1', systemId: 'sys-1', code: 'TC-001', module: 'Grades', scenario: 'Encode midterm score', expectedResult: 'Saved cleanly', status: 'Fail', notes: '', updatedAt: 1 },
    ];
    const bugs: QaBug[] = [
      { id: 'b1', systemId: 'sys-1', title: 'Rounding mismatch on 74.5', severity: 'High', status: 'Open', testCaseCode: 'TC-001', stepsToReproduce: '', actualResult: '74', expectedResult: '75', createdAt: 1, updatedAt: 1 },
    ];
    const text = buildQaSummaryText(sampleSystem, milestones, testCases, bugs);
    expect(text).toContain('SMS (In-House School Management System)');
    expect(text).toContain('[High] [TC-001] Rounding mismatch on 74.5 (Open)');
  });

  it('parses valid backup JSON and rejects invalid payloads', () => {
    const json = JSON.stringify({
      version: 1,
      exportedAt: '2026-12-09T00:00:00Z',
      systems: [{ name: 'WFDMS', code: 'WFDMS', phase: 'In QA', milestones: [], testCases: [], bugs: [] }],
    });
    expect(parseQaBackupJson(json).systems).toHaveLength(1);
    expect(() => parseQaBackupJson('{"version":2}')).toThrow();
  });

  it('generates safe QA Sign-Off PDF filename and non-empty PDF blob', () => {
    expect(qaReportFileName('SMS', new Date('2026-12-09T00:00:00Z'))).toBe('SMS - QA Sign-Off Report 2026-12-09.pdf');
    const blob = renderQaSignOffPdfBlob(sampleSystem, [], [], [], { now: new Date('2026-12-09T00:00:00Z') });
    expect(blob.type).toBe('application/pdf');
    expect(blob.size).toBeGreaterThan(500);
  });
});

// ---------------------------------------------------------------------------------------------
// Excel workbook importer
// ---------------------------------------------------------------------------------------------

const CANARY = 'hunter2-canary-secret';

function makeWorkbook(sheets: Record<string, unknown[][]>): Uint8Array {
  const wb = utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) utils.book_append_sheet(wb, utils.aoa_to_sheet(rows), name);
  return new Uint8Array(write(wb, { type: 'array', bookType: 'xlsx' }));
}

const TIMELINE_ROWS: unknown[][] = [
  ['Development of WFDMS: The TIMELINE'],
  [],
  [],
  ['TASK TITLE', 'RESPONSIBLE', 'START DATE', 'DUE DATE', 'DURATION BY DAYS', 'COMPLETION Remarks'],
  ['Week 1 Meeting', null, null, null, null, null, 0.2], // section header: no owner, no dates
  ['Meeting 1 - Creation of Timeline', 'EdTechEss and Developers', 45478, 45478, 1, 'Done'],
  ['Start of UAT', 'EdtecheSS', 45636, 45639, 4, '30%'],
  ['Pilot Testing Start', 'EdtecheSS', 45610, 45637, 20, '0%'],
  ['Final Meeting', 'EdTechEss and Developers', 45674, 45674, 1, null],
  [null, null, 'TOTAL NO. DAYS:', null, 50],
  ['Prepared by: EdTechESS'],
];

const TRACKER_ROWS: unknown[][] = [
  ['WFDMS TRACKER'],
  [],
  [
    'Ticket no', 'Raised Concern / Suggestions', 'Responsible', 'Report Created', 'Date Resolved',
    'Expected Deployment Date', 'Report Status', 'Edtech Status', 'Developer Status', 'Remarks', 'Developer Remarks',
  ],
  ['Admin '],
  ['ADM-001', 'Admin Multiple Login on the super admin', 'Developers', 45772, 45832, 45810, 'Done', 'Work in Progress', 'Done', 'Discussed with the team', 'Pop-up to select role is missing'],
  ['ADM-002', 'Email notification feature for new accounts', null, null, null, null, 'Phase 2', 'Forwarded to Developer', 'Under Development', null, null],
  ['ADM-003', 'Faculty upload button is not visible', null, null, null, null, 'Pending', 'Waiting for Feedback', 'Waiting for Feedback', 'Needs screenshot', null],
  ['Passwords'], // a section label, not a credential
];

const PILOT_MAJOR_ROWS: unknown[][] = [
  ['No.', 'Feedback / Issue', 'Description', 'Classification/ Remarks', 'Status', 'Remarks'],
  [1, 'Missing rejected deliverables on faculty view', 'Scenario: the supervisor rejects a deliverable', 'Major', 'Done', 'Checked as of June 24, 2026'],
  [2, 'Subject assignment added after publish', 'Program was published under a new semester', 'Major', 'Open', null],
  [null, null, null, null, null, null],
];

const PILOT_MINOR_ROWS: unknown[][] = [
  ['No.', 'Feedback / Issue', 'Description', 'Classification/ Remarks', 'Status', 'Remarks'],
  [1, 'Sorting order of faculty names', 'Update the listing query', 'Minor', 'Done', 'Checked as of June 22, 2026'],
];

const SHEET9_ROWS: unknown[][] = [
  ['Requirement Reference', 'Test Function', 'Test Description', 'Test example', 'Test steps', 'Expected Result', 'Actual Result', 'Bug ticket', 'Remarks', 'Tested by', 'Date tested', 'Student', 'Teacher'],
  ['ADM-001', 'Login Page', 'Validate login page when credentials are correct', 'UI', '1. Open the application login page and check that the password field is masked', 'Login page loaded successfully', null, null, null, 'BJ', null, 'Passed', null],
  [null, null, null, 'UI', '2. Enter correct credentials', 'User logged in successfully.', null, null, null, null, null, null, null],
  [null, null, null, 'UI', 'Click Sign in', null, null, null, null, null, null, null, null],
  ['ADM-002', null, 'Validate logout', 'UI', '1. Click logout', 'Session ends', null, null, null, null, null, 'Failed', null],
  [null, 'Dashboard', null, 'UI', '1. Open dashboard', 'Dashboard shows widgets', null, null, null, null, null, 'Passed', null],
];

const SENSITIVE_SHEETS: Record<string, unknown[][]> = {
  'Phase 1 Accounts': [['Username', 'Password'], ['teacher@school.edu', CANARY]],
  PORTAL_LINKS: [['Portal', 'URL'], ['Admin', `https://example.test/${CANARY}`]],
  Sheet12: [[CANARY]],
  Suggestions: [[' '], ['No.', 'Admin', 'User Accounts', 'Passwords'], [1, 'x', CANARY, CANARY]],
  'Roster notes': [['Name', 'Account'], ['a', CANARY]],
};

const fullWorkbook = () =>
  makeWorkbook({
    'Transition Timeline': TIMELINE_ROWS.map((r, i) => (i === 3 ? ['TASK TITLE', 'RESPONSIBLE', 'START DATE', 'DUE DATE', 'DURATION BY DAYS', 'MONTH(s)'] : r.slice(0, 5))),
    WFDMSTimeline: TIMELINE_ROWS,
    'WFDMS Tracker': TRACKER_ROWS,
    'Pilot Testing Feedback (Major C': PILOT_MAJOR_ROWS,
    'Pilot Testing Feedback (Minor C': PILOT_MINOR_ROWS,
    Sheet9: SHEET9_ROWS,
    ...SENSITIVE_SHEETS,
    MonitoringActivties: [['Project Monitoring Activties'], ['Activity: ', 'Set-up of Server']],
  });

describe('parseQaWorkbook: milestones', () => {
  const { milestones, warnings } = parseQaWorkbook(fullWorkbook());

  it('skips section headers, totals and footers and keeps real tasks in order', () => {
    expect(milestones.map((m) => m.title)).toEqual([
      'Meeting 1 - Creation of Timeline',
      'Start of UAT',
      'Pilot Testing Start',
      'Final Meeting',
    ]);
  });

  it('converts Excel serial dates to YYYY-MM-DD and maps the responsible party', () => {
    const first = milestones[0];
    expect(first.targetDate).toBe('2024-07-05');
    expect(first.owner).toBe('EdTechEss and Developers');
    expect(milestones[1].targetDate).toBe('2024-12-13'); // due date 45639, not the start date 45636
  });

  it('maps COMPLETION Remarks to a milestone status', () => {
    expect(milestones.map((m) => m.status)).toEqual(['Done', 'In Progress', 'Not Started', 'Not Started']);
  });

  it('merges the same task found on several timeline tabs instead of duplicating it', () => {
    expect(milestones.filter((m) => m.title === 'Meeting 1 - Creation of Timeline')).toHaveLength(1);
    expect(milestones[0].status).toBe('Done'); // the Transition Timeline tab has no completion column
    expect(warnings.some((w) => /merged \d+ duplicate milestone/i.test(w))).toBe(true);
  });
});

describe('parseQaWorkbook: bugs', () => {
  const { bugs } = parseQaWorkbook(fullWorkbook());
  const tracker = bugs.filter((b) => /^ADM-/.test(b.testCaseCode));
  const pilot = bugs.filter((b) => !b.testCaseCode);

  it('maps WFDMS Tracker rows and skips its section labels', () => {
    expect(tracker.map((b) => b.testCaseCode)).toEqual(['ADM-001', 'ADM-002', 'ADM-003']);
    expect(tracker[0].title).toBe('Admin Multiple Login on the super admin');
    expect(bugs.some((b) => b.title === 'Passwords' || b.title === 'Admin')).toBe(false);
  });

  it('maps tracker status: Done closes, Work in Progress / Under Development is In Progress, else Open', () => {
    expect(tracker.map((b) => b.status)).toEqual(['Closed', 'In Progress', 'Open']);
    expect(tracker.every((b) => b.severity === 'Medium')).toBe(true);
  });

  it('maps Remarks to actualResult and Developer Remarks to expectedResult', () => {
    expect(tracker[0].actualResult).toBe('Discussed with the team');
    expect(tracker[0].expectedResult).toBe('Pop-up to select role is missing');
  });

  it('maps pilot feedback: Major is High, Minor is Low, Status Done closes, description becomes the steps', () => {
    const byTitle = Object.fromEntries(pilot.map((b) => [b.title, b]));
    expect(byTitle['Missing rejected deliverables on faculty view']).toMatchObject({
      severity: 'High',
      status: 'Closed',
      stepsToReproduce: 'Scenario: the supervisor rejects a deliverable',
      actualResult: 'Checked as of June 24, 2026',
    });
    expect(byTitle['Subject assignment added after publish']).toMatchObject({ severity: 'High', status: 'Open' });
    expect(byTitle['Sorting order of faculty names']).toMatchObject({ severity: 'Low', status: 'Closed' });
    expect(pilot).toHaveLength(3); // the blank trailing row is ignored
  });
});

describe('parseQaWorkbook: test cases (Sheet9 layout)', () => {
  const { testCases } = parseQaWorkbook(fullWorkbook());

  it('finds the tab by its headers, whatever it is called', () => {
    const renamed = parseQaWorkbook(makeWorkbook({ 'Login tests': SHEET9_ROWS }));
    expect(renamed.testCases).toHaveLength(testCases.length);
  });

  it('carries forward blank Requirement Reference and Test Function cells', () => {
    expect(testCases.map((t) => [t.code, t.module])).toEqual([
      ['ADM-001-01', 'Login Page'],
      ['ADM-001-02', 'Login Page'],
      ['ADM-002-01', 'Login Page'],
      ['ADM-002-02', 'Dashboard'],
    ]);
  });

  it('builds the scenario from description and steps, and maps the expected result', () => {
    expect(testCases[0].scenario).toContain('Validate login page when credentials are correct');
    expect(testCases[0].scenario).toContain('1. Open the application login page');
    expect(testCases[0].expectedResult).toBe('Login page loaded successfully');
    expect(testCases[1].scenario).toContain('2. Enter correct credentials');
  });

  it('appends steps that have no expected result to the previous test case instead of dropping them', () => {
    expect(testCases[1].scenario).toContain('Click Sign in');
  });

  it('maps Passed to Pass and everything else to Pending', () => {
    expect(testCases.map((t) => t.status)).toEqual(['Pass', 'Pending', 'Pending', 'Pass']);
  });

  it('is not tricked by the word "password" inside a test step', () => {
    expect(testCases.length).toBeGreaterThan(0);
  });
});

describe('parseQaWorkbook: privacy guard and output', () => {
  const result = parseQaWorkbook(fullWorkbook());

  it('never parses account, password or portal-link tabs', () => {
    expect(JSON.stringify(result)).not.toContain(CANARY);
    const sensitive = result.skippedSheets.filter((s) => s.reason === 'sensitive').map((s) => s.name);
    expect(sensitive).toEqual(
      expect.arrayContaining(['Phase 1 Accounts', 'PORTAL_LINKS', 'Sheet12', 'Suggestions', 'Roster notes']),
    );
  });

  it('lists tabs it does not recognise as skipped, but not as sensitive', () => {
    expect(result.skippedSheets).toContainEqual({ name: 'MonitoringActivties', reason: 'unrecognised' });
  });

  it('does not skip tabs it imported', () => {
    const names = result.skippedSheets.map((s) => s.name);
    for (const kept of ['WFDMSTimeline', 'Transition Timeline', 'WFDMS Tracker', 'Sheet9']) expect(names).not.toContain(kept);
  });

  it('returns only items that pass the shared input schemas', () => {
    for (const m of result.milestones) expect(() => qaMilestoneInputSchema.parse(m)).not.toThrow();
    for (const t of result.testCases) expect(() => qaTestCaseInputSchema.parse(t)).not.toThrow();
    for (const b of result.bugs) expect(() => qaBugInputSchema.parse(b)).not.toThrow();
  });

  it('truncates over-long text to the schema limits instead of failing the row', () => {
    const long = 'x'.repeat(400);
    const r = parseQaWorkbook(makeWorkbook({ 'WFDMS Tracker': [['Ticket no', 'Raised Concern / Suggestions', 'Remarks'], ['ADM-009', long, long]] }));
    expect(r.bugs).toHaveLength(1);
    expect(r.bugs[0].title.length).toBeLessThanOrEqual(140);
    expect(r.bugs[0].actualResult.length).toBeLessThanOrEqual(400);
  });

  it('returns empty lists and a warning for a workbook with nothing recognisable', () => {
    const r = parseQaWorkbook(makeWorkbook({ Misc: [['a', 'b'], [1, 2]] }));
    expect(r.milestones).toHaveLength(0);
    expect(r.testCases).toHaveLength(0);
    expect(r.bugs).toHaveLength(0);
    expect(r.warnings.length).toBeGreaterThan(0);
  });

  it('throws a readable error for a file that is not a workbook', () => {
    expect(() => parseQaWorkbook(new TextEncoder().encode('not a workbook, just text'))).toThrow(/workbook|read/i);
  });
});

describe('import de-duplication keys', () => {
  it('treats titles and codes as the same regardless of case and spacing', () => {
    expect(milestoneKey('  Start of  UAT ')).toBe(milestoneKey('start of uat'));
    expect(testCaseKey(' adm-001-01 ')).toBe(testCaseKey('ADM-001-01'));
    expect(bugKey('ADM-001', 'Admin  Login')).toBe(bugKey('adm-001', 'admin login'));
    expect(bugKey('', 'Admin Login')).not.toBe(bugKey('ADM-001', 'Admin Login'));
  });

  it('keeps only items that are not already stored, and de-duplicates inside the batch', () => {
    const fresh = selectNewItems(
      [{ title: 'A' }, { title: 'a ' }, { title: 'B' }, { title: 'C' }],
      new Set([milestoneKey('b')]),
      (m) => milestoneKey(m.title),
    );
    expect(fresh.map((m) => m.title)).toEqual(['A', 'C']);
  });
});

import { buildMonthGrid, formatDisplayDate, formatFileSize, initialCalendarMonth } from '../src/lib/qa-tracker/calendar';
import { qaMeetingInputSchema } from '../src/lib/qa-tracker/types';

describe('calendar & meeting helpers', () => {
  it('builds a 7-column month grid and places milestones on matching dates', () => {
    const ms: QaMilestone[] = [
      { id: '1', systemId: 's', title: 'Kickoff', targetDate: '2024-07-05', status: 'Done', owner: 'EdTech', notes: '', sortOrder: 0, updatedAt: 1 },
      { id: '2', systemId: 's', title: 'Design', targetDate: '2024-07-18', status: 'Not Started', owner: 'Dev', notes: '', sortOrder: 1, updatedAt: 1 },
    ];
    const grid = buildMonthGrid(2024, 6, ms); // July 2024 (0-indexed month 6)
    expect(grid.length % 7).toBe(0);
    expect(grid.find((c) => c.isoDate === '2024-07-05')?.milestones).toHaveLength(1);
    expect(grid.find((c) => c.isoDate === '2024-07-18')?.milestones[0].title).toBe('Design');
    expect(initialCalendarMonth(ms)).toEqual({ year: 2024, month: 6 });
    expect(formatDisplayDate('2024-07-05')).toBe('Jul 5, 2024');
    expect(formatFileSize(1536)).toBe('1.5 KB');
  });

  it('validates meeting notes input', () => {
    const parsed = qaMeetingInputSchema.parse({
      title: '  WFDMS Sprint Review  ',
      meetingDate: '2026-12-09',
      attendees: 'EdTech, Developers',
      summary: 'Reviewed pilot feedback items.',
    });
    expect(parsed.title).toBe('WFDMS Sprint Review');
    expect(() => qaMeetingInputSchema.parse({ title: '', meetingDate: '' })).toThrow();
  });
});

import { read as readXlsx, utils as xlsxUtils } from 'xlsx';
import { buildQaMatrixWorkbookBytes, QA_MATRIX_HEADERS, qaMatrixFileName } from '../src/lib/qa-tracker/exportXlsx';

describe('Manual QA Matrix export & expanded statuses', () => {
  it('excludes Out of Scope and Deferred from pass rate and flags Blocker as Blocked', () => {
    const m = computeSystemMetrics(
      [{ status: 'Done' }],
      [
        { status: 'Pass' },
        { status: 'Out of Scope' },
        { status: 'Deferred' },
      ],
      [],
    );
    expect(m.testCounts.total).toBe(1);
    expect(m.passRatePct).toBe(100);
    expect(m.readiness).toBe('Ready for Sign-Off');

    const blocked = computeSystemMetrics([], [{ status: 'Blocker' }], []);
    expect(blocked.readiness).toBe('Blocked');
    expect(blocked.testCounts.blocked).toBe(1);
  });

  it('exports a 12-column Manual QA Matrix .xlsx workbook with QA Legend sheet', () => {
    expect(qaMatrixFileName('WFDMS', new Date('2026-12-09T00:00:00Z'))).toBe(
      'WFDMS - Manual QA Matrix 2026-12-09.xlsx',
    );
    const tc: QaTestCase = {
      id: 't1',
      systemId: 'sys-1',
      code: 'ADM-001',
      module: 'Login Page',
      testType: 'UI',
      roleScope: 'Student',
      scenario: 'Open login page',
      expectedResult: 'Login page loads',
      actualResult: 'Loaded cleanly',
      bugTicket: '',
      testedBy: 'Marvin',
      dateTested: '2026-12-09',
      status: 'Pass',
      notes: 'Verified on Chrome',
      updatedAt: 1,
    };
    const bytes = buildQaMatrixWorkbookBytes({ code: 'WFDMS', name: 'WFDMS' }, [tc]);
    const wb = readXlsx(bytes, { type: 'array' });
    expect(wb.SheetNames).toEqual(['WFDMS Matrix', 'QA Legend']);
    const rows = xlsxUtils.sheet_to_json<string[]>(wb.Sheets['WFDMS Matrix'], { header: 1 });
    expect(rows[0]).toEqual([...QA_MATRIX_HEADERS]);
    expect(rows[1][0]).toBe('ADM-001');
    expect(rows[1][15]).toBe('Passed');
  });
});

import {
  completedMeetingsWithoutMinutes,
  computeReleaseGates,
  groupMilestonesByMonth,
  isMilestoneOverdue,
  parseBugRemarks,
  splitTestSteps,
} from '../src/lib/qa-tracker/v2Helpers';

describe('QA Tracker v2 helpers', () => {
  it('computes release gates, overdue milestones, and unresolved bug counts', () => {
    const milestones: QaMilestone[] = [
      { id: 'm1', systemId: 's', title: 'Meeting 1', targetDate: '2024-07-05', status: 'Done', owner: 'EdTech', notes: '', sortOrder: 0, updatedAt: 1 },
      { id: 'm2', systemId: 's', title: 'Setup Server', targetDate: '2024-07-30', status: 'Not Started', owner: 'Dev', notes: '', sortOrder: 1, updatedAt: 1 },
    ];
    const testCases: QaTestCase[] = [
      { id: 't1', systemId: 's', code: 'TC-001', module: 'Login', testType: 'UI', roleScope: '', scenario: 'Open login', expectedResult: 'Loads', actualResult: '', bugTicket: '', testedBy: '', dateTested: '', status: 'Pass', notes: '', updatedAt: 1 },
      { id: 't2', systemId: 's', code: 'TC-002', module: 'Login', testType: 'FUNC', roleScope: '', scenario: 'Sign in', expectedResult: 'Dashboard', actualResult: '', bugTicket: '', testedBy: '', dateTested: '', status: 'Pending', notes: '', updatedAt: 1 },
    ];
    const bugs: QaBug[] = [
      { id: 'b1', systemId: 's', title: 'Bug 1', severity: 'Medium', status: 'Open', testCaseCode: 'ADM-001', stepsToReproduce: '', actualResult: '', expectedResult: '', createdAt: 1, updatedAt: 1 },
      { id: 'b2', systemId: 's', title: 'Bug 2', severity: 'Low', status: 'In Progress', testCaseCode: 'ADM-002', stepsToReproduce: '', actualResult: '', expectedResult: '', createdAt: 1, updatedAt: 1 },
      { id: 'b3', systemId: 's', title: 'Bug 3', severity: 'High', status: 'Closed', testCaseCode: 'ADM-003', stepsToReproduce: '', actualResult: '', expectedResult: '', createdAt: 1, updatedAt: 1 },
    ];
    expect(isMilestoneOverdue(milestones[0], '2026-12-09')).toBe(false);
    expect(isMilestoneOverdue(milestones[1], '2026-12-09')).toBe(true);

    const summary = computeReleaseGates({ phase: 'In QA' }, milestones, testCases, bugs, '2026-12-09');
    expect(summary.ready).toBe(false);
    expect(summary.metCount).toBe(1); // no open critical/high bugs
    expect(summary.unresolvedCount).toBe(2);
    expect(summary.overdueCount).toBe(1);
    expect(summary.oldestOverdue?.title).toBe('Setup Server');
  });

  it('groups milestones by month and counts Done per month', () => {
    const milestones: QaMilestone[] = [
      { id: 'm1', systemId: 's', title: 'A', targetDate: '2024-07-05', status: 'Done', owner: '', notes: '', sortOrder: 0, updatedAt: 1 },
      { id: 'm2', systemId: 's', title: 'B', targetDate: '2024-07-18', status: 'Not Started', owner: '', notes: '', sortOrder: 1, updatedAt: 1 },
      { id: 'm3', systemId: 's', title: 'C', targetDate: '', status: 'Not Started', owner: '', notes: '', sortOrder: 2, updatedAt: 1 },
    ];
    const groups = groupMilestonesByMonth(milestones);
    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({ label: 'July 2024', doneCount: 1, totalCount: 2 });
    expect(groups[1]).toMatchObject({ label: 'Undated', doneCount: 0, totalCount: 1 });
  });

  it('splits numbered test steps and parses QA vs Developer remarks', () => {
    expect(splitTestSteps('1. Open login page 2. Enter credentials 3. Click Login')).toEqual([
      'Open login page',
      'Enter credentials',
      'Click Login',
    ]);
    expect(parseBugRemarks('Needs discussion', 'Dev: Note: added upload button')).toEqual({
      qaNote: 'Needs discussion',
      devNote: 'added upload button',
    });
  });

  it('finds completed Meeting milestones that do not yet have minutes', () => {
    const milestones: QaMilestone[] = [
      { id: 'm1', systemId: 's', title: 'Meeting 1 - Kickoff', targetDate: '2024-07-05', status: 'Done', owner: '', notes: '', sortOrder: 0, updatedAt: 1 },
      { id: 'm2', systemId: 's', title: 'Meeting 2 - Design', targetDate: '2024-07-12', status: 'Done', owner: '', notes: '', sortOrder: 1, updatedAt: 1 },
      { id: 'm3', systemId: 's', title: 'Setup Server', targetDate: '2024-07-30', status: 'Done', owner: '', notes: '', sortOrder: 2, updatedAt: 1 },
    ];
    const meetings = [
      { id: 'mt1', systemId: 's', title: 'Meeting 1 - Kickoff', meetingDate: '2024-07-05', attendees: '', summary: '', createdAt: 1, updatedAt: 1 },
    ];
    const missing = completedMeetingsWithoutMinutes(milestones, meetings);
    expect(missing.map((m) => m.title)).toEqual(['Meeting 2 - Design']);
  });
});

import {
  computeModuleHealth,
  findLinkedBugs,
  groupMilestonesByPhase,
  nextBugStatus,
} from '../src/lib/qa-tracker/v2Helpers';

describe('Timeline phase grouping', () => {
  it('groups milestones into Phase 1 and Phase 2 with completion counts', () => {
    const ms: QaMilestone[] = [
      { id: '1', systemId: 's', title: 'Kickoff', phase: 'Phase 1', targetDate: '2024-07-05', status: 'Done', owner: '', notes: '', sortOrder: 0, updatedAt: 1 },
      { id: '2', systemId: 's', title: 'Pilot', phase: 'Phase 1', targetDate: '2024-08-10', status: 'Not Started', owner: '', notes: '', sortOrder: 1, updatedAt: 1 },
      { id: '3', systemId: 's', title: 'Phase 2 Launch', phase: 'Phase 2', targetDate: '2026-01-15', status: 'Done', owner: '', notes: '', sortOrder: 2, updatedAt: 1 },
    ];
    const groups = groupMilestonesByPhase(ms);
    expect(groups.map((g) => ({ phase: g.phase, done: g.doneCount, total: g.totalCount, pct: g.pct }))).toEqual([
      { phase: 'Phase 1', done: 1, total: 2, pct: 50 },
      { phase: 'Phase 2', done: 1, total: 1, pct: 100 },
    ]);
  });
});

describe('Plane-inspired QA helpers', () => {
  it('advances bug statuses sequentially through Kanban columns', () => {
    expect(nextBugStatus('Open')).toBe('In Progress');
    expect(nextBugStatus('In Progress')).toBe('Retest');
    expect(nextBugStatus('Retest')).toBe('Closed');
    expect(nextBugStatus('Closed')).toBeNull();
  });

  it('links bugs by exact code, ticket, or requirement prefix and computes module health', () => {
    const cases: QaTestCase[] = [
      { id: 't1', systemId: 's', code: 'ADM-001-01', module: 'Login Page', testType: 'UI', roleScope: 'Faculty', scenario: 'Load login', expectedResult: 'Loads', actualResult: '', bugTicket: 'BUG-123', testedBy: 'Marvin', dateTested: '', status: 'Pass', notes: '', updatedAt: 1 },
      { id: 't2', systemId: 's', code: 'ADM-001-02', module: 'Login Page', testType: 'FUNC', roleScope: 'Faculty', scenario: 'Submit creds', expectedResult: 'Logs in', actualResult: '', bugTicket: '', testedBy: 'Marvin', dateTested: '', status: 'Pending', notes: '', updatedAt: 1 },
      { id: 't3', systemId: 's', code: 'DEL-001-01', module: 'Deliverables', testType: 'FUNC', roleScope: 'Faculty', scenario: 'Upload PDF', expectedResult: 'Saved', actualResult: '', bugTicket: '', testedBy: 'Marvin', dateTested: '', status: 'Pass', notes: '', updatedAt: 1 },
    ];
    const bugs: QaBug[] = [
      { id: 'b1', systemId: 's', title: 'Login button misaligned', severity: 'Medium', status: 'Open', testCaseCode: 'BUG-123', stepsToReproduce: '', actualResult: '', expectedResult: '', createdAt: 1, updatedAt: 1 },
      { id: 'b2', systemId: 's', title: 'Session timeout on login', severity: 'High', status: 'In Progress', testCaseCode: 'ADM-001', stepsToReproduce: '', actualResult: '', expectedResult: '', createdAt: 1, updatedAt: 1 },
      { id: 'b3', systemId: 's', title: 'Old login bug', severity: 'Low', status: 'Closed', testCaseCode: 'ADM-001', stepsToReproduce: '', actualResult: '', expectedResult: '', createdAt: 1, updatedAt: 1 },
    ];

    expect(findLinkedBugs(cases[0], bugs).map((b) => b.id)).toEqual(['b1', 'b2', 'b3']);
    const health = computeModuleHealth(cases, bugs);
    expect(health).toEqual([
      { module: 'Login Page', total: 2, passed: 1, pending: 1, failed: 0, passRate: 50, openBugs: 2 },
      { module: 'Deliverables', total: 1, passed: 1, pending: 0, failed: 0, passRate: 100, openBugs: 0 },
    ]);
  });
});

describe('parseQaWorkbook workbook caps (xlsx security hardening)', () => {
  const bookBytes = (sheets: Record<string, unknown[][]>) => {
    const wb = utils.book_new();
    for (const [name, rows] of Object.entries(sheets)) utils.book_append_sheet(wb, utils.aoa_to_sheet(rows), name);
    return new Uint8Array(write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);
  };

  it('rejects a file over 20 MB with a size message, not a generic read error', () => {
    const big = new Uint8Array(20 * 1024 * 1024 + 1);
    big[0] = 0x50;
    big[1] = 0x4b;
    expect(() => parseQaWorkbook(big)).toThrow(/20 MB/);
  });

  it('rejects a workbook with more than 30 sheets', () => {
    const sheets = Object.fromEntries(Array.from({ length: 31 }, (_, i) => [`Tab ${i + 1}`, [['x']]]));
    expect(() => parseQaWorkbook(bookBytes(sheets))).toThrow(/31 sheets.*limit is 30/);
  });

  it('rejects a sheet over the row cap instead of importing a truncated tab', () => {
    const rows = [['Task Title', 'Status'], ...Array.from({ length: 10 }, (_, i) => [`Task ${i}`, 'Done'])];
    expect(() =>
      parseQaWorkbook(bookBytes({ 'WFDMS Timeline': rows }), { maxBytes: 20 * 1024 * 1024, maxSheets: 30, maxRowsPerSheet: 5 }),
    ).toThrow(/"WFDMS Timeline".*11 rows.*limit is 5/);
  });

  it('still rejects non-workbook bytes with the original message', () => {
    expect(() => parseQaWorkbook(new TextEncoder().encode('hello'))).toThrow(/not an Excel workbook/);
  });
});
