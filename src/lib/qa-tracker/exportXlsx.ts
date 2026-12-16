import { utils, write } from 'xlsx';
import type { QaBug, QaSystem, QaTestCase } from './types';

export const QA_MATRIX_HEADERS = [
  'Test Case ID',
  'Module',
  'Test Type',
  'User Role',
  'Test Scenario',
  'Preconditions',
  'Test Steps',
  'Test Data',
  'Expected Result',
  'Actual Result',
  'Priority',
  'Bug Ticket',
  'Remarks',
  'Tested By',
  'Date Tested',
  'Result',
] as const;

export const QA_BUGS_HEADERS = [
  'Bug #',
  'Defect Title',
  'Test Case Ref',
  'Steps to Reproduce',
  'Actual Result',
  'Expected Result',
  'Severity',
  'Status',
  'Last Updated',
] as const;

function cleanFilePrefix(codeOrName: string): string {
  return (
    codeOrName
      .trim()
      .replace(/[\\/:*?"<>|]/g, '')
      .replace(/\s+/g, ' ') || 'QA'
  );
}

export function qaMatrixFileName(codeOrName: string, now: Date = new Date()): string {
  return `${cleanFilePrefix(codeOrName)} - Manual QA Matrix ${now.toISOString().slice(0, 10)}.xlsx`;
}

export function qaBugsFileName(codeOrName: string, now: Date = new Date()): string {
  return `${cleanFilePrefix(codeOrName)} - Defect Log ${now.toISOString().slice(0, 10)}.xlsx`;
}

export function buildQaMatrixWorkbookBytes(
  system: Pick<QaSystem, 'code' | 'name'>,
  testCases: QaTestCase[],
): Uint8Array {
  const rows = testCases.map((tc) => [
    tc.code,
    tc.module,
    tc.testType ?? 'FUNC',
    tc.roleScope || '',
    tc.scenario,
    tc.preconditions || '',
    tc.steps || '',
    tc.testData || '',
    tc.expectedResult,
    tc.actualResult || '',
    tc.priority ?? 'Medium',
    tc.bugTicket || '',
    tc.notes || '',
    tc.testedBy || '',
    tc.dateTested || '',
    tc.status === 'Pass' ? 'Passed' : tc.status,
  ]);

  const ws = utils.aoa_to_sheet([[...QA_MATRIX_HEADERS], ...rows]);
  ws['!cols'] = [
    { wch: 16 },
    { wch: 18 },
    { wch: 12 },
    { wch: 14 },
    { wch: 30 },
    { wch: 24 },
    { wch: 36 },
    { wch: 24 },
    { wch: 32 },
    { wch: 30 },
    { wch: 10 },
    { wch: 14 },
    { wch: 24 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
  ];

  const legendWs = utils.aoa_to_sheet([
    ['Status / Type', 'Meaning'],
    ['Passed', 'Expected result verified'],
    ['Minor', 'UI design, grammar'],
    ['Major', 'Functionality issue'],
    ['Critical', 'Blocks testing, but testable in another scenario'],
    ['Blocker', 'Blocks testing completely'],
    ['Out of Scope', 'Not testable for this user'],
    ['Deferred', 'No longer testable due to new design'],
    ['UI', 'User interface / visual check'],
    ['FUNC', 'Core functional requirement'],
    ['Negative', 'Negative / invalid input scenario'],
    ['Out of the Box', 'Exploratory check outside developer spec that can still surface bugs'],
  ]);
  legendWs['!cols'] = [{ wch: 18 }, { wch: 56 }];

  const wb = utils.book_new();
  utils.book_append_sheet(wb, ws, `${system.code.slice(0, 20) || 'QA'} Matrix`);
  utils.book_append_sheet(wb, legendWs, 'QA Legend');

  return write(wb, { type: 'array', bookType: 'xlsx' }) as Uint8Array;
}

export function buildQaBugsWorkbookBytes(
  system: Pick<QaSystem, 'code' | 'name'>,
  bugs: QaBug[],
): Uint8Array {
  const rows = bugs.map((b, i) => [
    `BUG-${String(i + 1).padStart(3, '0')}`,
    b.title,
    b.testCaseCode || '',
    b.stepsToReproduce || '',
    b.actualResult || '',
    b.expectedResult || '',
    b.severity,
    b.status,
    b.updatedAt ? new Date(b.updatedAt).toISOString().slice(0, 10) : '',
  ]);
  const ws = utils.aoa_to_sheet([[...QA_BUGS_HEADERS], ...rows]);
  ws['!cols'] = [
    { wch: 10 },
    { wch: 34 },
    { wch: 16 },
    { wch: 38 },
    { wch: 32 },
    { wch: 32 },
    { wch: 12 },
    { wch: 14 },
    { wch: 14 },
  ];
  const wb = utils.book_new();
  utils.book_append_sheet(wb, ws, `${system.code.slice(0, 18) || 'QA'} Defects`);
  return write(wb, { type: 'array', bookType: 'xlsx' }) as Uint8Array;
}
