/**
 * Pure, in-memory importer for QA workbooks (WFDMS-style): timeline, tracker, pilot feedback and
 * test-case tabs. Nothing here touches the network. Tabs that hold accounts, passwords or portal
 * links are never read into the result (see `isSensitiveSheetName` / `hasSensitiveHeader`).
 */
import { utils, type WorkBook } from 'xlsx';
import { WORKBOOK_LIMITS, WorkbookLimitError, readWorkbookGuarded, type WorkbookLimits } from '../xlsx-guard';
import { MAX_IMPORT_ITEMS, bugKey, milestoneKey, testCaseKey } from '../../../convex/qaImportKeys';
import {
  qaBugInputSchema,
  qaMilestoneInputSchema,
  qaTestCaseInputSchema,
  type MilestoneStatus,
  type QaBugInput,
  type QaMilestoneInput,
  type QaTestCaseInput,
} from './types';

export interface SkippedSheet {
  name: string;
  /** `sensitive`: holds accounts, passwords or portal links and was not parsed. */
  reason: 'sensitive' | 'unrecognised';
}

export interface QaImportResult {
  milestones: QaMilestoneInput[];
  testCases: QaTestCaseInput[];
  bugs: QaBugInput[];
  skippedSheets: SkippedSheet[];
  warnings: string[];
}

type Row = unknown[];

const SENSITIVE_SHEET_NAMES = new Set(['phase 1 accounts', 'portal_links', 'sheet12']);
const SENSITIVE_SHEET_WORDS = /password|account|credential/i;
const SENSITIVE_HEADER = /\b(passwords?|accounts?|credentials?)\b/i;
/** A header is a short label; longer cells are body text (a test step may mention "password"). */
const MAX_HEADER_CELL = 40;
const HEADER_SCAN_ROWS = 15;

const WARNING_LIMIT = 12;

// ---- cell helpers -----------------------------------------------------------------------------

const oneLine = (v: unknown): string =>
  v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim();

const multiLine = (v: unknown): string =>
  v === null || v === undefined
    ? ''
    : String(v)
        .replace(/\r\n?/g, '\n')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .join('\n');

const clip = (s: string, max: number) => (s.length > max ? s.slice(0, max).trimEnd() : s);
const norm = (v: unknown) => oneLine(v).toLowerCase();

/** Excel serial (or text) date to YYYY-MM-DD in UTC; '' when it is not a recognisable date. */
function toIsoDate(v: unknown): string {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? '' : v.toISOString().slice(0, 10);
  if (typeof v === 'number' && Number.isFinite(v) && v > 59 && v < 2958466) {
    return new Date(Math.round((v - 25569) * 86_400_000)).toISOString().slice(0, 10);
  }
  const s = oneLine(v);
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (us) return `${us[3]}-${us[1].padStart(2, '0')}-${us[2].padStart(2, '0')}`;
  return '';
}

/** Index of the first header equal to, or starting with, one of `names`; -1 when absent. */
const col = (headers: string[], ...names: string[]) =>
  headers.findIndex((h) => names.some((n) => h === n || h.startsWith(n)));
const colExact = (headers: string[], ...names: string[]) => headers.findIndex((h) => names.includes(h));

function findHeaderRow(rows: Row[], matches: (headers: string[]) => boolean): number {
  const limit = Math.min(rows.length, HEADER_SCAN_ROWS);
  for (let i = 0; i < limit; i++) {
    if (matches(rows[i].map(norm))) return i;
  }
  return -1;
}

// ---- privacy guard ----------------------------------------------------------------------------

function isSensitiveSheetName(name: string): boolean {
  const n = name.trim().toLowerCase();
  return SENSITIVE_SHEET_NAMES.has(n) || SENSITIVE_SHEET_WORDS.test(n);
}

/** True when a header-like cell (short text) names accounts, passwords or credentials. */
function hasSensitiveHeader(row: Row | undefined): boolean {
  return (row ?? []).some((c) => typeof c === 'string' && c.length <= MAX_HEADER_CELL && SENSITIVE_HEADER.test(c));
}

