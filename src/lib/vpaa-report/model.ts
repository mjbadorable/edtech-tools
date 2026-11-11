import {
  computeProgramSummary,
  computeReport,
  formatSemester,
  listFaculty,
  listOutstanding,
  type FacultyStatus,
  type OutstandingRow,
  type ProgramSummary,
  type RawRow,
} from '../grade-engine';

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
}

/** One instructor within one program: a single header, all outstanding classes nested under it. */
export interface FacultyGroup {
  teacher: string;
  /** Status within the college (matches the college summary table). */
  status: FacultyStatus;
  classes: OutstandingRow[];
}

export interface VpaaModel {
  semester: string;
  generatedAt: string;
  kpis: { headcount: number; fully: number; partial: number; notYet: number };
  progress: { prelim: PeriodStat; midTerm: PeriodStat; final: PeriodStat };
  colleges: CollegeRow[];
  /** Only classes that still owe grades, grouped college -> program -> faculty. */
  groups: {
    college: string;
    programs: { summary: ProgramSummary; faculty: FacultyGroup[] }[];
  }[];
  excludedPlaceholderRows: number;
}

const pctOf = (submitted: number, total: number) => (total === 0 ? null : Math.round((submitted / total) * 100));
const stat = (p: { submitted: number; total: number }): PeriodStat => ({ ...p, pct: pctOf(p.submitted, p.total) });

/** "November 11, 2026, 3:05 PM" (local time). */
export function formatTimestamp(d: Date): string {
  const date = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${date}, ${time}`;
}

export function reportFileName(semester: string): string {
  const slug = semester
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug ? `grade-encoding-status-report-${slug}.pdf` : 'grade-encoding-status-report.pdf';
}

/** Pure data for the VPAA report; the renderer only draws it. */
export function buildVpaaModel(rows: RawRow[], now: Date): VpaaModel {
  const report = computeReport(rows);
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
  }));

  const groups = listOutstanding(rows).map((g) => {
    const summaries = computeProgramSummary(rows, g.college);
    const statusOf = new Map(listFaculty(rows, g.college).map((f) => [f.teacher, f.status]));
    return {
      college: g.college,
      programs: g.programs.map((p) => {
        const byTeacher = new Map<string, OutstandingRow[]>();
        for (const r of p.rows) byTeacher.set(r.teacher, [...(byTeacher.get(r.teacher) ?? []), r]);
        const faculty: FacultyGroup[] = [...byTeacher].map(([teacher, classes]) => ({
          teacher,
          status: statusOf.get(teacher) ?? 'NOT YET ENCODED',
          classes,
        }));
        return { summary: summaries.find((s) => s.program === p.program)!, faculty };
      }),
    };
  });

  return {
    semester: formatSemester(rows),
    generatedAt: formatTimestamp(now),
    kpis: {
      headcount: u.total,
      fully: u.counts['FULLY ENCODED'],
      partial: u.counts['PARTIALLY ENCODED'],
      notYet: u.counts['NOT YET ENCODED'],
    },
    progress: { prelim: stat(u.periods.PRELIM), midTerm: stat(u.periods['MID TERM']), final: stat(u.periods.FINAL) },
    colleges,
    groups,
    excludedPlaceholderRows: report.warnings.reduce((n, w) => n + w.rowCount, 0),
  };
}
