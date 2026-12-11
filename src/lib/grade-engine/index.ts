import { z } from "zod";

const cell = z.union([z.string(), z.number(), z.date()]).nullish();

/** One raw MasterSoft row: one class x one exam period. */
export const rawRowSchema = z.object({
  Session: z.string(),
  "College Name": z.string(),
  "Section Name": z.string(),
  "Subject Name": z.string(),
  "Teacher Name": z.string(),
  EXAM: z.string(),
  Status: z.string(),
  "Date of Submission": cell,
  "Status by Program Head": cell,
  "Date (Program Head)": cell,
  "Status by Dean": cell,
  "Date (Dean)": cell,
});
export type RawRow = z.infer<typeof rawRowSchema>;

export const FACULTY_STATUSES = ["FULLY ENCODED", "PARTIALLY ENCODED", "NOT YET ENCODED"] as const;
export type FacultyStatus = (typeof FACULTY_STATUSES)[number];

export type Period = "PRELIM" | "MID TERM" | "FINAL";

export type ApprovalStage =
  | "COMPLETED"
  | "SUBMITTED_TO_DEAN"
  | "SUBMITTED_TO_PROGRAM_HEAD"
  | "PENDING";

export interface ApprovalCounts {
  completed: number;
  submittedToDean: number;
  submittedToProgramHead: number;
  pending: number;
  total: number;
}

export interface ClassRecord {
  key: string;
  college: string;
  /** Academic program derived from the section name, e.g. "BS CpE 4-A" -> "BS CpE". */
  program: string;
  subject: string;
  section: string;
  teacher: string; // normalized
  /** Only a Final period exists (graduate / thesis / capstone). */
  finalOnly: boolean;
  submittedCount: number;
  complete: boolean;
  /** Period -> submitted? Only periods that exist for this class. */
  periods: Partial<Record<Period, boolean>>;
  /** Period -> approval pipeline stage (Faculty -> Program Head -> Dean). */
  approvals: Partial<Record<Period, ApprovalStage>>;
}

export interface FlaggedRow {
  college: string;
  section: string;
  subject: string;
  /** Placeholder-instructor rows are per exam; alignment flags are per class and leave this out. */
  exam?: string;
  /** Alignment flags: the college that owns the section's program. */
  owner?: string;
  /** Alignment flags: the instructor of the flagged class. */
  teacher?: string;
}

export interface Warning {
  code: "PLACEHOLDER_TEACHER" | "COLLEGE_PROGRAM_MISMATCH" | "UNMAPPED_PROGRAM";
  message: string;
  rowCount: number;
  rows: FlaggedRow[];
}

export type PeriodProgress = Record<Period, { submitted: number; total: number }>;

export type StatusCounts = Record<FacultyStatus, number>;
export interface Summary {
  total: number;
  counts: StatusCounts;
  /** Classes with a submitted period vs. classes expected to have it. */
  periods: PeriodProgress;
  /** Exam-row approval pipeline counts (Completed / To Dean / To Program Head / Pending). */
  approvals: ApprovalCounts;
}
export interface CollegeSummary extends Summary {
  college: string;
}
export interface Report {
  warnings: Warning[];
  colleges: CollegeSummary[];
  university: Summary;
}

const squash = (s: string) => s.trim().replace(/\s+/g, " ");

export const normalizeTeacherName = (name: string) => squash(name).toUpperCase();

export const isPlaceholderTeacher = (name: string) =>
  normalizeTeacherName(name) === "TO BE ANNOUNCED";

const normalizePeriod = (exam: string): Period | null => {
  const e = squash(exam).toUpperCase().replace(/[\s-]/g, "");
  if (e === "PRELIM" || e === "PRELIMS") return "PRELIM";
  if (e === "MIDTERM") return "MID TERM";
  if (e === "FINAL" || e === "FINALS") return "FINAL";
  return null;
};

const isSubmitted = (status: string) => squash(status).toUpperCase() === "SUBMITTED";
const isApproved = (val: unknown) => typeof val === "string" && squash(val).toUpperCase() === "APPROVED";

const STAGE_RANK: Record<ApprovalStage, number> = {
  PENDING: 0,
  SUBMITTED_TO_PROGRAM_HEAD: 1,
  SUBMITTED_TO_DEAN: 2,
  COMPLETED: 3,
};