function looksSensitive(rows: Row[]): boolean {
  return rows.slice(0, HEADER_SCAN_ROWS).some(hasSensitiveHeader);
}

// ---- timeline -> milestones -------------------------------------------------------------------

const STATUS_RANK: Record<MilestoneStatus, number> = { 'Not Started': 0, Blocked: 1, 'In Progress': 2, Done: 3 };

function completionStatus(v: unknown): MilestoneStatus {
  if (typeof v === 'number') return v >= 1 ? 'Done' : v > 0 ? 'In Progress' : 'Not Started';
  const s = norm(v);
  if (!s) return 'Not Started';
  if (/^(done|complete|completed|finished)$/.test(s)) return 'Done';
  const pct = /^(\d+(?:\.\d+)?)\s*%$/.exec(s);
  if (pct) return Number(pct[1]) >= 100 ? 'Done' : Number(pct[1]) > 0 ? 'In Progress' : 'Not Started';
  if (/block|on hold/.test(s)) return 'Blocked';
  if (/progress|ongoing|started|wip|doing/.test(s)) return 'In Progress';
  return 'Not Started';
}

function parseTimeline(rows: Row[], headerIdx: number): QaMilestoneInput[] | null {
  const h = rows[headerIdx].map(norm);
  const cTitle = col(h, 'task title');
  if (cTitle < 0) return null;
  const cOwner = col(h, 'responsible');
  const cStart = col(h, 'start date');
  const cDue = col(h, 'due date');
  const cDone = col(h, 'completion');
  const out: QaMilestoneInput[] = [];
  let currentPhase = 'Phase 1';
  for (const row of rows.slice(headerIdx + 1)) {
    const title = clip(oneLine(row[cTitle]), 120);
    const owner = cOwner >= 0 ? clip(oneLine(row[cOwner]), 80) : '';
    const due = cDue >= 0 ? toIsoDate(row[cDue]) : '';
    const start = cStart >= 0 ? toIsoDate(row[cStart]) : '';
    // Section headers ("PHASE ONE", "PHASE TWO", "Week 1 Meeting") have no responsible party and no dates.
    if (!title || (!owner && !due && !start)) {
      if (/\bphase\s*(1|one)\b/i.test(title)) currentPhase = 'Phase 1';
      else if (/\bphase\s*(2|two)\b/i.test(title)) currentPhase = 'Phase 2';
      else if (/\bphase\s*(3|three)\b/i.test(title)) currentPhase = 'Phase 3';
      continue;
    }
    out.push({
      title,
      phase: currentPhase,
      owner,
      targetDate: due || start,
      status: cDone >= 0 ? completionStatus(row[cDone]) : 'Not Started',
      notes: start && due && start !== due ? `Starts ${start}` : '',
    });
  }
  return out;
}

// ---- WFDMS Tracker -> bugs --------------------------------------------------------------------

function trackerStatus(report: string, edtech: string, developer: string): QaBugInput['status'] {
  if (report === 'done' || (report === '' && developer === 'done')) return 'Closed';
  if ([report, edtech, developer].some((s) => /in progress|under development|wip/.test(s))) return 'In Progress';
  return 'Open';
}

function parseTracker(rows: Row[], headerIdx: number): QaBugInput[] | null {
  const h = rows[headerIdx].map(norm);
  const cTitle = col(h, 'raised concern');
  if (cTitle < 0) return null;
  const cTicket = col(h, 'ticket');
  const cReport = colExact(h, 'report status');
  const cEdtech = colExact(h, 'edtech status');
  const cDev = colExact(h, 'developer status');
  const cRemarks = colExact(h, 'remarks');
  const cDevRemarks = colExact(h, 'developer remarks');
  const out: QaBugInput[] = [];
  for (const row of rows.slice(headerIdx + 1)) {
    const title = clip(oneLine(row[cTitle]), 140);
    if (title.length < 3) continue; // section label such as "Admin" or "Passwords"
    out.push({
      title,
      severity: 'Medium',
      status: trackerStatus(
        cReport >= 0 ? norm(row[cReport]) : '',
        cEdtech >= 0 ? norm(row[cEdtech]) : '',
        cDev >= 0 ? norm(row[cDev]) : '',
      ),
      testCaseCode: cTicket >= 0 ? clip(oneLine(row[cTicket]), 24) : '',
      stepsToReproduce: '',
      actualResult: cRemarks >= 0 ? clip(oneLine(row[cRemarks]), 400) : '',
      expectedResult: cDevRemarks >= 0 ? clip(oneLine(row[cDevRemarks]), 400) : '',
    });
  }
  return out;
}

