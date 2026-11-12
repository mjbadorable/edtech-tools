import { describe, it, expect } from "vitest";
import type { RawRow } from "../src/lib/grade-engine";
import { buildVpaaModel, formatTimestamp, reportFileName } from "../src/lib/vpaa-report/model";
import { renderVpaaPdf, renderVpaaPdfBlob, progressColor, SAFE_BOTTOM_MM, SAFE_TOP_MM } from "../src/lib/vpaa-report/pdf";
import { DEFAULT_SIGNATORIES, normalizeSignatories } from "../src/lib/vpaa-report/signatories";
import { buildCollegeSummaryText } from "../src/lib/vpaa-report/summary";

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
  // Multi Class: three outstanding classes in one program, to prove they nest under ONE header.
  ...cls([true, false, false], { "Teacher Name": "Multi Class", "Section Name": "BS CpE 3-A", "Subject Name": "Algorithms" }),
  ...cls([false, false, false], { "Teacher Name": "Multi Class", "Section Name": "BS CpE 3-B", "Subject Name": "Databases" }),
  ...cls([true, true, false], { "Teacher Name": "Multi Class", "Section Name": "BS CpE 4-A", "Subject Name": "Networks" }),
  ...cls([false, false, false], { "Teacher Name": "Zero Three", "College Name": "College of Law", "Section Name": "JD 1-A", "Subject Name": "Torts" }),
  ...cls([false, false, false], { "Teacher Name": "TO BE ANNOUNCED", "Section Name": "BS CE 3-A" }),
];
const NOW = new Date(2026, 10, 11, 15, 5);
const TINY_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

type Doc = ReturnType<typeof renderVpaaPdf>;
const pagesOf = (doc: Doc): string[] =>
  (doc.internal as unknown as { pages: string[][] }).pages.slice(1).map((p) => p.join("\n"));
const unescape = (s: string) => s.replace(/\\([()\\])/g, "$1");
/** Every drawn text run with its baseline in mm from the top of the page. */
const runs = (page: string) =>
  [...page.matchAll(/([\d.]+) ([\d.]+) Td\n\(((?:\\.|[^\\)])*)\) Tj/g)].map((m) => ({
    text: unescape(m[3]),
    yMm: 297 - Number(m[2]) / (72 / 25.4),
  }));
// Footer lines and the text stand-in letterhead (drawn only when no image letterhead exists) sit outside the safe window on purpose.
const isFooter = (t: string) =>
  t.startsWith("Page ") ||
  t.startsWith("Generated ") ||
  t.includes("  |  Generated") ||
  t === "University of San Agustin, Inc." ||
  t.startsWith("General Luna St");
const allText = (doc: Doc) => pagesOf(doc).flatMap(runs).map((r) => r.text);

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
    expect(m.kpis).toEqual({ headcount: 4, fully: 1, partial: 2, notYet: 1 });
  });
  it("computes overall period progress", () => {
    expect(m.progress.prelim).toMatchObject({ submitted: 4, total: 6, pct: 67 });
    expect(m.progress.midTerm).toMatchObject({ submitted: 2, total: 6, pct: 33 });
    expect(m.progress.final).toMatchObject({ submitted: 1, total: 6, pct: 17 });
  });
  it("has one summary row per college, sorted", () => {
    expect(m.colleges.map((c) => c.college)).toEqual(["College of Law", "College of Technology"]);
    expect(m.colleges[1]).toMatchObject({ total: 3, fully: 1, partial: 2, notYet: 0 });
  });
  it("groups outstanding classes by college, program and then FACULTY", () => {
    expect(m.groups.map((g) => g.college)).toEqual(["College of Law", "College of Technology"]);
    const cpe = m.groups[1].programs[0];
    expect(cpe.summary.program).toBe("BS CpE");
    expect(cpe.faculty.map((f) => f.teacher)).toEqual(["MULTI CLASS", "PART TWO"]);
  });
  it("produces exactly one entry per instructor and nests all of their assignments", () => {
    const cpe = m.groups[1].programs[0];
    const multi = cpe.faculty.filter((f) => f.teacher === "MULTI CLASS");
    expect(multi).toHaveLength(1);
    expect(multi[0].classes.map((c) => c.subject)).toEqual(["Algorithms", "Databases", "Networks"]);
    expect(cpe.faculty.reduce((n, f) => n + f.classes.length, 0)).toBe(4);
  });
  it("gives each faculty member their college-level status", () => {
    const cpe = m.groups[1].programs[0];
    expect(cpe.faculty.every((f) => f.status === "PARTIALLY ENCODED")).toBe(true);
    expect(m.groups[0].programs[0].faculty[0]).toMatchObject({ teacher: "ZERO THREE", status: "NOT YET ENCODED" });
  });
  it("records excluded placeholder rows as a note", () => {
    expect(m.excludedPlaceholderRows).toBe(3);
  });
});