/** Classify one exam row along the Faculty -> Program Head (Academic Supervisor) -> Dean pipeline. */
export function classifyApprovalStage(
  row: Pick<RawRow, "Status" | "Status by Program Head" | "Status by Dean">,
): ApprovalStage {
  if (!isSubmitted(row.Status)) return "PENDING";
  const phApproved = isApproved(row["Status by Program Head"]);
  const deanApproved = isApproved(row["Status by Dean"]);
  if (phApproved && deanApproved) return "COMPLETED";
  if (phApproved) return "SUBMITTED_TO_DEAN";
  return "SUBMITTED_TO_PROGRAM_HEAD";
}

/**
 * Academic program from a MasterSoft section name: everything before the year/section suffix.
 * "BS CpE 4-A" -> "BS CpE", "BSBA FM 1-A" -> "BSBA FM", "MBA-1" -> "MBA".
 * (Degree titles such as "Bachelor of Science in Computer Engineering" are not in the export.)
 */
export function extractProgram(section: string): string {
  const s = squash(section);
  const m = s.match(/^(.*?)[\s-]*\d/);
  const program = (m ? m[1] : s).trim();
  return program === "" ? "Unspecified" : program;
}

/**
 * Exports spell one program several ways ("PHAR" / "Phar"). Case variants collapse to the most
 * common spelling (ties go to the lexicographically smaller one); different names stay separate.
 */
function canonicalPrograms(names: string[]): (name: string) => string {
  const tally = new Map<string, Map<string, number>>();
  for (const n of names) {
    const variants = tally.get(n.toLowerCase()) ?? new Map<string, number>();
    variants.set(n, (variants.get(n) ?? 0) + 1);
    tally.set(n.toLowerCase(), variants);
  }
  const best = new Map<string, string>();
  for (const [key, variants] of tally) {
    best.set(key, [...variants].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0]);
  }
  return (name) => best.get(name.toLowerCase()) ?? name;
}

/** Group rows into classes and apply the dual course-type completion rule. */
export function buildClasses(rows: RawRow[]): ClassRecord[] {
  const groups = new Map<
    string,
    {
      college: string;
      subject: string;
      section: string;
      teacher: string;
      periods: Map<Period, boolean>;
      approvals: Map<Period, ApprovalStage>;
    }
  >();
  for (const r of rows) {
    const period = normalizePeriod(r.EXAM);
    if (!period) continue;
    const teacher = normalizeTeacherName(r["Teacher Name"]);
    const key = [r.Session, r["College Name"], r["Section Name"], r["Subject Name"], teacher]
      .map(squash)
      .join("|");
    let g = groups.get(key);
    if (!g) {
      g = {
        college: squash(r["College Name"]),
        subject: squash(r["Subject Name"]),
        section: squash(r["Section Name"]),
        teacher,
        periods: new Map(),
        approvals: new Map(),
      };
      groups.set(key, g);
    }
    g.periods.set(period, (g.periods.get(period) ?? false) || isSubmitted(r.Status));
    const nextStage = classifyApprovalStage(r);
    const prevStage = g.approvals.get(period);
    if (!prevStage || STAGE_RANK[nextStage] > STAGE_RANK[prevStage]) {
      g.approvals.set(period, nextStage);
    }
  }
  const programName = canonicalPrograms([...groups.values()].map((g) => extractProgram(g.section)));
  return [...groups].map(([key, g]) => {
    const finalOnly = !g.periods.has("PRELIM") && !g.periods.has("MID TERM");
    const submittedCount = [...g.periods.values()].filter(Boolean).length;
    const complete = finalOnly
      ? g.periods.get("FINAL") === true
      : (["PRELIM", "MID TERM", "FINAL"] as const).every((p) => g.periods.get(p) === true);
    return {
      key,
      college: g.college,
      program: programName(extractProgram(g.section)),
      subject: g.subject,
      section: g.section,
      teacher: g.teacher,
      finalOnly,
      submittedCount,
      complete,
      periods: Object.fromEntries(g.periods),
      approvals: Object.fromEntries(g.approvals),
    };
  });
}

