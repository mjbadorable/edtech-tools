import { describe, it, expect } from "vitest";
import type { RawRow } from "../src/lib/grade-engine";
import { buildVpaaModel, formatTimestamp, reportFileName } from "../src/lib/vpaa-report/model";
import { renderVpaaPdf } from "../src/lib/vpaa-report/pdf";

const base = (o: Partial<RawRow>): RawRow => ({
  Session: "2nd Sem, 2025-2026",
  "College Name": "College of Technology",
  "Section Name": "BS CpE 1-A",
  "Subject Name": "Circuits",
  "Teacher Name": "Ana Cruz",
  EXAM: "Final",
  Status: "Pending",
  "Date of Submission": null,
  "Status by Program Head": null,
  "Date (Program Head)": null,
  "Status by Dean": null,
  "Date (Dean)": null,
  ...o,
});
const cls = (sts: [boolean, boolean, boolean], o: Partial<RawRow> = {}) =>
  (["Prelim", "Mid Term", "Final"] as const).map((exam, i) =>
    base({ ...o, EXAM: exam, Status: sts[i] ? "Submitted" : "Pending" }),
  );

const rows = [
  ...cls([true, true, true], { "Teacher Name": "Done One" }),
  ...cls([true, false, false], { "Teacher Name": "Part Two", "Section Name": "BS CpE 2-A", "Subject Name": "Logic" }),
  ...cls([false, false, false], { "Teacher Name": "Zero Three", "College Name": "College of Law", "Section Name": "JD 1-A", "Subject Name": "Torts" }),
  ...cls([false, false, false], { "Teacher Name": "TO BE ANNOUNCED", "Section Name": "BS CE 3-A" }),
];
const NOW = new Date(2026, 10, 11, 15, 5);

describe("formatTimestamp / reportFileName", () => {
  it("formats the generated timestamp deterministically", () => {
    expect(formatTimestamp(NOW)).toBe("November 11, 2026, 3:05 PM");
  });
  it("builds a safe file name from the semester", () => {
    expect(reportFileName("2nd Sem, AY 2025-2026")).toBe("grade-encoding-status-report-2nd-sem-ay-2025-2026.pdf");
    expect(reportFileName("")).toBe("grade-encoding-status-report.pdf");
  });
});

describe("buildVpaaModel", () => {
  const m = buildVpaaModel(rows, NOW);

  it("carries semester, timestamp and the institutional headcount KPIs", () => {
    expect(m.semester).toBe("2nd Sem, AY 2025-2026");
    expect(m.generatedAt).toBe("November 11, 2026, 3:05 PM");
    expect(m.kpis).toEqual({ headcount: 3, fully: 1, partial: 1, notYet: 1 });
  });
  it("computes overall period progress", () => {
    expect(m.progress.prelim).toMatchObject({ submitted: 2, total: 3, pct: 67 });
    expect(m.progress.midTerm).toMatchObject({ submitted: 1, total: 3, pct: 33 });
    expect(m.progress.final).toMatchObject({ submitted: 1, total: 3, pct: 33 });
  });
  it("has one summary row per college, sorted", () => {
    expect(m.colleges.map((c) => c.college)).toEqual(["College of Law", "College of Technology"]);
    expect(m.colleges[1]).toMatchObject({ total: 2, fully: 1, partial: 1, notYet: 0, prelimPct: 100, midTermPct: 50, finalPct: 50 });
  });
  it("groups outstanding classes by college and program, with a program summary", () => {
    expect(m.groups.map((g) => g.college)).toEqual(["College of Law", "College of Technology"]);
    const tech = m.groups[1];
    expect(tech.programs.map((p) => p.summary.program)).toEqual(["BS CpE"]);
    expect(tech.programs[0].summary.total).toBe(2);
    expect(tech.programs[0].rows.map((r) => r.teacher)).toEqual(["PART TWO"]);
  });
  it("records excluded placeholder rows as a note", () => {
    expect(m.excludedPlaceholderRows).toBe(3);
  });
});

describe("renderVpaaPdf", () => {
  // PDF string literals escape parentheses; undo that so assertions read like the visible text.
  const text = (doc: ReturnType<typeof renderVpaaPdf>) => doc.output().replace(/\\([()])/g, '$1');

  it("produces a Letter PDF with the institutional header and report title", () => {
    const doc = renderVpaaPdf(buildVpaaModel(rows, NOW));
    const out = text(doc);
    expect(out.startsWith("%PDF")).toBe(true);
    expect(out).toContain("University of San Agustin, Inc.");
    expect(out).toContain("General Luna St, Iloilo City Proper, Iloilo City, 5000 Iloilo, Philippines");
    expect(out).toContain("GRADE ENCODING STATUS REPORT (EXECUTIVE VPAA SUMMARY)");
    expect(out).toContain("2nd Sem, AY 2025-2026");
    expect(out).toContain("November 11, 2026, 3:05 PM");
    expect(doc.internal.pageSize.getWidth()).toBeCloseTo(612, 0);
    expect(doc.internal.pageSize.getHeight()).toBeCloseTo(792, 0);
  });
  it("numbers every page as 'Page X of Y'", () => {
    const doc = renderVpaaPdf(buildVpaaModel(rows, NOW));
    const n = doc.getNumberOfPages();
    const out = text(doc);
    for (let i = 1; i <= n; i++) expect(out).toContain(`Page ${i} of ${n}`);
  });
  it("lists outstanding faculty but never a fully encoded one", () => {
    const out = text(renderVpaaPdf(buildVpaaModel(rows, NOW)));
    expect(out).toContain("PART TWO");
    expect(out).toContain("ZERO THREE");
    expect(out).not.toContain("DONE ONE");
  });
  it("paginates a long list and repeats the table header on each page, within 2 seconds", () => {
    const many = Array.from({ length: 400 }, (_, i) =>
      cls([false, false, false], { "Teacher Name": `Teacher ${i}`, "Section Name": `BS CpE ${(i % 4) + 1}-A`, "Subject Name": `Subject ${i}` }),
    ).flat();
    const t0 = performance.now();
    const doc = renderVpaaPdf(buildVpaaModel(many, NOW));
    const ms = performance.now() - t0;
    expect(doc.getNumberOfPages()).toBeGreaterThan(3);
    // Page 1 is the summary; every detail page must carry the table header again.
    const headers = (text(doc).match(/Faculty Name/g) ?? []).length;
    expect(headers).toBeGreaterThanOrEqual(doc.getNumberOfPages() - 1);
    expect(ms).toBeLessThan(2000);
  });
});