describe("renderVpaaPdf: format and page 1", () => {
  const doc = renderVpaaPdf(buildVpaaModel(rows, NOW));
  const page1 = runs(pagesOf(doc)[0]);
  const page1Text = page1.map((r) => r.text).join(" ");

  it("is an A4 portrait PDF with the report title, period and timestamp", () => {
    expect(doc.output().startsWith("%PDF")).toBe(true);
    expect(doc.internal.pageSize.getWidth()).toBeCloseTo(210, 0);
    expect(doc.internal.pageSize.getHeight()).toBeCloseTo(297, 0);
    expect(page1Text).toContain("GRADE ENCODING STATUS REPORT (EXECUTIVE VPAA SUMMARY)");
    expect(page1Text).toContain("2nd Sem, AY 2025-2026");
    expect(page1Text).toContain("November 11, 2026, 3:05 PM");
  });
  it("shows the headcount KPIs, progress and the college breakdown on page 1", () => {
    for (const label of ["Institutional Faculty Headcount", "Fully Encoded", "Partially Encoded", "Not Yet Encoded"]) {
      expect(page1Text).toContain(label);
    }
    expect(page1Text).toContain("Prelim");
    expect(page1Text).toContain("College of Technology");
    expect(page1Text).toContain("College of Law");
  });
  it("carries the formal definitions box", () => {
    expect(page1Text).toContain("DEFINITIONS");
    expect(page1Text).toContain("all required examination grades");
    expect(page1Text).toContain("at least one examination grade has been submitted");
    expect(page1Text).toContain("no examination grade has been submitted");
  });
  it("ends page 1 with the Prepared by / Noted by signature section, near the bottom", () => {
    expect(DEFAULT_SIGNATORIES.preparedBy).toMatchObject({ name: "MR. MARVIN JHAY B. ADORABLE", title: "EdTecheSS Support" });
    expect(DEFAULT_SIGNATORIES.notedBy).toMatchObject({
      name: "MARY MICCA F BARTONICO, MBM",
      title: "Supervisor, Laboratories & Educational Technology",
    });
    for (const t of ["Prepared by:", "Noted by:", "MR. MARVIN JHAY B. ADORABLE", "EdTecheSS Support", "MARY MICCA F BARTONICO, MBM"]) {
      expect(page1Text).toContain(t);
    }
    expect(page1Text).toContain("Supervisor, Laboratories & Educational Technology");
    const noted = page1.find((r) => r.text === "Noted by:")!;
    expect(noted.yMm).toBeGreaterThan(190);
    expect(noted.yMm).toBeLessThan(SAFE_BOTTOM_MM);
  });
});

describe("renderVpaaPdf: grouped faculty layout", () => {
  const doc = renderVpaaPdf(buildVpaaModel(rows, NOW));
  const texts = allText(doc);

  it("prints each instructor's name exactly once (a numbered header bar), not on every class row", () => {
    expect(texts.filter((t) => /^[0-9]+\. MULTI CLASS$/.test(t))).toHaveLength(1);
    expect(texts.filter((t) => /^[0-9]+\. PART TWO$/.test(t))).toHaveLength(1);
    expect(texts.filter((t) => /^[0-9]+\. ZERO THREE$/.test(t))).toHaveLength(1);
    expect(texts.filter((t) => t === "MULTI CLASS")).toHaveLength(0);
  });
  it("numbers faculty sequentially within a college and restarts at 1 for the next college", () => {
    const heads = texts.filter((t) => /^[0-9]+\. [A-Z ]+$/.test(t) && !/^[0-9]+\. (BS|JD)/.test(t));
    const nums = heads.map((t) => Number(t.split(".")[0]));
    expect(nums).toEqual([1, 1, 2]); // college order as printed; each college starts again at 1
    expect(heads).toContain("1. ZERO THREE");
  });
  it("shows status and class count in the header and nests every assignment under it", () => {
    expect(texts).toContain("3 classes pending");
    expect(texts).toContain("1 class pending");
    for (const subject of ["Algorithms", "Databases", "Networks", "Logic", "Torts"]) expect(texts).toContain(subject);
    expect(texts.filter((t) => t === "PARTIALLY ENCODED").length).toBe(2);
    expect(texts).toContain("NOT YET ENCODED");
  });
  it("lists the compact class table columns", () => {
    for (const col of ["Program", "Subject", "Section", "Prelim", "Mid Term", "Final", "Outstanding Period"]) {
      expect(texts).toContain(col);
    }
  });
  it("never lists a fully encoded instructor", () => {
    expect(texts).not.toContain("DONE ONE");
  });
});