/** Classify one faculty member from all the classes in scope. */
export function classifyFaculty(classes: ClassRecord[]): FacultyStatus {
  if (classes.length > 0 && classes.every((c) => c.complete)) return "FULLY ENCODED";
  if (classes.some((c) => c.submittedCount > 0)) return "PARTIALLY ENCODED";
  return "NOT YET ENCODED";
}

function summarize(classes: ClassRecord[]): Summary {
  const byTeacher = new Map<string, ClassRecord[]>();
  for (const c of classes) byTeacher.set(c.teacher, [...(byTeacher.get(c.teacher) ?? []), c]);
  const counts: StatusCounts = { "FULLY ENCODED": 0, "PARTIALLY ENCODED": 0, "NOT YET ENCODED": 0 };
  for (const cs of byTeacher.values()) counts[classifyFaculty(cs)]++;
  const periods: PeriodProgress = {
    PRELIM: { submitted: 0, total: 0 },
    "MID TERM": { submitted: 0, total: 0 },
    FINAL: { submitted: 0, total: 0 },
  };
  const approvals: ApprovalCounts = {
    completed: 0,
    submittedToDean: 0,
    submittedToProgramHead: 0,
    pending: 0,
    total: 0,
  };
  for (const c of classes) {
    for (const [p, done] of Object.entries(c.periods) as [Period, boolean][]) {
      periods[p].total++;
      if (done) periods[p].submitted++;
    }
    for (const stage of Object.values(c.approvals) as ApprovalStage[]) {
      approvals.total++;
      if (stage === "COMPLETED") approvals.completed++;
      else if (stage === "SUBMITTED_TO_DEAN") approvals.submittedToDean++;
      else if (stage === "SUBMITTED_TO_PROGRAM_HEAD") approvals.submittedToProgramHead++;
      else approvals.pending++;
    }
  }
  return { total: byTeacher.size, counts, periods, approvals };
}

/** College-level (unique faculty per college) and university-level (deduplicated across colleges). */
export function computeReport(rows: RawRow[]): Report {
  const placeholders = rows.filter((r) => isPlaceholderTeacher(r["Teacher Name"]));
  const warnings: Warning[] = placeholders.length
    ? [
        {
          code: "PLACEHOLDER_TEACHER",
          message: 'Rows with placeholder instructor "TO BE ANNOUNCED" were excluded',
          rowCount: placeholders.length,
          rows: placeholders.map((r) => ({
            college: squash(r["College Name"]),
            section: squash(r["Section Name"]),
            subject: squash(r["Subject Name"]),
            exam: squash(r.EXAM),
          })),
        },
      ]
    : [];

  const classes = buildClasses(rows.filter((r) => !isPlaceholderTeacher(r["Teacher Name"])));
  const byCollege = new Map<string, ClassRecord[]>();
  for (const c of classes) byCollege.set(c.college, [...(byCollege.get(c.college) ?? []), c]);

  const colleges = [...byCollege]
    .map(([college, cs]) => ({ college, ...summarize(cs) }))
    .sort((a, b) => a.college.localeCompare(b.college));

  return { warnings, colleges, university: summarize(classes) };
}

export type PeriodState = "SUBMITTED" | "PENDING" | "N/A";
export type PeriodApprovalState = ApprovalStage | "N/A";

export interface ClassDetail {
  college: string;
  program: string;
  subject: string;
  section: string;
  prelim: PeriodState;
  midTerm: PeriodState;
  final: PeriodState;
  prelimStage: PeriodApprovalState;
  midTermStage: PeriodApprovalState;
  finalStage: PeriodApprovalState;
}

export interface FacultyDetail {
  teacher: string; // normalized
  status: FacultyStatus;
  classes: ClassDetail[];
}

/**
 * Per-faculty assignment detail for the drill-down view. With `college`, only that college's
 * classes are used and the status is the college-level one (matches the college table);
 * without it, all classes are used and the status is the university-level one.
 */
export function listFaculty(rows: RawRow[], college?: string, program?: string): FacultyDetail[] {
  return facultyDetails(scopedClasses(rows, college, program));
}

/**
 * Faculty detail for every program of one college, keyed by program (sorted). Each entry equals
 * `listFaculty(rows, college, program)` but the rows are only turned into classes once, which keeps
 * the report fast when a college has many programs.
 */
