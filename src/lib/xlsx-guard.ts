/**
 * Bounded SheetJS reading for untrusted Excel files (Grade Report and QA Tracker ingest).
 * Caps the file size, the sheet count and the rows per sheet, and rejects anything over a cap
 * with a plain message instead of parsing it or silently truncating it. Pure and browser-local.
 */
import { read, utils, type WorkBook } from 'xlsx';

export interface WorkbookLimits {
  maxBytes: number;
  maxSheets: number;
  maxRowsPerSheet: number;
}

/** Real MasterSoft exports run about 10,000 rows (9,877 verified), well inside these caps. */
export const WORKBOOK_LIMITS: WorkbookLimits = {
  maxBytes: 20 * 1024 * 1024,
  maxSheets: 30,
  maxRowsPerSheet: 50_000,
};

/** A workbook that is over a cap. Its message is written for the person who chose the file. */
export class WorkbookLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WorkbookLimitError';
  }
}

const fmtMB = (bytes: number) => `${Math.round((bytes / (1024 * 1024)) * 10) / 10} MB`;
const fmtInt = (n: number) => n.toLocaleString('en-US');

/** Check a file's size before reading it (use `File.size` so an oversized file is never loaded). */
export function assertWorkbookFileSize(byteLength: number, limits: WorkbookLimits = WORKBOOK_LIMITS): void {
  if (byteLength > limits.maxBytes) {
    throw new WorkbookLimitError(
      `That file is ${fmtMB(byteLength)}. The limit is ${fmtMB(limits.maxBytes)}; export a smaller range and choose it again.`,
    );
  }
}

/**
 * Parse a workbook within the caps. Rows are parsed only up to one past the cap (`sheetRows`), so an
 * oversized sheet costs bounded memory; its true size comes from `!fullref` and is rejected.
 * Errors from SheetJS itself (a damaged file) are rethrown unchanged for the caller to word.
 */
export function readWorkbookGuarded(data: ArrayBuffer | Uint8Array, limits: WorkbookLimits = WORKBOOK_LIMITS): WorkBook {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  assertWorkbookFileSize(bytes.byteLength, limits);
  const wb = read(bytes, { type: 'array', sheetRows: limits.maxRowsPerSheet + 1 });
  if (wb.SheetNames.length > limits.maxSheets) {
    throw new WorkbookLimitError(
      `That workbook has ${fmtInt(wb.SheetNames.length)} sheets. The limit is ${fmtInt(limits.maxSheets)}.`,
    );
  }
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    const ref = ws?.['!fullref'] ?? ws?.['!ref'];
    if (!ref) continue;
    const rows = utils.decode_range(ref).e.r + 1;
    if (rows > limits.maxRowsPerSheet) {
      throw new WorkbookLimitError(
        `The "${name}" sheet has ${fmtInt(rows)} rows. The limit is ${fmtInt(limits.maxRowsPerSheet)} rows per sheet.`,
      );
    }
  }
  return wb;
}

/** Grade Report ingest: the first sheet as row objects (formatted text, `null` for blank cells). */
export function readFirstSheetJson(data: ArrayBuffer | Uint8Array, limits: WorkbookLimits = WORKBOOK_LIMITS): unknown[] {
  const wb = readWorkbookGuarded(data, limits);
  const sheet = wb.Sheets[wb.SheetNames[0]];
  if (!sheet) throw new Error('The workbook has no sheets.');
  return utils.sheet_to_json<unknown>(sheet, { defval: null, raw: false });
}