describe("renderVpaaPdf: letterhead and safe printable bounds", () => {
  const long = Array.from({ length: 150 }, (_, i) =>
    cls([false, false, false], {
      "Teacher Name": `Teacher ${i % 40}`,
      "Section Name": `BS CpE ${(i % 4) + 1}-A`,
      "Subject Name": `Subject ${i}`,
    }),
  ).flat();

  it("stamps the letterhead on every page, behind the content", () => {
    const doc = renderVpaaPdf(buildVpaaModel(long, NOW), { letterhead: { dataUrl: TINY_PNG } });
    const pages = pagesOf(doc);
    expect(pages.length).toBeGreaterThan(3);
    for (const p of pages) {
      expect(p).toContain("/I0 Do");
      expect(p.indexOf("/I0 Do")).toBeLessThan(p.indexOf("BT"));
    }
  });
  it("does not draw the text letterhead when an image letterhead is supplied", () => {
    const withImg = allText(renderVpaaPdf(buildVpaaModel(rows, NOW), { letterhead: { dataUrl: TINY_PNG } }));
    expect(withImg).not.toContain("University of San Agustin, Inc.");
    const without = allText(renderVpaaPdf(buildVpaaModel(rows, NOW)));
    expect(without).toContain("University of San Agustin, Inc.");
  });
  it(`keeps all content between ${SAFE_TOP_MM}mm and ${SAFE_BOTTOM_MM}mm on every page`, () => {
    for (const opts of [undefined, { letterhead: { dataUrl: TINY_PNG } }]) {
      const doc = renderVpaaPdf(buildVpaaModel(long, NOW), opts);
      for (const page of pagesOf(doc)) {
        for (const r of runs(page)) {
          if (isFooter(r.text)) continue;
          expect(r.yMm, r.text).toBeGreaterThanOrEqual(SAFE_TOP_MM);
          expect(r.yMm, r.text).toBeLessThanOrEqual(SAFE_BOTTOM_MM);
        }
      }
    }
  });
  it("numbers every page 'Page X of Y' outside the content area", () => {
    const doc = renderVpaaPdf(buildVpaaModel(long, NOW), { letterhead: { dataUrl: TINY_PNG } });
    const n = doc.getNumberOfPages();
    const pages = pagesOf(doc);
    for (let i = 0; i < n; i++) {
      const label = runs(pages[i]).find((r) => r.text === `Page ${i + 1} of ${n}`);
      expect(label, `page ${i + 1}`).toBeTruthy();
      expect(label!.yMm).toBeGreaterThan(SAFE_BOTTOM_MM);
    }
  });
  it("repeats the column headers on continuation pages, within 2 seconds", () => {
    const t0 = performance.now();
    const doc = renderVpaaPdf(buildVpaaModel(long, NOW), { letterhead: { dataUrl: TINY_PNG } });
    const ms = performance.now() - t0;
    const detail = pagesOf(doc).slice(1);
    for (const p of detail) expect(runs(p).map((r) => r.text)).toContain("Outstanding Period");
    expect(ms).toBeLessThan(2000);
  });
  it("keeps a faculty header together with at least its first class row", () => {
    const doc = renderVpaaPdf(buildVpaaModel(long, NOW), { letterhead: { dataUrl: TINY_PNG } });
    for (const page of pagesOf(doc).slice(1)) {
      const rs = runs(page).filter((r) => !isFooter(r.text));
      const headers = rs.filter((r) => /^TEACHER \d+$/.test(r.text));
      for (const h of headers) {
        const below = rs.filter((r) => r.yMm > h.yMm && r.yMm < h.yMm + 12 && /^Subject \d+$/.test(r.text));
        expect(below.length, h.text).toBeGreaterThan(0);
      }
    }
  });
});

