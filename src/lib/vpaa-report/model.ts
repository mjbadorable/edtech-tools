import {
  computeProgramSummary,
  computeReport,
  filterRowsByProgram,
  formatSemester,
  listFacultyByProgram,
  listOutstanding,
  type ApprovalCounts,
  type FacultyStatus,
  type OutstandingRow,
  type ProgramSummary,
  type RawRow,
} from '../grade-engine';
import type { Grouping } from '../grade-engine/program-colleges';

export interface PeriodStat {
  submitted: number;
  total: number;
  /** Whole-number completion, or null when no class has this period. */
  pct: number | null;
}

export interface CollegeRow {
  college: string;
  total: number;
  fully: number;
  partial: number;
  notYet: number;
  prelimPct: number | null;
  midTermPct: number | null;
  finalPct: number | null;
  approvals: ApprovalCounts;
}

/** One instructor within one program: a single header, all pending classes nested under it. */
export interface FacultyGroup {
  teacher: string;
  /** Status within this program (matches the program's KPI counts). */
  status: FacultyStatus;
  /** Only classes that still owe grades; completed classes are never listed. */
  classes: OutstandingRow[];
}

/** One academic program of a college: its KPI counts, period progress and faculty in three status tiers. */
export interface ProgramSection {
  summary: ProgramSummary;
  /** Submitted / total classes per exam period for this program, like the institutional `progress`. */
  progress: { prelim: PeriodStat; midTerm: PeriodStat; final: PeriodStat };
  /** NOT YET ENCODED, with their pending class rows. */
  notYet: FacultyGroup[];
  /** PARTIALLY ENCODED, with their pending class rows. */
  partial: FacultyGroup[];
  /** FULLY ENCODED: sorted instructor names only. */
  fully: string[];
}

export interface VpaaModel {
  college?: string;
  /** Set when the report is limited to one academic program. */
  program?: string;
  /** Optional faculty status filter (e.g. 'NOT YET ENCODED' to list only not-yet-encoded faculty). */
  statusFilter?: FacultyStatus;
  /** `section` when colleges were grouped by the college that owns each section's program. */
  grouping: Grouping;
  semester: string;
  generatedAt: string;
  kpis: { headcount: number; fully: number; partial: number; notYet: number };
  progress: { prelim: PeriodStat; midTerm: PeriodStat; final: PeriodStat };
  approvals: ApprovalCounts;
  colleges: CollegeRow[];
  /** Every college and every program that has faculty, grouped college -> program -> status tier. */
  groups: {
    college: string;
    programs: ProgramSection[];
  }[];
  excludedPlaceholderRows: number;
}