// ---- Pilot Testing Feedback -> bugs -----------------------------------------------------------

function pilotSeverity(sheetName: string, classification: string): QaBugInput['severity'] {
  const name = sheetName.toLowerCase();
  if (name.includes('major')) return 'High';
  if (name.includes('minor')) return 'Low';
  if (/critical|blocker/.test(classification)) return 'Critical';
  if (classification.includes('major')) return 'High';
  if (classification.includes('minor')) return 'Low';
  return 'Medium';
}

function parsePilot(rows: Row[], headerIdx: number, sheetName: string): QaBugInput[] | null {
  const h = rows[headerIdx].map(norm);
  const cTitle = col(h, 'feedback');
  if (cTitle < 0) return null;
  const cDesc = col(h, 'description');
  const cClass = col(h, 'classification');
  const cStatus = colExact(h, 'status');
  const cRemarks = colExact(h, 'remarks');
  const out: QaBugInput[] = [];
  for (const row of rows.slice(headerIdx + 1)) {
    const title = clip(oneLine(row[cTitle]), 140);
    if (title.length < 3) continue;
    out.push({
      title,
      severity: pilotSeverity(sheetName, cClass >= 0 ? norm(row[cClass]) : ''),
      status: cStatus >= 0 && norm(row[cStatus]) === 'done' ? 'Closed' : 'Open',
      testCaseCode: '',
      stepsToReproduce: cDesc >= 0 ? clip(multiLine(row[cDesc]), 800) : '',
      actualResult: cRemarks >= 0 ? clip(oneLine(row[cRemarks]), 400) : '',
      expectedResult: '',
    });
  }
  return out;
}

// ---- Test cases (Requirement Reference / Test Function / Expected Result) ---------------------

const isTestCaseHeader = (h: string[]) =>
  h.includes('requirement reference') && h.includes('test function') && h.some((x) => x.startsWith('expected result'));

interface TestCaseParse {
  cases: QaTestCaseInput[];
  /** Step rows that had no expected result and nothing earlier to attach to. */
  orphanRows: number;
}

function parseTestCases(rows: Row[], headerIdx: number): TestCaseParse {
  const h = rows[headerIdx].map(norm);
  const cRef = col(h, 'requirement reference');
  const cFn = col(h, 'test function');
  const cDesc = col(h, 'test description');
  const cSteps = col(h, 'test steps');
  const cExpected = col(h, 'expected result');
  const statusCols = ['status', 'test status', 'student', 'teacher'].map((n) => colExact(h, n)).filter((i) => i >= 0);

  const cases: QaTestCaseInput[] = [];
  const perRef = new Map<string, number>();
  let ref = '';
  let fn = '';
  let desc = '';
  let last: { ref: string; index: number } | null = null;
  let orphanRows = 0;

  for (const row of rows.slice(headerIdx + 1)) {
    const newRef = oneLine(row[cRef]);
    const newFn = oneLine(row[cFn]);
    const newDesc = cDesc >= 0 ? oneLine(row[cDesc]) : '';
    const steps = cSteps >= 0 ? oneLine(row[cSteps]) : '';
    const expected = oneLine(row[cExpected]);
    if (!newRef && !newFn && !newDesc && !steps && !expected) continue;

    // Merged or blank cells repeat the value from the row above.
    if (newRef && newRef !== ref) desc = '';
    if (newRef) ref = newRef;
    if (newFn) fn = newFn;
    if (newDesc) desc = newDesc;
    if (!ref) {
      orphanRows++;
      continue;
    }

    if (!expected) {
      // Extra steps of the same case: attach them to the previous one.
      if (steps && last && last.ref === ref) {
        const prev = cases[last.index];
        prev.scenario = clip(`${prev.scenario} - ${steps}`, 240);
      } else {
        orphanRows++;
      }
      continue;
    }

    const n = (perRef.get(ref) ?? 0) + 1;
    perRef.set(ref, n);
    const scenario = clip([desc, steps].filter(Boolean).join(' - ') || fn || ref, 240);
    const passed = statusCols.some((c) => /^pass(ed)?$/i.test(oneLine(row[c])));
    cases.push({
      code: `${clip(ref, 20)}-${String(n).padStart(2, '0')}`,
      module: clip(fn || 'General', 80),
      testType: 'FUNC',
      roleScope: '',
      scenario,
      expectedResult: clip(expected, 300),
      actualResult: '',
      bugTicket: '',
      testedBy: '',
      dateTested: '',
      status: passed ? 'Pass' : 'Pending',
      notes: '',
    });
    last = { ref, index: cases.length - 1 };
  }
  return { cases, orphanRows };
}