describe("configurable signatories", () => {
  const custom = {
    preparedBy: { name: "JANE Q. DOE", title: "Lab Assistant" },
    notedBy: { name: "JOHN SMITH, PhD", title: "Dean" },
  };
  it("prints the supplied signatories instead of the defaults", () => {
    const text = runs(pagesOf(renderVpaaPdf(buildVpaaModel(rows, NOW), { signatories: custom }))[0]).map((r) => r.text).join(" ");
    for (const t of ["JANE Q. DOE", "Lab Assistant", "JOHN SMITH, PhD", "Dean"]) expect(text).toContain(t);
    expect(text).not.toContain("ADORABLE");
  });
  it("never prints the previous assistant's name", () => {
    const text = runs(pagesOf(renderVpaaPdf(buildVpaaModel(rows, NOW)))[0]).map((r) => r.text).join(" ");
    expect(text).not.toContain("AKANI");
  });
  it("normalizes: trims, falls back per blank field, survives junk", () => {
    expect(normalizeSignatories({ preparedBy: { name: "  A   B ", title: "" } }).preparedBy).toEqual({
      name: "A B",
      title: DEFAULT_SIGNATORIES.preparedBy.title,
    });
    expect(normalizeSignatories(null)).toEqual(DEFAULT_SIGNATORIES);
    expect(normalizeSignatories("x")).toEqual(DEFAULT_SIGNATORIES);
    expect(normalizeSignatories({ notedBy: { name: 5 } }).notedBy.name).toBe(DEFAULT_SIGNATORIES.notedBy.name);
    expect(normalizeSignatories({ preparedBy: { name: "x".repeat(500) } }).preparedBy.name).toHaveLength(120);
  });
});

describe("progress bar colours", () => {
  it("is green from 90, amber from 70, red below", () => {
    expect(progressColor(100)).toEqual([22, 163, 74]);
    expect(progressColor(90)).toEqual([22, 163, 74]);
    expect(progressColor(89)).toEqual([217, 119, 6]);
    expect(progressColor(70)).toEqual([217, 119, 6]);
    expect(progressColor(69)).toEqual([220, 38, 38]);
    expect(progressColor(0)).toEqual([220, 38, 38]);
  });
  it("draws the bar fill in the matching colour (67% -> red) on a light track", () => {
    const page1 = pagesOf(renderVpaaPdf(buildVpaaModel(rows, NOW)))[0];
    const fills = [...page1.matchAll(/([0-9.]+) ([0-9.]+) ([0-9.]+) rg/g)].map((m) => [m[1], m[2], m[3]].map((v) => Number(v) * 255));
    const has = (rgb: number[]) => fills.some((f) => f.every((v, i) => Math.abs(v - rgb[i]) < 1.5));
    expect(has([220, 38, 38])).toBe(true); // Prelim 67%, Mid Term 40%, Final 17% are all below 70
    expect(has([241, 245, 249])).toBe(true);
    expect(has([22, 163, 74])).toBe(false);
  });
});

describe("renderVpaaPdfBlob", () => {
  it("returns a non-empty application/pdf Blob that is a real PDF", async () => {
    const blob = renderVpaaPdfBlob(buildVpaaModel(rows, NOW));
    expect(blob.type).toBe("application/pdf");
    expect(blob.size).toBeGreaterThan(1000);
    expect(new TextDecoder().decode((await blob.arrayBuffer()).slice(0, 5))).toBe("%PDF-");
  });
});

describe("per-college report", () => {
  it("builds a file name with the college slug when a college is specified", () => {
    expect(reportFileName("2nd Sem, AY 2025-2026", "College of Technology")).toBe(
      "grade-encoding-status-report-college-of-technology-2nd-sem-ay-2025-2026.pdf",
    );
    expect(reportFileName("", "College of Law")).toBe("grade-encoding-status-report-college-of-law.pdf");
  });

  it("scopes KPIs, progress, summary and detail groups strictly to the selected college", () => {
    const m = buildVpaaModel(rows, NOW, "College of Law");
    expect(m.college).toBe("College of Law");
    expect(m.kpis).toEqual({ headcount: 1, fully: 0, partial: 0, notYet: 1 });
    expect(m.colleges.map((c) => c.college)).toEqual(["College of Law"]);
    expect(m.groups.map((g) => g.college)).toEqual(["College of Law"]);
    expect(m.excludedPlaceholderRows).toBe(0);
  });

  it("renders a college-scoped PDF with college title, KPI label and no other colleges", () => {
    const doc = renderVpaaPdf(buildVpaaModel(rows, NOW, "College of Technology"));
    const page1Text = runs(pagesOf(doc)[0]).map((r) => r.text).join(" ");
    const fullText = allText(doc).join(" ");
    expect(page1Text).toContain("College of Technology");
    expect(page1Text).toContain("College Faculty Headcount");
    expect(page1Text).not.toContain("Institution (unique faculty)");
    expect(fullText).not.toContain("College of Law");
    expect(fullText).not.toContain("ZERO THREE");
  });
});

