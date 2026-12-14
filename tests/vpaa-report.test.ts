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
    expect(reportFileName("2nd Sem, AY 2025-2026")).toBe("Grade Encoding Status Report 2nd Sem AY-25-26.pdf");
    expect(reportFileName("")).toBe("Grade Encoding Status Report.pdf");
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
  it("lists EVERY program of a college and splits its faculty into three status tiers", () => {
    expect(m.groups.map((g) => g.college)).toEqual(["College of Law", "College of Technology"]);
    const cpe = m.groups[1].programs[0];
    expect(cpe.summary.program).toBe("BS CpE");
    expect(cpe.notYet).toEqual([]);
    expect(cpe.partial.map((f) => f.teacher)).toEqual(["MULTI CLASS", "PART TWO"]);
    expect(cpe.fully).toEqual(["DONE ONE"]); // names only: strings, no class rows
    const jd = m.groups[0].programs[0];
    expect(jd.notYet.map((f) => f.teacher)).toEqual(["ZERO THREE"]);
    expect(jd.partial).toEqual([]);
    expect(jd.fully).toEqual([]);
  });
  it("produces exactly one entry per instructor and nests only their pending assignments", () => {
    const cpe = m.groups[1].programs[0];
    const multi = cpe.partial.filter((f) => f.teacher === "MULTI CLASS");
    expect(multi).toHaveLength(1);
    expect(multi[0].classes.map((c) => c.subject)).toEqual(["Algorithms", "Databases", "Networks"]);
    expect(cpe.partial.reduce((n, f) => n + f.classes.length, 0)).toBe(4);
  });
  it("gives each listed instructor their status within that program", () => {
    const cpe = m.groups[1].programs[0];
    expect(cpe.partial.every((f) => f.status === "PARTIALLY ENCODED")).toBe(true);
    expect(m.groups[0].programs[0].notYet[0]).toMatchObject({ teacher: "ZERO THREE", status: "NOT YET ENCODED" });
  });
  it("exposes per-program period counts as PeriodStat, like the institutional progress", () => {
    const cpe = m.groups[1].programs[0];
    expect(cpe.progress.prelim).toEqual({ submitted: 4, total: 5, pct: 80 });
    expect(cpe.progress.midTerm).toEqual({ submitted: 2, total: 5, pct: 40 });
    expect(cpe.progress.final).toEqual({ submitted: 1, total: 5, pct: 20 });
    expect(m.groups[0].programs[0].progress.final).toEqual({ submitted: 0, total: 1, pct: 0 });
  });
  it("keeps each program's KPI counts equal to the sizes of its three tiers", () => {
    for (const g of m.groups) {
      for (const p of g.programs) {
        expect(p.notYet.length).toBe(p.summary.counts["NOT YET ENCODED"]);
        expect(p.partial.length).toBe(p.summary.counts["PARTIALLY ENCODED"]);
        expect(p.fully.length).toBe(p.summary.counts["FULLY ENCODED"]);
      }
    }
  });
  it("includes programs and colleges whose faculty are all fully encoded", () => {
    const withDone = [
      ...rows,
      ...cls([true, true, true], { "Teacher Name": "All Done", "College Name": "College of Business", "Section Name": "BSA 1-A", "Subject Name": "Accounting" }),
    ];
    const bm = buildVpaaModel(withDone, NOW);
    const bus = bm.groups.find((g) => g.college === "College of Business")!;
    expect(bus.programs).toHaveLength(1);
    expect(bus.programs[0]).toMatchObject({ notYet: [], partial: [], fully: ["ALL DONE"] });
  });
  it("judges a person per program: fully in one program, partial in another", () => {
    const split = [
      ...cls([true, true, true], { "Teacher Name": "Split", "Section Name": "BS IT 1-A", "Subject Name": "Web" }),
      ...cls([true, false, false], { "Teacher Name": "Split", "Section Name": "BS CpE 1-A", "Subject Name": "Logic" }),
    ];
    const sm = buildVpaaModel(split, NOW).groups[0].programs;
    expect(sm.find((p) => p.summary.program === "BS IT")!.fully).toEqual(["SPLIT"]);
    expect(sm.find((p) => p.summary.program === "BS CpE")!.partial.map((f) => f.teacher)).toEqual(["SPLIT"]);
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
  it("numbers header bars from 1 within each status tier of each program", () => {
    const heads = texts.filter((t) => /^[0-9]+\. (MULTI CLASS|PART TWO|ZERO THREE)$/.test(t));
    expect(heads.sort()).toEqual(["1. MULTI CLASS", "1. ZERO THREE", "2. PART TWO"]);
  });
  it("shows status and class count in the header and nests every pending assignment under it", () => {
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
  it("lists a fully encoded instructor by name only, with no completed class rows", () => {
    expect(texts).toContain("1. DONE ONE");
    expect(texts).not.toContain("Circuits"); // Done One's completed class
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

  it("keeps valid signature data URLs, drops invalid URLs, and stamps them on page 1", () => {
    const png1x1 =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    const clean = normalizeSignatories({
      preparedBy: { name: "Marvin", title: "EdTech", signatureDataUrl: png1x1 },
      notedBy: { name: "Micca", title: "Supervisor", signatureDataUrl: "javascript:alert(1)" },
    });
    expect(clean.preparedBy.signatureDataUrl).toBe(png1x1);
    expect(clean.notedBy.signatureDataUrl).toBeUndefined();

    const doc = renderVpaaPdf(buildVpaaModel(rows, NOW), { signatories: clean });
    expect(pagesOf(doc)[0]).toMatch(/\/I\d+ Do/);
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
  it("builds a file name with the college acronym when a college is specified", () => {
    expect(reportFileName("1st Sem, AY 2026-2027", "College of Criminal Justice")).toBe(
      "CCJ - Grade Encoding Status Report 1st Sem AY-26-27.pdf",
    );
    expect(reportFileName("2nd Sem, AY 2025-2026", "College of Technology")).toBe(
      "COT - Grade Encoding Status Report 2nd Sem AY-25-26.pdf",
    );
    expect(reportFileName("", "College of Law")).toBe("COL - Grade Encoding Status Report.pdf");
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
    expect(m.groups[0].programs[0].notYet.map((f) => f.teacher)).toEqual(["WEB PERSON"]);
    expect(m.excludedPlaceholderRows).toBe(0); // the placeholder row belongs to BS CE, not BS IT
  });

  it("leaves the college-wide model unchanged when no program is given", () => {
    const m = buildVpaaModel(withIt, NOW, TECH);
    expect(m.program).toBeUndefined();
    expect(m.groups[0].programs.map((p) => p.summary.program).sort()).toEqual(["BS CpE", "BS IT"]);
  });

  it("adds the program to the file name beside the college acronym", () => {
    expect(reportFileName("2nd Sem, AY 2025-2026", TECH, "BS IT")).toBe(
      "COT (BS IT) - Grade Encoding Status Report 2nd Sem AY-25-26.pdf",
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

describe("renderVpaaPdf: program sections", () => {
  const doc = renderVpaaPdf(buildVpaaModel(rows, NOW));
  const detail = pagesOf(doc).slice(1);
  const techPage = detail.find((p) => runs(p).some((r) => r.text === "College of Technology"))!;
  const techText = runs(techPage).map((r) => r.text);

  it("gives every program the same KPI strip and progress bars as page 1", () => {
    expect(techText).toContain("BS CpE - Bachelor of Science in Computer Engineering");
    for (const t of ["Program Faculty Headcount", "Fully Encoded", "Partially Encoded", "Not Yet Encoded", "EXAMINATION PROGRESS", "Prelim", "Mid Term", "Final"]) {
      expect(techText, t).toContain(t);
    }
    expect(techText).toContain("80%  (4 of 5 classes)");
    expect(techText).toContain("40%  (2 of 5 classes)");
    expect(techText).toContain("20%  (1 of 5 classes)");
  });
  it("prints a colour-coded heading with the count for each non-empty status tier only", () => {
    expect(techText).toContain("PARTIALLY ENCODED (2)");
    expect(techText).toContain("FULLY ENCODED (1)");
    expect(techText.some((t) => t.startsWith("NOT YET ENCODED ("))).toBe(false); // empty tier is omitted
    const lawText = runs(detail.find((p) => runs(p).some((r) => r.text === "College of Law"))!).map((r) => r.text);
    expect(lawText).toContain("NOT YET ENCODED (1)");
    expect(lawText.some((t) => t.startsWith("FULLY ENCODED ("))).toBe(false);
  });
  /** The last colour operator set before a text run is drawn: the colour that run is printed in. */
  const colourOf = (page: string, text: string) => {
    const escaped = text.replace(/[()]/g, (c) => "\\" + c);
    const at = page.indexOf("(" + escaped + ") Tj");
    expect(at, text).toBeGreaterThan(-1);
    const before = [...page.slice(0, at).matchAll(/([0-9.]+) ([0-9.]+) ([0-9.]+) rg/g)].pop()!;
    return [before[1], before[2], before[3]].map((v) => Math.round(Number(v) * 255));
  };
  it("uses red, amber and green for the Not Yet, Partial and Fully headings", () => {
    const law = detail.find((p) => runs(p).some((r) => r.text === "College of Law"))!;
    expect(colourOf(law, "NOT YET ENCODED (1)")).toEqual([220, 38, 38]);
    expect(colourOf(techPage, "PARTIALLY ENCODED (2)")).toEqual([217, 119, 6]);
    expect(colourOf(techPage, "FULLY ENCODED (1)")).toEqual([22, 163, 74]);
  });
  it("renders all programs of a college even when every instructor is fully encoded", () => {
    const withDone = [
      ...rows,
      ...cls([true, true, true], { "Teacher Name": "All Done", "College Name": "College of Business", "Section Name": "BSA 1-A", "Subject Name": "Accounting" }),
    ];
    const t = allText(renderVpaaPdf(buildVpaaModel(withDone, NOW)));
    expect(t).toContain("College of Business");
    expect(t).toContain("BSA - Bachelor of Science in Accountancy");
    expect(t).toContain("1. ALL DONE");
    expect(t).not.toContain("Accounting");
  });
  it("starts each program of a college on its own clean page", () => {
    const two = [
      ...cls([false, false, false], { "Teacher Name": "Alpha", "Section Name": "BS IT 1-A", "Subject Name": "Web" }),
      ...cls([true, false, false], { "Teacher Name": "Beta", "Section Name": "BS CpE 1-A", "Subject Name": "Logic" }),
    ];
    const d = renderVpaaPdf(buildVpaaModel(two, NOW));
    const pages = pagesOf(d).slice(1);
    const shared = pages.filter((p) => runs(p).some((r) => r.text.startsWith("BS IT")) && runs(p).some((r) => r.text.startsWith("BS CpE")));
    expect(pages).toHaveLength(2);
    expect(shared).toHaveLength(0);
  });

  describe("on a large multi-program college", () => {
    const programs = Array.from({ length: 14 }, (_, p) => `BS P${String.fromCharCode(65 + p)}`);
    const big = programs.flatMap((prog, p) =>
      Array.from({ length: 22 }, (_, i) => {
        const state: [boolean, boolean, boolean] = i % 3 === 0 ? [true, true, true] : i % 3 === 1 ? [true, false, false] : [false, false, false];
        return cls(state, {
          "Teacher Name": `Teacher ${p}-${i}`,
          "Section Name": `${prog} ${(i % 4) + 1}-A`,
          "Subject Name": `Subject ${p}-${i}`,
        });
      }).flat(),
    );
    const bigDoc = renderVpaaPdf(buildVpaaModel(big, NOW), { letterhead: { dataUrl: TINY_PNG } });
    const bigPages = pagesOf(bigDoc);

    it(`keeps every run between ${SAFE_TOP_MM}mm and ${SAFE_BOTTOM_MM}mm on every page`, () => {
      expect(bigPages.length).toBeGreaterThan(8);
      for (const page of bigPages) {
        for (const r of runs(page)) {
          if (isFooter(r.text)) continue;
          expect(r.yMm, r.text).toBeGreaterThanOrEqual(SAFE_TOP_MM);
          expect(r.yMm, r.text).toBeLessThanOrEqual(SAFE_BOTTOM_MM);
        }
      }
    });
    it("never leaves a program's progress block alone at the bottom of a page", () => {
      for (const page of bigPages.slice(1)) {
        const rs = runs(page).filter((r) => !isFooter(r.text));
        const progress = rs.find((r) => r.text === "EXAMINATION PROGRESS");
        if (!progress) continue;
        const heading = rs.filter((r) => /^(NOT YET|PARTIALLY|FULLY) ENCODED \(/.test(r.text) && r.yMm > progress.yMm);
        expect(heading.length, "a status group starts on the same page").toBeGreaterThan(0);
      }
    });
    it("prints a program band directly above each KPI strip, once per program", () => {
      const kpis = bigPages.flatMap((page) => {
        const rs = runs(page);
        return rs.filter((r) => r.text === "Program Faculty Headcount").map((k) => ({ k, rs }));
      });
      expect(kpis).toHaveLength(programs.length);
      const labels = kpis.map(({ k, rs }) =>
        rs.filter((r) => /^BS P[A-Z]$/.test(r.text) && r.yMm < k.yMm && k.yMm - r.yMm < 12).map((r) => r.text),
      );
      expect(labels.map((l) => l[l.length - 1])).toEqual(programs);
      const t = allText(bigDoc);
      expect(t.filter((x) => x === "EXAMINATION PROGRESS")).toHaveLength(programs.length);
    });
    it("lists the fully encoded names (not their classes) in a compact list", () => {
      const t = allText(bigDoc);
      expect(t).toContain("1. TEACHER 0-0");
      expect(t.filter((x) => /^[0-9]+\. TEACHER 0-/.test(x)).length).toBeGreaterThan(10);
    });
  });

  it("filters the report to Not Yet Encoded faculty across all colleges when statusFilter is set", () => {
    const m = buildVpaaModel(rows, NOW, undefined, undefined, "faculty", "NOT YET ENCODED");
    expect(m.statusFilter).toBe("NOT YET ENCODED");
    expect(m.groups.length).toBeGreaterThan(0);
    for (const g of m.groups) {
      for (const p of g.programs) {
        expect(p.notYet.length).toBeGreaterThan(0);
        expect(p.partial).toEqual([]);
        expect(p.fully).toEqual([]);
      }
    }
    expect(reportFileName("1st Sem, AY 2026-2027", undefined, undefined, "faculty", "NOT YET ENCODED")).toBe(
      "Grade Encoding Status Report - Not Yet Encoded 1st Sem AY-26-27.pdf",
    );
    const t = allText(renderVpaaPdf(m));
    expect(t).toContain("Filtered View: Not Yet Encoded Faculty Only");
    expect(t.some((s) => s.startsWith("PARTIALLY ENCODED ("))).toBe(false);
    expect(t.some((s) => s.startsWith("FULLY ENCODED ("))).toBe(false);
  });
});

describe("renderVpaaPdf: page 1 fit with a full institution (audit regression)", () => {
  const COLLEGES = [
    "College of Business",
    "College of Criminal Justice",
    "College of Technology",
    "College of Liberal Arts Sciences and Education",
    "College of Nursing",
    "College of Law",
    "College of Pharmacy and Medical Technology",
    "College of Hospitality Management",
  ];
  const many = COLLEGES.flatMap((college, ci) =>
    [0, 1, 2].flatMap((i) =>
      cls([i > 0, i > 1, false], {
        "College Name": college,
        "Teacher Name": `Faculty ${ci}-${i}`,
        "Section Name": `SEC${ci} ${i + 1}-A`,
        "Subject Name": `Subject ${ci}-${i}`,
      }),
    ),
  );
  for (const filter of [undefined, "NOT YET ENCODED"] as const) {
    it(`keeps the definitions and both signatures on page 1 with 8 colleges${filter ? " (status-filtered)" : ""}`, () => {
      const doc = renderVpaaPdf(buildVpaaModel(many, NOW, undefined, undefined, "faculty", filter));
      const page1 = runs(pagesOf(doc)[0]);
      const text = page1.map((r) => r.text).join(" ");
      expect(text).toContain("DEFINITIONS");
      expect(text).toContain("Prepared by:");
      expect(text).toContain("Noted by:");
      for (const r of page1) if (!isFooter(r.text)) expect(r.yMm, r.text).toBeLessThanOrEqual(SAFE_BOTTOM_MM);
    });
  }

  it("draws an e-signature image before its label, so an opaque image can never cover the label", () => {
    const doc = renderVpaaPdf(buildVpaaModel(rows, NOW), {
      signatories: normalizeSignatories({
        preparedBy: { name: "A", title: "B", signatureDataUrl: TINY_PNG },
        notedBy: { name: "C", title: "D", signatureDataUrl: TINY_PNG },
      }),
    });
    const page1 = pagesOf(doc)[0];
    const firstImage = page1.search(/\/I\w*\s+Do/);
    expect(firstImage).toBeGreaterThan(-1);
    expect(page1.indexOf("(Prepared by:) Tj")).toBeGreaterThan(firstImage);
    expect(page1.indexOf("(Noted by:) Tj")).toBeGreaterThan(firstImage);
  });
});

describe("renderVpaaPdf: long signatory titles stay inside the safe window (audit regression)", () => {
  it("grows the signature block for a three-line title instead of printing past the bottom", () => {
    const longTitle = "Supervisor, Laboratories & Educational Technology, Office of the Vice President for Academic Affairs and Research";
    const doc = renderVpaaPdf(buildVpaaModel(rows, NOW), {
      signatories: normalizeSignatories({ preparedBy: { name: "A", title: longTitle }, notedBy: { name: "B", title: longTitle } }),
    });
    for (const [i, page] of pagesOf(doc).entries())
      for (const r of runs(page)) if (!isFooter(r.text)) expect(r.yMm, `page ${i + 1}: ${r.text}`).toBeLessThanOrEqual(SAFE_BOTTOM_MM);
  });

  it("keeps 8 long-named colleges + status filter + 3-line titles + e-signatures inside the safe window with images before labels", () => {
    const longTitle = "Supervisor, Laboratories & Educational Technology, Office of the Vice President for Academic Affairs and Research";
    const eightColleges = [
      "College of Arts, Sciences and Education",
      "College of Business, Management and Accountancy",
      "College of Criminal Justice Education",
      "College of Health and Allied Medical Professions",
      "College of Law and Jurisprudence",
      "College of Nursing, Nutrition and Dietetics",
      "College of Pharmacy and Medical Technology",
      "College of Engineering and Architecture Technology",
    ].flatMap((college, ci) =>
      ["Prelim", "Mid Term", "Final"].map((exam) => ({
        Session: "1st Sem, AY 2026-2027",
        "College Name": college,
        "Teacher Name": `FACULTY, TEST ${ci + 1}`,
        "Section Name": `BSIT ${ci + 1}-A`,
        "Subject Name": `SUBJ ${ci + 1}`,
        EXAM: exam,
        Status: "Pending",
        "Status by Program Head": "Pending",
        "Status by Dean": "Pending",
      })),
    );
    const doc = renderVpaaPdf(buildVpaaModel(eightColleges, NOW, undefined, undefined, "faculty", "NOT YET ENCODED"), {
      signatories: normalizeSignatories({
        preparedBy: { name: "PREPARED SIGNATORY", title: longTitle, signatureDataUrl: TINY_PNG },
        notedBy: { name: "NOTED SIGNATORY", title: longTitle, signatureDataUrl: TINY_PNG },
      }),
    });
    const allPages = pagesOf(doc);
    for (const [i, page] of allPages.entries()) {
      for (const r of runs(page)) {
        if (!isFooter(r.text)) {
          expect(r.yMm, `page ${i + 1}: ${r.text}`).toBeLessThanOrEqual(SAFE_BOTTOM_MM);
        }
      }
    }
    const sigPage = allPages.find((p) => p.includes("(Prepared by:) Tj")) ?? "";
    expect(sigPage).not.toBe("");
    const firstImage = sigPage.search(/\/I\w*\s+Do/);
    expect(firstImage).toBeGreaterThan(-1);
    expect(sigPage.indexOf("(Prepared by:) Tj")).toBeGreaterThan(firstImage);
    expect(sigPage.indexOf("(Noted by:) Tj")).toBeGreaterThan(firstImage);
  });
});