// ---- workbook ---------------------------------------------------------------------------------

function assertWorkbookBytes(bytes: Uint8Array) {
  const zip = bytes[0] === 0x50 && bytes[1] === 0x4b; // .xlsx is a zip
  const ole = bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0; // legacy .xls
  if (!zip && !ole) throw new Error('That file is not an Excel workbook. Choose an .xlsx or .xls file.');
}

type SheetKind = 'timeline' | 'tracker' | 'pilot' | 'unknown';

function sheetKind(name: string): SheetKind {
  const n = name.trim().toLowerCase();
  if (/^(wfdms ?timeline|transition timeline|timeline)/.test(n)) return 'timeline';
  if (n.startsWith('wfdms tracker')) return 'tracker';
  if (n.startsWith('pilot testing feedback')) return 'pilot';
  return 'unknown';
}

/**
 * Parse a QA workbook held in memory. Throws when the bytes are not a workbook, or when the file
 * is over a size, sheet-count or row cap (see `WORKBOOK_LIMITS`).
 */
export function parseQaWorkbook(data: ArrayBuffer | Uint8Array, limits: WorkbookLimits = WORKBOOK_LIMITS): QaImportResult {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  assertWorkbookBytes(bytes);
  let wb: WorkBook;
  try {
    wb = readWorkbookGuarded(bytes, limits);
  } catch (e) {
    if (e instanceof WorkbookLimitError) throw e;
    throw new Error('Could not read that file as an Excel workbook.');
  }

  const warnings: string[] = [];
  const skippedSheets: SkippedSheet[] = [];
  const milestones = new Map<string, QaMilestoneInput>();
  let mergedMilestones = 0;
  const rawCases: QaTestCaseInput[] = [];
  const rawBugs: QaBugInput[] = [];
  let orphanTestRows = 0;

  const skip = (name: string, reason: SkippedSheet['reason']) => skippedSheets.push({ name, reason });

  for (const name of wb.SheetNames) {
    // Sensitive tabs are rejected before their cells are even converted to rows.
    if (isSensitiveSheetName(name)) {
      skip(name, 'sensitive');
      continue;
    }
    const ws = wb.Sheets[name];
    if (!ws) continue;
    const rows = utils.sheet_to_json<Row>(ws, { header: 1, defval: null, raw: true, blankrows: true });

    const kind = sheetKind(name);
    let headerIdx = -1;
    if (kind === 'timeline') headerIdx = findHeaderRow(rows, (h) => col(h, 'task title') >= 0);
    else if (kind === 'tracker') headerIdx = findHeaderRow(rows, (h) => col(h, 'raised concern') >= 0);
    else if (kind === 'pilot') headerIdx = findHeaderRow(rows, (h) => col(h, 'feedback') >= 0);
    const testHeaderIdx = kind === 'unknown' ? findHeaderRow(rows, isTestCaseHeader) : -1;

    const foundIdx = headerIdx >= 0 ? headerIdx : testHeaderIdx;
    if (foundIdx < 0) {
      skip(name, looksSensitive(rows) ? 'sensitive' : 'unrecognised');
      if (kind !== 'unknown') warnings.push(`The "${name}" tab looks like a ${kind} tab but its header row was not found.`);
      continue;
    }
    if (hasSensitiveHeader(rows[foundIdx])) {
      skip(name, 'sensitive');
      continue;
    }

    if (kind === 'timeline') {
      for (const m of parseTimeline(rows, headerIdx) ?? []) {
        const key = milestoneKey(m.title);
        const seen = milestones.get(key);
        if (!seen) {
          milestones.set(key, m);
          continue;
        }
        mergedMilestones++;
        if (STATUS_RANK[m.status] > STATUS_RANK[seen.status]) seen.status = m.status;
        seen.owner ||= m.owner;
        seen.targetDate ||= m.targetDate;
        seen.notes ||= m.notes;
      }
    } else if (kind === 'tracker') {
      rawBugs.push(...(parseTracker(rows, headerIdx) ?? []));
    } else if (kind === 'pilot') {
      rawBugs.push(...(parsePilot(rows, headerIdx, name) ?? []));
    } else {
      const parsed = parseTestCases(rows, testHeaderIdx);
      rawCases.push(...parsed.cases);
      orphanTestRows += parsed.orphanRows;
    }
  }

  if (mergedMilestones > 0) {
    warnings.push(`Merged ${mergedMilestones} duplicate milestone${mergedMilestones === 1 ? '' : 's'} found on more than one timeline tab.`);
  }
  if (orphanTestRows > 0) {
    warnings.push(`${orphanTestRows} test row${orphanTestRows === 1 ? '' : 's'} had no expected result or requirement reference and were skipped.`);
  }

  const invalid: string[] = [];
  const validate = <T>(items: T[], schema: { safeParse(v: unknown): { success: true; data: T } | { success: false } }, label: string): T[] => {
    const ok: T[] = [];
    for (const item of items) {
      const r = schema.safeParse(item);
      if (r.success) ok.push(r.data);
      else invalid.push(label);
    }
    return ok;
  };

  let validMilestones = validate([...milestones.values()], qaMilestoneInputSchema, 'milestone');
  let validCases = validate(rawCases, qaTestCaseInputSchema, 'test case');
  let validBugs = validate(rawBugs, qaBugInputSchema, 'bug');

  // The same code or ticket+title twice in one workbook is one item.
  const caseKeys = new Set<string>();
  validCases = validCases.filter((t) => !caseKeys.has(testCaseKey(t.code)) && caseKeys.add(testCaseKey(t.code)));
  const bugKeys = new Set<string>();
  validBugs = validBugs.filter((b) => {
    const k = bugKey(b.testCaseCode, b.title);
    return !bugKeys.has(k) && bugKeys.add(k);
  });

  for (const label of ['milestone', 'test case', 'bug']) {
    const n = invalid.filter((l) => l === label).length;
    if (n > 0) warnings.push(`${n} ${label}${n === 1 ? '' : 's'} failed validation and were skipped.`);
  }

  const cap = <T>(items: T[], label: string): T[] => {
    if (items.length <= MAX_IMPORT_ITEMS) return items;
    warnings.push(`Only the first ${MAX_IMPORT_ITEMS} ${label}s were kept (${items.length} found).`);
    return items.slice(0, MAX_IMPORT_ITEMS);
  };
  validMilestones = cap(validMilestones, 'milestone');
  validCases = cap(validCases, 'test case');
  validBugs = cap(validBugs, 'bug');

  if (validMilestones.length + validCases.length + validBugs.length === 0) {
    warnings.push('No milestones, test cases or bugs were found. Expected tabs: Timeline, WFDMS Tracker, Pilot Testing Feedback, or a test-case tab with Requirement Reference, Test Function and Expected Result columns.');
  }

  return {
    milestones: validMilestones,
    testCases: validCases,
    bugs: validBugs,
    skippedSheets,
    warnings: warnings.slice(0, WARNING_LIMIT),
  };
}