export function listFacultyByProgram(rows: RawRow[], college: string): Map<string, FacultyDetail[]> {
  const byProgram = new Map<string, ClassRecord[]>();
  for (const c of scopedClasses(rows, college)) {
    byProgram.set(c.program, [...(byProgram.get(c.program) ?? []), c]);
  }
  return new Map([...byProgram].sort(([a], [b]) => cmp(a, b)).map(([program, cs]) => [program, facultyDetails(cs)]));
}

function facultyDetails(classes: ClassRecord[]): FacultyDetail[] {
  const byTeacher = new Map<string, ClassRecord[]>();
  for (const c of classes) byTeacher.set(c.teacher, [...(byTeacher.get(c.teacher) ?? []), c]);
  return [...byTeacher]
    .map(([teacher, cs]) => ({
      teacher,
      status: classifyFaculty(cs),
      classes: cs.map(toClassDetail).sort(byCollegeSubjectSection),
    }))
    .sort((a, b) => cmp(a.teacher, b.teacher));
}

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const byCollegeSubjectSection = (a: ClassDetail, b: ClassDetail) =>
  a.college.localeCompare(b.college) || a.subject.localeCompare(b.subject) || a.section.localeCompare(b.section);

/** Classes for real instructors, optionally limited to one college and/or program. */
function scopedClasses(rows: RawRow[], college?: string, program?: string): ClassRecord[] {
  const wantedCollege = college === undefined ? undefined : squash(college);
  const wantedProgram = program === undefined ? undefined : squash(program);
  return buildClasses(rows.filter((r) => !isPlaceholderTeacher(r["Teacher Name"]))).filter(
    (c) =>
      (wantedCollege === undefined || c.college === wantedCollege) &&
      (wantedProgram === undefined || c.program === wantedProgram),
  );
}

function toClassDetail(c: ClassRecord): ClassDetail {
  const state = (p: Period): PeriodState =>
    c.periods[p] === true ? "SUBMITTED" : p !== "FINAL" && c.finalOnly ? "N/A" : "PENDING";
  const stage = (p: Period): PeriodApprovalState =>
    c.approvals[p] ?? (p !== "FINAL" && c.finalOnly ? "N/A" : "PENDING");
  return {
    college: c.college,
    program: c.program,
    subject: c.subject,
    section: c.section,
    prelim: state("PRELIM"),
    midTerm: state("MID TERM"),
    final: state("FINAL"),
    prelimStage: stage("PRELIM"),
    midTermStage: stage("MID TERM"),
    finalStage: stage("FINAL"),
  };
}

/** Approval pipeline summary for all real-instructor classes in an optional college / program scope. */
export function computeApprovalSummary(rows: RawRow[], college?: string, program?: string): ApprovalCounts {
  return summarize(scopedClasses(rows, college, program)).approvals;
}

/**
 * Rows that belong to one program (optionally within one college), so a report can be scoped to it.
 * A row belongs when its college and section match a real-instructor class in that program; rows of
 * sections with only placeholder instructors are dropped because no program lists them.
 */
export function filterRowsByProgram(rows: RawRow[], program: string, college?: string): RawRow[] {
  const keys = new Set(scopedClasses(rows, college, program).map((c) => c.college + "|" + c.section));
  return rows.filter((r) => keys.has(squash(r["College Name"]) + "|" + squash(r["Section Name"])));
}

/** Programs that have at least one class, sorted. */
export function listPrograms(rows: RawRow[], college?: string): string[] {
  return [...new Set(scopedClasses(rows, college).map((c) => c.program))].sort(cmp);
}

export interface ProgramSummary extends Summary {
  program: string;
  /** Whole-number completion for classes that have the period; null when none do. */
  prelimPct: number | null;
  midTermPct: number | null;
  finalPct: number | null;
}

const pctOf = (p: { submitted: number; total: number }) =>
  p.total === 0 ? null : Math.round((p.submitted / p.total) * 100);

/** Per-program faculty counts and period completion inside one college. */
export function computeProgramSummary(rows: RawRow[], collegeName: string): ProgramSummary[] {
  const byProgram = new Map<string, ClassRecord[]>();
  for (const c of scopedClasses(rows, collegeName)) {
    byProgram.set(c.program, [...(byProgram.get(c.program) ?? []), c]);
  }
  return [...byProgram]
    .map(([program, cs]) => {
      const sum = summarize(cs);
      return {
        program,
        ...sum,
        prelimPct: pctOf(sum.periods.PRELIM),
        midTermPct: pctOf(sum.periods["MID TERM"]),
        finalPct: pctOf(sum.periods.FINAL),
      };
    })
    .sort((a, b) => cmp(a.program, b.program));
}

