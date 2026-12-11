import { describe, it, expect } from "vitest";
import {
  rawRowSchema,
  normalizeTeacherName,
  buildClasses,
  classifyApprovalStage,
  classifyFaculty,
  computeApprovalSummary,
  computeReport,
  parseRows,
  listFaculty,
  listFacultyByProgram,
  extractProgram,
  computeProgramSummary,
  listPrograms,
  formatSemester,
  filterRowsByProgram,
  listOutstanding,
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

describe("period progress", () => {
  const rows = [
    ...ug([true, true, true], { "Teacher Name": "A" }),
    ...ug([true, false, false], { "Teacher Name": "B" }),
    ...grad(true, { "Teacher Name": "C" }),
  ];
  const { university } = computeReport(rows);
  it("counts submitted vs. expected classes per period; Final-only classes only expect Final", () => {
    expect(university.periods.PRELIM).toEqual({ submitted: 2, total: 2 });
    expect(university.periods["MID TERM"]).toEqual({ submitted: 1, total: 2 });
    expect(university.periods.FINAL).toEqual({ submitted: 2, total: 3 });
  });
  it("tracks periods per college", () => {
    const c = computeReport(rows).colleges[0];
    expect(c.periods.PRELIM.total).toBe(2);
  });
});

describe("placeholder warning detail", () => {
  it("lists the flagged rows", () => {
    const r = computeReport(ug([false, false, false], { "Teacher Name": "TO BE ANNOUNCED", "Subject Name": "Physics" }));
    expect(r.warnings[0].rows).toHaveLength(3);
    expect(r.warnings[0].rows[0]).toMatchObject({ subject: "Physics", exam: "Prelim" });
  });
});

describe("parseRows", () => {
  it("coerces numeric cells, keeps valid rows and reports invalid ones with their sheet row number", () => {
    const good = { ...ug([true, true, true])[0], "Section Name": 101 as unknown as string };
    const bad = { Session: "x" };
    const { rows, errors } = parseRows([good, bad]);
    expect(rows).toHaveLength(1);
    expect(rows[0]["Section Name"]).toBe("101");
    expect(errors).toHaveLength(1);
    expect(errors[0].row).toBe(3); // header is row 1, bad is the 2nd data row
  });
  it("trims header whitespace", () => {
    const spaced = Object.fromEntries(Object.entries(ug([true, true, true])[0]).map(([k, v]) => [` ${k} `, v]));
    expect(parseRows([spaced]).rows).toHaveLength(1);
  });
});

describe("xlsx round trip (same options as the upload page)", () => {
  it("parses a workbook with numeric cells into a report", async () => {
    const { read, write, utils } = await import("xlsx");
    const data = [...ug([true, true, true]), ...grad(true, { "Teacher Name": "Ana Cruz" })].map((r) => ({
      ...r,
      "Section Name": r["Section Name"] === "BSCE-1A" ? 101 : r["Section Name"],
    }));
    const wb = utils.book_new();
    utils.book_append_sheet(wb, utils.json_to_sheet(data), "Sheet1");
    const buf = write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
    const sheet = read(buf, { type: "array" });
    const raw = utils.sheet_to_json<unknown>(sheet.Sheets[sheet.SheetNames[0]], { defval: null, raw: false });
    const { rows, errors } = parseRows(raw);
    expect(errors).toEqual([]);
    expect(computeReport(rows).university.counts["FULLY ENCODED"]).toBe(2);
  });
});

describe("listFaculty (drill-down data)", () => {
  const rows = [
    // GenEd teaches in two colleges: complete in Engineering, nothing in Arts
    ...ug([true, true, true], { "College Name": "Engineering", "Teacher Name": "gen ed", "Subject Name": "Math", "Section Name": "E1" }),
    ...ug([false, false, false], { "College Name": "Arts", "Teacher Name": "Gen  Ed", "Subject Name": "Math", "Section Name": "A1" }),
    ...grad(true, { "College Name": "Business", "Teacher Name": "Zed Grad" }),
    ...ug([true, false, false], { "College Name": "Business", "Teacher Name": "Amy Part", "Subject Name": "Acctg", "Section Name": "B1" }),
    ...ug([false, false, false], { "Teacher Name": "TO BE ANNOUNCED" }),
  ];
  const report = computeReport(rows);

  it("university scope matches the report's unique-faculty counts", () => {
    const list = listFaculty(rows);
    expect(list).toHaveLength(report.university.total);
    for (const s of ["FULLY ENCODED", "PARTIALLY ENCODED", "NOT YET ENCODED"] as const)
      expect(list.filter((f) => f.status === s)).toHaveLength(report.university.counts[s]);
  });
  it("college scope matches that college's counts and only includes its classes", () => {
    for (const c of report.colleges) {
      const list = listFaculty(rows, c.college);
      expect(list).toHaveLength(c.total);
      expect(list.every((f) => f.classes.every((k) => k.college === c.college))).toBe(true);
      for (const s of ["FULLY ENCODED", "PARTIALLY ENCODED", "NOT YET ENCODED"] as const)
        expect(list.filter((f) => f.status === s)).toHaveLength(c.counts[s]);
    }
  });
  it("cross-college faculty: status is scoped (university = partial, Engineering = full)", () => {
    expect(listFaculty(rows).find((f) => f.teacher === "GEN ED")!.status).toBe("PARTIALLY ENCODED");
    expect(listFaculty(rows, "Engineering").find((f) => f.teacher === "GEN ED")!.status).toBe("FULLY ENCODED");
  });
  it("reports per-period state; Final-only classes are N/A for Prelim and Mid Term", () => {
    const grad1 = listFaculty(rows).find((f) => f.teacher === "ZED GRAD")!.classes[0];
    expect(grad1).toMatchObject({ prelim: "N/A", midTerm: "N/A", final: "SUBMITTED" });
    const part = listFaculty(rows).find((f) => f.teacher === "AMY PART")!.classes[0];
    expect(part).toMatchObject({ subject: "Acctg", section: "B1", prelim: "SUBMITTED", midTerm: "PENDING", final: "PENDING" });
  });
  it("excludes placeholder instructors and sorts by name", () => {
    const names = listFaculty(rows).map((f) => f.teacher);
    expect(names).not.toContain("TO BE ANNOUNCED");
    expect(names).toEqual([...names].sort());
  });
});

describe("extractProgram", () => {
  it.each([
    ["BS CpE 4-A", "BS CpE"],
    ["BSBA FM 1-A", "BSBA FM"],
    ["BS ENTREP 4-A", "BS ENTREP"],
    ["BSA 1-A", "BSA"],
    ["BSCE-1A", "BSCE"],
    ["MBA-1", "MBA"],
    ["  BS   CpE   4-A ", "BS CpE"],
    ["THESIS", "THESIS"],
    ["101", "Unspecified"],
    ["", "Unspecified"],
  ])("%j -> %j", (section, program) => {
    expect(extractProgram(section)).toBe(program);
  });
});

describe("program aggregation", () => {
  const ENG = "College of Engineering";
  const rows = [
    // A: complete in BS CpE, nothing in BS CE
    ...ug([true, true, true], { "Teacher Name": "A", "Section Name": "BS CpE 1-A", "Subject Name": "Circuits" }),
    ...ug([false, false, false], { "Teacher Name": "A", "Section Name": "BS CE 1-A", "Subject Name": "Statics" }),
    // B: partial in BS CpE
    ...ug([true, false, false], { "Teacher Name": "B", "Section Name": "BS CpE 2-A", "Subject Name": "Logic" }),
    // C: another college entirely
    ...ug([true, true, true], { "College Name": "College of Arts", "Teacher Name": "C", "Section Name": "BS Psych 1-A" }),
  ];

  it("computeProgramSummary groups one college's classes by program, sorted", () => {
    const s = computeProgramSummary(rows, ENG);
    expect(s.map((p) => p.program)).toEqual(["BS CE", "BS CpE"]);
  });
  it("counts unique faculty and statuses per program (status is program-scoped)", () => {
    const [ce, cpe] = computeProgramSummary(rows, ENG);
    expect(ce).toMatchObject({ total: 1, counts: { "FULLY ENCODED": 0, "PARTIALLY ENCODED": 0, "NOT YET ENCODED": 1 } });
    expect(cpe).toMatchObject({ total: 2, counts: { "FULLY ENCODED": 1, "PARTIALLY ENCODED": 1, "NOT YET ENCODED": 0 } });
  });
  it("reports overall Prelim / Mid Term / Final percentages per program", () => {
    const [ce, cpe] = computeProgramSummary(rows, ENG);
    expect([cpe.prelimPct, cpe.midTermPct, cpe.finalPct]).toEqual([100, 50, 50]);
    expect([ce.prelimPct, ce.midTermPct, ce.finalPct]).toEqual([0, 0, 0]);
  });
  it("returns null percentages when a program has no class with that period", () => {
    const [p] = computeProgramSummary([...grad(true, { "College Name": ENG })], ENG);
    expect(p.program).toBe("MBA");
    expect([p.prelimPct, p.midTermPct, p.finalPct]).toEqual([null, null, 100]);
  });
  it("excludes other colleges and placeholder instructors", () => {
    const withTba = [...rows, ...ug([false, false, false], { "Teacher Name": "TO BE ANNOUNCED", "Section Name": "BS CpE 3-A" })];
    expect(computeProgramSummary(withTba, ENG).find((p) => p.program === "BS CpE")!.total).toBe(2);
    expect(computeProgramSummary(rows, ENG).some((p) => p.program === "BS Psych")).toBe(false);
  });
  it("listPrograms lists unique programs for a college or for everything", () => {
    expect(listPrograms(rows, ENG)).toEqual(["BS CE", "BS CpE"]);
    expect(listPrograms(rows)).toEqual(["BS CE", "BS CpE", "BS Psych"]);
  });
  it("listFaculty can be filtered by program and exposes the program on each class", () => {
    const list = listFaculty(rows, ENG, "BS CpE");
    expect(list.map((f) => f.teacher)).toEqual(["A", "B"]);
    expect(list.find((f) => f.teacher === "A")).toMatchObject({ status: "FULLY ENCODED" });
    expect(list.every((f) => f.classes.every((c) => c.program === "BS CpE"))).toBe(true);
  });
  it("listFacultyByProgram returns, in one pass, what listFaculty returns for each program", () => {
    const byProgram = listFacultyByProgram(rows, ENG);
    expect([...byProgram.keys()]).toEqual(listPrograms(rows, ENG));
    for (const [program, faculty] of byProgram) expect(faculty).toEqual(listFaculty(rows, ENG, program));
  });
});

describe("formatSemester", () => {
  const withSession = (s: string) => ug([true, true, true], { Session: s });
  it("formats a MasterSoft session as 'Nth Sem, AY YYYY-YYYY'", () => {
    expect(formatSemester(withSession("2nd Sem, 2025-2026"))).toBe("2nd Sem, AY 2025-2026");
  });
  it("does not duplicate AY when the session already includes it", () => {
    expect(formatSemester(withSession("1st Sem, AY 2026-2027"))).toBe("1st Sem, AY 2026-2027");
    expect(formatSemester(withSession("2nd Sem, A.Y. 2025-2026"))).toBe("2nd Sem, AY 2025-2026");
    expect(formatSemester(withSession("2nd Sem, 2025-2026"))).toBe("2nd Sem, AY 2025-2026");
  });
  it("joins several distinct sessions and passes unknown formats through", () => {
    expect(formatSemester([...withSession("1st Sem, 2026-2027"), ...withSession("Summer 2026")])).toBe(
      "1st Sem, AY 2026-2027 / Summer 2026",
    );
    expect(formatSemester([])).toBe("");
  });
});

describe("listOutstanding (the VPAA action list)", () => {
  const rows = [
    ...ug([true, true, true], { "Teacher Name": "Done", "Section Name": "BS CpE 1-A" }),
    ...ug([false, false, false], { "Teacher Name": "Zero", "Section Name": "BS CE 1-A", "Subject Name": "Statics" }),
    ...ug([true, false, false], { "Teacher Name": "Part", "Section Name": "BS CpE 2-A", "Subject Name": "Logic" }),
    ...grad(false, { "Teacher Name": "Grad" }),
    ...ug([false, false, false], { "Teacher Name": "TO BE ANNOUNCED", "Section Name": "BS CpE 9-A" }),
  ];
  const groups = listOutstanding(rows);

  it("groups by college then program, sorted", () => {
    expect(groups.map((g) => g.college)).toEqual(["College of Engineering"]);
    expect(groups[0].programs.map((p) => p.program)).toEqual(["BS CE", "BS CpE", "MBA"]);
  });
  it("lists only classes with outstanding periods, never complete ones or placeholders", () => {
    const all = groups[0].programs.flatMap((p) => p.rows.map((r) => r.teacher));
    expect(all.sort()).toEqual(["GRAD", "PART", "ZERO"]);
  });
  it("names the outstanding periods; Final-only classes never owe Prelim or Mid Term", () => {
    const byTeacher = Object.fromEntries(groups[0].programs.flatMap((p) => p.rows).map((r) => [r.teacher, r]));
    expect(byTeacher.ZERO.outstanding).toBe("Prelim, Mid Term, Final");
    expect(byTeacher.PART).toMatchObject({ prelim: "SUBMITTED", midTerm: "PENDING", final: "PENDING", outstanding: "Mid Term, Final" });
    expect(byTeacher.GRAD).toMatchObject({ prelim: "N/A", midTerm: "N/A", outstanding: "Final", subject: "Thesis Writing" });
  });
});

describe("program name case variants", () => {
  // Real exports spell the same program as both "PHAR" and "Phar".
  const rows = [
    ...ug([true, true, true], { "Teacher Name": "A", "Section Name": "PHAR 1-A" }),
    ...ug([true, true, true], { "Teacher Name": "B", "Section Name": "PHAR 2-A" }),
    ...ug([false, false, false], { "Teacher Name": "C", "Section Name": "Phar 3-A" }),
  ];
  it("treats case variants as one program, using the most common spelling", () => {
    const s = computeProgramSummary(rows, "College of Engineering");
    expect(s.map((p) => p.program)).toEqual(["PHAR"]);
    expect(s[0].total).toBe(3);
    expect(listPrograms(rows)).toEqual(["PHAR"]);
  });
  it("keeps genuinely different programs apart", () => {
    const two = [...rows, ...ug([true, true, true], { "Teacher Name": "D", "Section Name": "BS Che 1-A" }), ...ug([true, true, true], { "Teacher Name": "E", "Section Name": "BS Chem 1-A" })];
    expect(listPrograms(two)).toEqual(["BS Che", "BS Chem", "PHAR"]);
  });
});

describe("filterRowsByProgram", () => {
  const mixed = [
    ...ug([true, true, true], { "Teacher Name": "A", "Section Name": "BS CpE 1-A" }),
    ...ug([false, false, false], { "Teacher Name": "B", "Section Name": "BS IT 1-A" }),
  ];
  it("keeps only the rows whose class belongs to the program", () => {
    const kept = filterRowsByProgram(mixed, "BS IT");
    expect(kept.length).toBeGreaterThan(0);
    expect(kept.every((r) => r["Section Name"] === "BS IT 1-A")).toBe(true);
  });
  it("can be limited to one college and returns nothing for an unknown program", () => {
    expect(filterRowsByProgram(mixed, "BS IT", "Some Other College")).toEqual([]);
    expect(filterRowsByProgram(mixed, "NOPE")).toEqual([]);
  });
});

describe("approval pipeline tracking", () => {
  it("classifies rows into Completed, Submitted to Dean, Submitted to Program Head, and Pending", () => {
    expect(
      classifyApprovalStage({ Status: "Submitted", "Status by Program Head": "Approved", "Status by Dean": "Approved" }),
    ).toBe("COMPLETED");
    expect(
      classifyApprovalStage({ Status: "Submitted", "Status by Program Head": "Approved", "Status by Dean": "Pending" }),
    ).toBe("SUBMITTED_TO_DEAN");
    expect(
      classifyApprovalStage({ Status: "Submitted", "Status by Program Head": "Pending", "Status by Dean": "Pending" }),
    ).toBe("SUBMITTED_TO_PROGRAM_HEAD");
    expect(
      classifyApprovalStage({ Status: "Pending", "Status by Program Head": "Pending", "Status by Dean": "Pending" }),
    ).toBe("PENDING");
  });

  it("rolls up approval counts across university, college, and program scopes", () => {
    const rows: RawRow[] = [
      row({ "College Name": "College of Business", "Section Name": "BSA 1-A", exam: "Prelim", Status: "Submitted", "Status by Program Head": "Approved", "Status by Dean": "Approved" }),
      row({ "College Name": "College of Business", "Section Name": "BSA 1-A", exam: "Mid Term", Status: "Submitted", "Status by Program Head": "Approved", "Status by Dean": "Pending" }),
      row({ "College Name": "College of Business", "Section Name": "BSA 1-A", exam: "Final", Status: "Submitted", "Status by Program Head": "Pending", "Status by Dean": "Pending" }),
      row({ "College Name": "College of Business", "Section Name": "BSBA 1-A", exam: "Final", Status: "Pending", "Status by Program Head": "Pending", "Status by Dean": "Pending" }),
    ];

    const rep = computeReport(rows);
    expect(rep.university.approvals).toEqual({
      completed: 1,
      submittedToDean: 1,
      submittedToProgramHead: 1,
      pending: 1,
      total: 4,
    });

    const bsa = computeApprovalSummary(rows, "College of Business", "BSA");
    expect(bsa).toEqual({
      completed: 1,
      submittedToDean: 1,
      submittedToProgramHead: 1,
      pending: 0,
      total: 3,
    });

    const [faculty] = listFaculty(rows, "College of Business", "BSA");
    expect(faculty.classes[0].prelimStage).toBe("COMPLETED");
    expect(faculty.classes[0].midTermStage).toBe("SUBMITTED_TO_DEAN");
    expect(faculty.classes[0].finalStage).toBe("SUBMITTED_TO_PROGRAM_HEAD");
  });
});
