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

export interface ClassRecord {
  key: string;
  college: string;
  subject: string;
  section: string;
  teacher: string; // normalized
  /** Only a Final period exists (graduate / thesis / capstone). */
  finalOnly: boolean;
  submittedCount: number;
  complete: boolean;
  /** Period -> submitted? Only periods that exist for this class. */
  periods: Partial<Record<Period, boolean>>;
}

export interface FlaggedRow {
  college: string;
  section: string;
  subject: string;
  exam: string;
}

export interface Warning {
  code: "PLACEHOLDER_TEACHER";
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

/** Group rows into classes and apply the dual course-type completion rule. */
export function buildClasses(rows: RawRow[]): ClassRecord[] {
  const groups = new Map<
    string,
    { college: string; subject: string; section: string; teacher: string; periods: Map<Period, boolean> }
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
      };
      groups.set(key, g);
    }
    g.periods.set(period, (g.periods.get(period) ?? false) || isSubmitted(r.Status));
  }
  return [...groups].map(([key, g]) => {
    const finalOnly = !g.periods.has("PRELIM") && !g.periods.has("MID TERM");
    const submittedCount = [...g.periods.values()].filter(Boolean).length;
    const complete = finalOnly
      ? g.periods.get("FINAL") === true
      : (["PRELIM", "MID TERM", "FINAL"] as const).every((p) => g.periods.get(p) === true);
    return {
      key,
      college: g.college,
      subject: g.subject,
      section: g.section,
      teacher: g.teacher,
      finalOnly,
      submittedCount,
      complete,
      periods: Object.fromEntries(g.periods),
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
  for (const c of classes)
    for (const [p, done] of Object.entries(c.periods) as [Period, boolean][]) {
      periods[p].total++;
      if (done) periods[p].submitted++;
    }
  return { total: byTeacher.size, counts, periods };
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

export interface ClassDetail {
  college: string;
  subject: string;
  section: string;
  prelim: PeriodState;
  midTerm: PeriodState;
  final: PeriodState;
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
export function listFaculty(rows: RawRow[], college?: string): FacultyDetail[] {
  const wanted = college === undefined ? undefined : squash(college);
  const classes = buildClasses(rows.filter((r) => !isPlaceholderTeacher(r["Teacher Name"]))).filter(
    (c) => wanted === undefined || c.college === wanted,
  );
  const byTeacher = new Map<string, ClassRecord[]>();
  for (const c of classes) byTeacher.set(c.teacher, [...(byTeacher.get(c.teacher) ?? []), c]);
  const state = (c: ClassRecord, p: Period): PeriodState =>
    c.periods[p] === true ? "SUBMITTED" : p !== "FINAL" && c.finalOnly ? "N/A" : "PENDING";
  return [...byTeacher]
    .map(([teacher, cs]) => ({
      teacher,
      status: classifyFaculty(cs),
      classes: cs
        .map((c) => ({
          college: c.college,
          subject: c.subject,
          section: c.section,
          prelim: state(c, "PRELIM"),
          midTerm: state(c, "MID TERM"),
          final: state(c, "FINAL"),
        }))
        .sort((a, b) => a.college.localeCompare(b.college) || a.subject.localeCompare(b.subject) || a.section.localeCompare(b.section)),
    }))
    .sort((a, b) => (a.teacher < b.teacher ? -1 : a.teacher > b.teacher ? 1 : 0));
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