/** "2nd Sem, 2025-2026" or "2nd Sem, AY 2025-2026" -> "2nd Sem, AY 2025-2026"; several sessions are joined with " / ". */
export function formatSemester(rows: RawRow[]): string {
  const sessions = [...new Set(rows.map((r) => squash(r.Session)).filter(Boolean))].sort(cmp);
  return sessions
    .map((s) => {
      const m = s.match(/^(.*?),?\s*(?:A\.?Y\.?\s*)?(\d{4}-\d{4})$/); // an existing "AY" / "A.Y." prefix is absorbed, not doubled
      return m && m[1] ? `${m[1]}, AY ${m[2]}` : s;
    })
    .join(" / ");
}

export interface OutstandingRow {
  teacher: string;
  program: string;
  subject: string;
  section: string;
  prelim: PeriodState;
  midTerm: PeriodState;
  final: PeriodState;
  /** Periods still owed, e.g. "Mid Term, Final". */
  outstanding: string;
}
export interface OutstandingGroup {
  college: string;
  programs: { program: string; rows: OutstandingRow[] }[];
}

/**
 * Every class that still owes grades (so only Partially / Not Yet Encoded faculty appear),
 * grouped college -> program. Complete classes and placeholder instructors are left out.
 */
export function listOutstanding(rows: RawRow[]): OutstandingGroup[] {
  const tree = new Map<string, Map<string, OutstandingRow[]>>();
  for (const c of scopedClasses(rows).filter((k) => !k.complete)) {
    const d = toClassDetail(c);
    const owed = (
      [
        ["Prelim", d.prelim],
        ["Mid Term", d.midTerm],
        ["Final", d.final],
      ] as const
    )
      .filter(([, st]) => st === "PENDING")
      .map(([name]) => name);
    const programs = tree.get(c.college) ?? new Map<string, OutstandingRow[]>();
    programs.set(c.program, [
      ...(programs.get(c.program) ?? []),
      {
        teacher: c.teacher,
        program: c.program,
        subject: c.subject,
        section: c.section,
        prelim: d.prelim,
        midTerm: d.midTerm,
        final: d.final,
        outstanding: owed.join(", "),
      },
    ]);
    tree.set(c.college, programs);
  }
  return [...tree]
    .map(([college, programs]) => ({
      college,
      programs: [...programs]
        .map(([program, rs]) => ({
          program,
          rows: rs.sort((a, b) => cmp(a.teacher, b.teacher) || cmp(a.subject, b.subject) || cmp(a.section, b.section)),
        }))
        .sort((a, b) => cmp(a.program, b.program)),
    }))
    .sort((a, b) => cmp(a.college, b.college));
}

export interface ParseError {
  /** 1-based spreadsheet row number (the header is row 1). */
  row: number;
  message: string;
}

const REQUIRED_TEXT = [
  "Session",
  "College Name",
  "Section Name",
  "Subject Name",
  "Teacher Name",
  "EXAM",
  "Status",
] as const;

/** Validate sheet rows (e.g. from SheetJS sheet_to_json): trims headers, coerces cells, reports bad rows. */
export function parseRows(raw: unknown[]): { rows: RawRow[]; errors: ParseError[] } {
  const rows: RawRow[] = [];
  const errors: ParseError[] = [];
  raw.forEach((item, i) => {
    const rec: Record<string, unknown> = {};
    if (item && typeof item === "object")
      for (const [k, v] of Object.entries(item)) rec[k.trim()] = v;
    for (const k of REQUIRED_TEXT) {
      const v = rec[k];
      if (typeof v === "number") rec[k] = String(v);
    }
    const res = rawRowSchema.safeParse(rec);
    if (res.success) rows.push(res.data);
    else
      errors.push({
        row: i + 2,
        message: res.error.issues.map((x) => x.path.join(".") || "row").join(", ") + " missing or invalid",
      });
  });
  return { rows, errors };
}
