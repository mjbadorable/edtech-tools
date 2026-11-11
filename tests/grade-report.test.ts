import { describe, it, expect } from "vitest";
import {
  rawRowSchema,
  normalizeTeacherName,
  buildClasses,
  classifyFaculty,
  computeReport,
  type RawRow,
} from "../src/lib/grade-engine";

let n = 0;
const row = (o: Partial<RawRow> & { exam: string }): RawRow => ({
  Session: "2025-2026 1st Sem",
  "College Name": "College of Engineering",
  "Section Name": "BSCE-1A",
  "Subject Name": "Statics",
  "Teacher Name": "Juan Dela Cruz",
  EXAM: o.exam,
  Status: "Not Submitted",
  "Date of Submission": null,
  "Status by Program Head": null,
  "Date (Program Head)": null,
  "Status by Dean": null,
  "Date (Dean)": null,
  ...(n++, o),
});
// helper: undergrad class with exam statuses [prelim, mid, final]
const ug = (sts: [boolean, boolean, boolean], o: Partial<RawRow> = {}) =>
  (["Prelim", "Mid Term", "Final"] as const).map((exam, i) =>
    row({ ...o, exam, Status: sts[i] ? "Submitted" : "Not Submitted" }),
  );
const grad = (submitted: boolean, o: Partial<RawRow> = {}) => [
  row({
    ...o,
    "Section Name": "MBA-1",
    "Subject Name": "Thesis Writing",
    exam: "Final",
    Status: submitted ? "Submitted" : "Not Submitted",
  }),
];

describe("rawRowSchema", () => {
  it("accepts the 12-column MasterSoft row", () => {
    expect(rawRowSchema.safeParse(ug([true, true, true])[0]).success).toBe(true);
  });
  it("rejects a row missing a required column", () => {
    const { Session: _s, ...rest } = ug([true, true, true])[0];
    expect(rawRowSchema.safeParse(rest).success).toBe(false);
  });
});

describe("normalizeTeacherName", () => {
  it("trims, collapses whitespace and uppercases", () => {
    expect(normalizeTeacherName("  juan   dela\tcruz ")).toBe("JUAN DELA CRUZ");
  });
});

describe("class completion", () => {
  it("undergrad is complete only when all 3 periods are Submitted", () => {
    expect(buildClasses(ug([true, true, true]))[0].complete).toBe(true);
    expect(buildClasses(ug([true, true, false]))[0].complete).toBe(false);
    expect(buildClasses(ug([false, true, true]))[0].complete).toBe(false);
  });
  it("graduate Final-only is complete once Final is Submitted (no Prelim/Mid penalty)", () => {
    const [c] = buildClasses(grad(true));
    expect(c.finalOnly).toBe(true);
    expect(c.complete).toBe(true);
  });
  it("graduate Final-only is incomplete while Final is not Submitted", () => {
    expect(buildClasses(grad(false))[0].complete).toBe(false);
  });
});

describe("classifyFaculty", () => {
  it("FULLY ENCODED when every class is complete (mixed ug + grad)", () => {
    const cls = buildClasses([...ug([true, true, true]), ...grad(true)]);
    expect(classifyFaculty(cls)).toBe("FULLY ENCODED");
  });
  it("PARTIALLY ENCODED when something is submitted but not all classes complete", () => {
    expect(classifyFaculty(buildClasses(ug([true, false, false])))).toBe("PARTIALLY ENCODED");
    const cls = buildClasses([...ug([true, true, true]), ...grad(false)]);
    expect(classifyFaculty(cls)).toBe("PARTIALLY ENCODED");
  });
  it("NOT YET ENCODED when nothing is submitted", () => {
    expect(classifyFaculty(buildClasses(ug([false, false, false])))).toBe("NOT YET ENCODED");
  });
});

describe("computeReport deduplication", () => {
  const genEd = (college: string) =>
    ug([true, true, true], {
      "College Name": college,
      "Teacher Name": "maria  GenEd",
    });
  const rows = [
    ...genEd("College of Engineering"),
    ...genEd("College of Arts"),
    ...genEd("College of Nursing"),
    ...ug([false, false, false], { "College Name": "College of Arts", "Teacher Name": "Only Arts" }),
  ];
  const report = computeReport(rows);

  it("counts cross-college faculty once at university level", () => {
    const sum = report.colleges.reduce((s, c) => s.valueOf() + c.total, 0);
    expect(report.university.total).toBe(2);
    expect(sum).toBe(4);
    expect(report.university.total).toBeLessThan(sum);
  });
  it("counts unique faculty per college", () => {
    const arts = report.colleges.find((c) => c.college === "College of Arts")!;
    expect(arts.total).toBe(2);
    expect(arts.counts["FULLY ENCODED"]).toBe(1);
    expect(arts.counts["NOT YET ENCODED"]).toBe(1);
  });
  it("university status uses all of a faculty member's classes across colleges", () => {
    const mixed = computeReport([
      ...ug([true, true, true], { "College Name": "A", "Teacher Name": "X" }),
      ...ug([false, false, false], { "College Name": "B", "Teacher Name": "X" }),
    ]);
    expect(mixed.university.counts["PARTIALLY ENCODED"]).toBe(1);
    const a = mixed.colleges.find((c) => c.college === "A")!;
    expect(a.counts["FULLY ENCODED"]).toBe(1);
  });
});

describe("placeholder instructors", () => {
  it("flags TO BE ANNOUNCED as a warning and excludes it from faculty counts", () => {
    const report = computeReport([
      ...ug([true, true, true]),
      ...ug([false, false, false], { "Teacher Name": " to be  announced " }),
    ]);
    expect(report.warnings).toHaveLength(1);
    expect(report.warnings[0].code).toBe("PLACEHOLDER_TEACHER");
    expect(report.university.total).toBe(1);
  });
});
