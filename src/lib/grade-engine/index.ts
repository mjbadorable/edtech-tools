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
  teacher: string; // normalized
  /** Only a Final period exists (graduate / thesis / capstone). */
  finalOnly: boolean;
  submittedCount: number;
  complete: boolean;
}

export interface Warning {
  code: "PLACEHOLDER_TEACHER";
  message: string;
  rowCount: number;
}

export type StatusCounts = Record<FacultyStatus, number>;
export interface Summary {
  total: number;
  counts: StatusCounts;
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
  const groups = new Map<string, { college: string; teacher: string; periods: Map<Period, boolean> }>();
  for (const r of rows) {
    const period = normalizePeriod(r.EXAM);
    if (!period) continue;
    const teacher = normalizeTeacherName(r["Teacher Name"]);
    const key = [r.Session, r["College Name"], r["Section Name"], r["Subject Name"], teacher]
      .map(squash)
      .join("|");
    let g = groups.get(key);
    if (!g) {
      g = { college: squash(r["College Name"]), teacher, periods: new Map() };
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
    return { key, college: g.college, teacher: g.teacher, finalOnly, submittedCount, complete };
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
  return { total: byTeacher.size, counts };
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