describe("program-scoped report", () => {
  const withIt = [
    ...rows,
    ...cls([false, false, false], { "Teacher Name": "Web Person", "Section Name": "BS IT 1-A", "Subject Name": "Web" }),
    ...cls([true, true, true], { "Teacher Name": "Done One", "Section Name": "BS IT 2-A", "Subject Name": "Databases II" }),
  ];
  const TECH = "College of Technology";

  it("scopes headcount KPIs, summary and detail rows to the selected program", () => {
    const m = buildVpaaModel(withIt, NOW, TECH, "BS IT");
    expect(m.college).toBe(TECH);
    expect(m.program).toBe("BS IT");
    expect(m.kpis).toEqual({ headcount: 2, fully: 1, partial: 0, notYet: 1 });
    expect(m.colleges).toHaveLength(1);
    expect(m.colleges[0]).toMatchObject({ total: 2 });
    expect(m.groups.flatMap((g) => g.programs.map((p) => p.summary.program))).toEqual(["BS IT"]);
    expect(m.groups[0].programs[0].faculty.map((f) => f.teacher)).toEqual(["WEB PERSON"]);
    expect(m.excludedPlaceholderRows).toBe(0); // the placeholder row belongs to BS CE, not BS IT
  });

  it("leaves the college-wide model unchanged when no program is given", () => {
    const m = buildVpaaModel(withIt, NOW, TECH);
    expect(m.program).toBeUndefined();
    expect(m.groups[0].programs.map((p) => p.summary.program).sort()).toEqual(["BS CpE", "BS IT"]);
  });

  it("adds the program to the file name between the college and the semester", () => {
    expect(reportFileName("2nd Sem, AY 2025-2026", TECH, "BS IT")).toBe(
      "grade-encoding-status-report-college-of-technology-bs-it-2nd-sem-ay-2025-2026.pdf",
    );
  });

  it("renders a PDF that names the program (with official degree title) and omits other programs", () => {
    const doc = renderVpaaPdf(buildVpaaModel(withIt, NOW, TECH, "BS IT"));
    const page1 = runs(pagesOf(doc)[0]).map((r) => r.text).join(" ");
    const full = allText(doc).join(" ");
    expect(page1).toContain("BS IT - Bachelor of Science in Information Technology");
    expect(full).toContain("BS IT - Bachelor of Science in Information Technology");
    expect(full).toContain("WEB PERSON");
    expect(full).not.toContain("PART TWO");
    expect(full).not.toContain("MULTI CLASS");
  });
});

describe("buildCollegeSummaryText", () => {
  it("summarises pending faculty and exam period percentages for a college", () => {
    const text = buildCollegeSummaryText(buildVpaaModel(rows, NOW, "College of Technology"));
    expect(text).toContain("College of Technology");
    expect(text).toContain("2nd Sem, AY 2025-2026");
    expect(text).toContain("Pending faculty: 2 of 3");
    expect(text).toMatch(/Prelim 80%/);
    expect(text).toMatch(/Mid Term 40%/);
    expect(text).toMatch(/Final 20%/);
    expect(text).toContain("BS CpE: 2 pending (Bachelor of Science in Computer Engineering)");
  });

  it("mentions the program when scoped and says n/a when a period has no classes", () => {
    const m = buildVpaaModel(rows, NOW, "College of Law", "JD");
    const text = buildCollegeSummaryText(m);
    expect(text).toContain("College of Law · JD - Juris Doctor");
    expect(text).toContain("Pending faculty: 1 of 1");
    const none = buildCollegeSummaryText({ ...m, progress: { ...m.progress, final: { submitted: 0, total: 0, pct: null } } });
    expect(none).toContain("Final n/a");
  });

  it("is plain text with no markup", () => {
    const text = buildCollegeSummaryText(buildVpaaModel(rows, NOW, "College of Technology"));
    expect(text).not.toMatch(/[<>*#]/);
  });
});
