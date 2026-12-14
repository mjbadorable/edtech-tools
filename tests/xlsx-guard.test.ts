import { describe, it, expect } from 'vitest';
import { utils, write } from 'xlsx';
import {
  WORKBOOK_LIMITS,
  WorkbookLimitError,
  assertWorkbookFileSize,
  readFirstSheetJson,
  readWorkbookGuarded,
} from '../src/lib/xlsx-guard';

const MB = 1024 * 1024;

/** Build an .xlsx in memory: one entry per sheet, each a list of rows (arrays of cells). */
function workbookBytes(sheets: Record<string, unknown[][]>): Uint8Array {
  const wb = utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) utils.book_append_sheet(wb, utils.aoa_to_sheet(rows), name);
  return new Uint8Array(write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);
}

const rowsOf = (n: number) => Array.from({ length: n }, (_, i) => [i === 0 ? 'Header' : i]);

/** A readable message: no stack frames, no internal error names, no "upload" wording (PRODUCT.md). */
function expectReadable(message: string) {
  expect(message).not.toMatch(/\n\s+at |TypeError|RangeError|undefined/);
  expect(message).not.toMatch(/upload/i);
}

describe('workbook limits', () => {
  it('caps files at 20 MB, 30 sheets and 50,000 rows per sheet', () => {
    expect(WORKBOOK_LIMITS).toEqual({ maxBytes: 20 * MB, maxSheets: 30, maxRowsPerSheet: 50_000 });
  });

  it('accepts a file of exactly 20 MB and rejects one byte more with a readable message', () => {
    expect(() => assertWorkbookFileSize(20 * MB)).not.toThrow();
    let err: unknown;
    try {
      assertWorkbookFileSize(20 * MB + 1);
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(WorkbookLimitError);
    const msg = (err as Error).message;
    expect(msg).toMatch(/20 MB/);
    expectReadable(msg);
  });

  it('rejects oversized bytes before parsing them', () => {
    const big = new Uint8Array(20 * MB + 1);
    big[0] = 0x50; // zip magic, so only the size check can stop it
    big[1] = 0x4b;
    expect(() => readWorkbookGuarded(big)).toThrow(WorkbookLimitError);
    expect(() => readFirstSheetJson(big)).toThrow(/20 MB/);
  });

  it('rejects a workbook with more sheets than the limit', () => {
    const bytes = workbookBytes({ A: [['x']], B: [['x']], C: [['x']], D: [['x']] });
    expect(() => readWorkbookGuarded(bytes, { ...WORKBOOK_LIMITS, maxSheets: 3 })).toThrow(/4 sheets.*limit is 3/i);
    expect(() => readWorkbookGuarded(bytes, { ...WORKBOOK_LIMITS, maxSheets: 4 })).not.toThrow();
  });

  it('rejects 31 sheets under the real cap', () => {
    const sheets = Object.fromEntries(Array.from({ length: 31 }, (_, i) => [`S${i + 1}`, [['x']]]));
    expect(() => readWorkbookGuarded(workbookBytes(sheets))).toThrow(WorkbookLimitError);
  });

  it('rejects a sheet over the row limit instead of silently truncating it', () => {
    const bytes = workbookBytes({ Grades: rowsOf(6) });
    let err: unknown;
    try {
      readWorkbookGuarded(bytes, { ...WORKBOOK_LIMITS, maxRowsPerSheet: 5 });
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(WorkbookLimitError);
    expect((err as Error).message).toMatch(/"Grades".*6 rows.*limit is 5/i);
    expectReadable((err as Error).message);
    expect(() => readWorkbookGuarded(bytes, { ...WORKBOOK_LIMITS, maxRowsPerSheet: 6 })).not.toThrow();
  });

  it('allows exactly 50,000 rows and rejects 50,001 under the real cap', () => {
    expect(() => readWorkbookGuarded(workbookBytes({ S: rowsOf(50_000) }))).not.toThrow();
    expect(() => readWorkbookGuarded(workbookBytes({ S: rowsOf(50_001) }))).toThrow(/50,001 rows.*limit is 50,000/);
  }, 30_000);
});

describe('readFirstSheetJson (grade report ingest)', () => {
  it('reads a realistic ~10,000-row MasterSoft-sized export in full', () => {
    const header = ['Session', 'Section Name'];
    const rows = [header, ...Array.from({ length: 9_877 }, (_, i) => ['2026-1', 100 + i])];
    const raw = readFirstSheetJson(workbookBytes({ Sheet1: rows })) as Record<string, unknown>[];
    expect(raw).toHaveLength(9_877);
    // Same options as before the guard: formatted text, nulls for blanks.
    expect(raw[0]).toEqual({ Session: '2026-1', 'Section Name': '100' });
  });

  it('only reads the first sheet', () => {
    const raw = readFirstSheetJson(workbookBytes({ First: [['A'], [1]], Second: [['B'], [2]] }));
    expect(raw).toEqual([{ A: '1' }]);
  });

  it('explains an empty workbook clearly', () => {
    const wb = utils.book_new();
    utils.book_append_sheet(wb, utils.aoa_to_sheet([]), 'Empty');
    const bytes = new Uint8Array(write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);
    expect(readFirstSheetJson(bytes)).toEqual([]);
  });
});