const squash = (s: string) => s.trim().replace(/\s+/g, ' ');
const sanitizeFilenamePart = (s: string) =>
  squash(s)
    .replace(/[\\/:*?"<>|]/g, '')
    .trim();

const COLLEGE_ACRONYMS: Record<string, string> = {
  'college of business': 'COB',
  'college of criminal justice': 'CCJ',
  'college of law': 'COL',
  'college of liberal arts sciences and education': 'CLASE',
  'college of liberal arts, sciences and education': 'CLASE',
  'college of nursing, nutrition and dietetics': 'CNND',
  'college of nursing nutrition and dietetics': 'CNND',
  'college of pharmacy and medical technology': 'CPMT',
  'college of technology': 'COT',
  'senior high school main campus': 'SHS',
};

function collegeCode(college: string): string {
  const clean = sanitizeFilenamePart(college);
  return COLLEGE_ACRONYMS[clean.toLowerCase()] ?? clean;
}

function formatFileSemester(semester: string): string {
  const clean = sanitizeFilenamePart(semester).replace(/,/g, '');
  if (!clean) return '';
  return clean.replace(/\bA\.?Y\.?\s*(?:20)?(\d{2})\s*-\s*(?:20)?(\d{2})\b/i, 'AY-$1-$2');
}

const pctOf = (submitted: number, total: number) => (total === 0 ? null : Math.round((submitted / total) * 100));
const stat = (p: { submitted: number; total: number }): PeriodStat => ({ ...p, pct: pctOf(p.submitted, p.total) });

/** "November 11, 2026, 3:05 PM" (local time). */
export function formatTimestamp(d: Date): string {
  const date = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${date}, ${time}`;
}

const STATUS_FILE_TAG: Record<FacultyStatus, string> = {
  'NOT YET ENCODED': ' - Not Yet Encoded',
  'PARTIALLY ENCODED': ' - Partially Encoded',
  'FULLY ENCODED': ' - Fully Encoded',
};

export function reportFileName(
  semester: string,
  college?: string,
  program?: string,
  grouping: Grouping = 'faculty',
  statusFilter?: FacultyStatus,
): string {
  const code = college ? collegeCode(college) : '';
  const prog = program ? sanitizeFilenamePart(program) : '';
  const prefix = code ? (prog ? `${code} (${prog}) - ` : `${code} - `) : prog ? `${prog} - ` : '';
  const sem = formatFileSemester(semester);
  const mode = grouping === 'section' ? ' (By Section)' : '';
  const filterTag = statusFilter ? STATUS_FILE_TAG[statusFilter] : '';
  const base = `${prefix}Grade Encoding Status Report${filterTag}${sem ? ` ${sem}` : ''}${mode}`;
  return `${base}.pdf`;
}

/** Pure data for the VPAA report; the renderer only draws it. Optionally scoped to one college, program, and status. */
export function buildVpaaModel(
  rows: RawRow[],
  now: Date,
  college?: string,
  program?: string,
  grouping: Grouping = 'faculty',
  statusFilter?: FacultyStatus,
): VpaaModel {
  const wantedCollege = college ? squash(college) : undefined;
  const wantedProgram = program ? squash(program) : undefined;
  const inCollege = wantedCollege ? rows.filter((r) => squash(r['College Name']) === wantedCollege) : rows;
  const scopedRows = wantedProgram ? filterRowsByProgram(inCollege, wantedProgram) : inCollege;
  const report = computeReport(scopedRows);
  const u = report.university;

  const colleges: CollegeRow[] = report.colleges.map((c) => ({
    college: c.college,
    total: c.total,
    fully: c.counts['FULLY ENCODED'],
    partial: c.counts['PARTIALLY ENCODED'],
    notYet: c.counts['NOT YET ENCODED'],
    prelimPct: pctOf(c.periods.PRELIM.submitted, c.periods.PRELIM.total),
    midTermPct: pctOf(c.periods['MID TERM'].submitted, c.periods['MID TERM'].total),
    finalPct: pctOf(c.periods.FINAL.submitted, c.periods.FINAL.total),
    approvals: c.approvals,
  }));

  // Pending class rows per "college|program", so a program's tiers can show only what is still owed.
  const pending = new Map<string, OutstandingRow[]>();
  for (const g of listOutstanding(scopedRows)) {
    for (const p of g.programs) pending.set(g.college + '|' + p.program, p.rows);
  }

  const groups = report.colleges.map((c) => {
    const facultyByProgram = listFacultyByProgram(scopedRows, c.college);
    return {
      college: c.college,
      programs: computeProgramSummary(scopedRows, c.college).map((summary): ProgramSection => {
        const faculty = facultyByProgram.get(summary.program) ?? []; // status within this program
        const rowsByTeacher = new Map<string, OutstandingRow[]>();
        for (const r of pending.get(c.college + '|' + summary.program) ?? []) {
          rowsByTeacher.set(r.teacher, [...(rowsByTeacher.get(r.teacher) ?? []), r]);
        }
        const tier = (status: FacultyStatus): FacultyGroup[] =>
          faculty
            .filter((f) => f.status === status)
            .map((f) => ({ teacher: f.teacher, status, classes: rowsByTeacher.get(f.teacher) ?? [] }));
        return {
          summary,
          progress: {
            prelim: stat(summary.periods.PRELIM),
            midTerm: stat(summary.periods['MID TERM']),
            final: stat(summary.periods.FINAL),
          },
          notYet: !statusFilter || statusFilter === 'NOT YET ENCODED' ? tier('NOT YET ENCODED') : [],
          partial: !statusFilter || statusFilter === 'PARTIALLY ENCODED' ? tier('PARTIALLY ENCODED') : [],
          fully:
            !statusFilter || statusFilter === 'FULLY ENCODED'
              ? faculty.filter((f) => f.status === 'FULLY ENCODED').map((f) => f.teacher)
              : [],
        };
      })
      .filter((p) => !statusFilter || p.notYet.length + p.partial.length + p.fully.length > 0),
    };
  }).filter((g) => !statusFilter || g.programs.length > 0);

  return {
    college: wantedCollege ? (colleges[0]?.college ?? wantedCollege) : undefined,
    program: wantedProgram,
    statusFilter,
    grouping,
    semester: formatSemester(scopedRows) || formatSemester(rows),
    generatedAt: formatTimestamp(now),
    kpis: {
      headcount: u.total,
      fully: u.counts['FULLY ENCODED'],
      partial: u.counts['PARTIALLY ENCODED'],
      notYet: u.counts['NOT YET ENCODED'],
    },
    progress: { prelim: stat(u.periods.PRELIM), midTerm: stat(u.periods['MID TERM']), final: stat(u.periods.FINAL) },
    approvals: u.approvals,
    colleges,
    groups,
    excludedPlaceholderRows: report.warnings.reduce((n, w) => n + w.rowCount, 0),
  };
}
