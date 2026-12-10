import { utils, write } from 'xlsx';
import type { QaSystem, QaTestCase } from './types';

export const QA_MATRIX_HEADERS = [
  'Requirement Reference',
  'Test Function',
  'Test Type',
  'User Role',
  'Test Description / Steps',
  'Expected Result',
  'Actual Result',
  'Bug Ticket',
  'Remarks',
  'Tested By',
  'Date Tested',
  'Result',
] as const;

export function qaMatrixFileName(codeOrName: string, now: Date = new Date()): string {
  const clean = codeOrName
    .trim()
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, ' ');
  const stamp = now.toISOString().slice(0, 10);
  return `${clean || 'QA'} - Manual QA Matrix ${stamp}.xlsx`;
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
    tc.expectedResult,
    tc.actualResult || '',
    tc.bugTicket || '',
    tc.notes || '',
    tc.testedBy || '',
    tc.dateTested || '',
    tc.status === 'Pass' ? 'Passed' : tc.status,
  ]);

  const ws = utils.aoa_to_sheet([[...QA_MATRIX_HEADERS], ...rows]);
  ws['!cols'] = [
    { wch: 18 },
    { wch: 20 },
    { wch: 14 },
    { wch: 14 },
    { wch: 38 },
    { wch: 32 },
    { wch: 32 },
    { wch: 14 },
    { wch: 28 },
    { wch: 16 },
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
