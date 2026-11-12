import { jsPDF } from 'jspdf';
import autoTable, { type CellDef, type RowInput } from 'jspdf-autotable';
import type { FacultyStatus, PeriodState } from '../grade-engine';
import { formatProgramLabel } from '../grade-engine/degree-titles';
import type { FacultyGroup, VpaaModel } from './model';
import { DEFAULT_SIGNATORIES, normalizeSignatories, type ReportSignatories, type SignatoryInfo } from './signatories';

export const UNIVERSITY = 'University of San Agustin, Inc.';
export const ADDRESS = 'General Luna St, Iloilo City Proper, Iloilo City, 5000 Iloilo, Philippines';
export const REPORT_TITLE = 'GRADE ENCODING STATUS REPORT (EXECUTIVE VPAA SUMMARY)';

export const PAGE_W = 210;
export const PAGE_H = 297;
/** Printable window between the letterhead's header block and its footer logos. */
export const SAFE_TOP_MM = 45;
export const SAFE_BOTTOM_MM = 250;
const MX = 16;
const CONTENT_W = PAGE_W - MX * 2;

export { DEFAULT_SIGNATORIES };
export type { ReportSignatories, SignatoryInfo };

/** Completion health: on track >= 90, in progress >= 70, otherwise action required. */
export function progressColor(pct: number): [number, number, number] {
  if (pct >= 90) return [22, 163, 74];
  if (pct >= 70) return [217, 119, 6];
  return [220, 38, 38];
}
const BAR_TRACK: [number, number, number] = [241, 245, 249];

const DEFINITIONS: [string, string][] = [
  [
    'Fully Encoded',
    'Applies when every assigned class has all required examination grades submitted (Prelim, Mid Term and Final; Final only for graduate, thesis and capstone courses).',
  ],
  [
    'Partially Encoded',
    'Applies when at least one examination grade has been submitted, but one or more required grades are still pending.',
  ],
  ['Not Yet Encoded', 'Applies when no examination grade has been submitted for any assigned class.'],
];

const INK: [number, number, number] = [17, 17, 17];
const MUTED: [number, number, number] = [102, 102, 102];
const HAIR: [number, number, number] = [200, 200, 200];
const WASH: [number, number, number] = [243, 243, 243];

const STATUS_LABEL: Record<FacultyStatus, string> = {
  'FULLY ENCODED': 'FULLY ENCODED',
  'PARTIALLY ENCODED': 'PARTIALLY ENCODED',
  'NOT YET ENCODED': 'NOT YET ENCODED',
};

export interface RenderOptions {
  /** Prepared by / Noted by blocks; defaults to DEFAULT_SIGNATORIES. */
  signatories?: ReportSignatories;
  /** Full-page A4 background (PNG or JPEG data URL), stamped behind every page. */
  letterhead?: { dataUrl: string };
}

type WithTable = jsPDF & { lastAutoTable?: { finalY: number } };
const lastY = (doc: jsPDF) => (doc as WithTable).lastAutoTable!.finalY;
const pct = (n: number | null) => (n === null ? 'N/A' : `${n}%`);
const share = (n: number, total: number) => (total === 0 ? '0%' : `${Math.round((n / total) * 100)}%`);
const stateText = (s: PeriodState) => (s === 'SUBMITTED' ? 'Submitted' : s === 'PENDING' ? 'Pending' : 'N/A');

/** Per-document drawing state: which pages already carry the letterhead and what section is open. */
class Ctx {
  private stamped = new Set<number>();
  college: { name: string; startPage: number } | null = null;
  headerPage = 0;

  constructor(
    readonly doc: jsPDF,
    readonly m: VpaaModel,
    readonly letterhead?: { dataUrl: string },
    readonly signatories: ReportSignatories = DEFAULT_SIGNATORIES,
  ) {}

  get page() {
    return this.doc.getCurrentPageInfo().pageNumber;
  }

  /** Called once for every page before anything else is drawn on it (also by autoTable). */
  beginPage() {
    if (this.stamped.has(this.page)) return;
    this.stamped.add(this.page);
    this.stampLetterhead();
    if (this.college && this.page !== this.college.startPage) {
      this.doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...INK);
      this.doc.text(`${this.college.name} (continued)`, MX, SAFE_TOP_MM + 4);
    }
  }

  private stampLetterhead() {
    const { doc } = this;
    if (this.letterhead) {
      const fmt = /^data:image\/jpe?g/i.test(this.letterhead.dataUrl) ? 'JPEG' : 'PNG';
      // One alias: the image data is embedded once and referenced on every page.
      doc.addImage(this.letterhead.dataUrl, fmt, 0, 0, PAGE_W, PAGE_H, 'letterhead', 'FAST');
      return;
    }
    // Stand-in when no image letterhead is available.
    doc.setFont('helvetica', 'bold').setFontSize(15).setTextColor(...INK);
    doc.text(UNIVERSITY, PAGE_W / 2, 20, { align: 'center' });
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...MUTED);
    doc.text(ADDRESS, PAGE_W / 2, 26, { align: 'center' });
    doc.setDrawColor(...HAIR).setLineWidth(0.3);
    doc.line(MX, 32, PAGE_W - MX, 32);
  }

  addPage() {
    this.doc.addPage();
    this.beginPage();
  }
}

const tableBase = (ctx: Ctx) => ({
  theme: 'grid' as const,
  tableWidth: CONTENT_W,
  margin: { left: MX, right: MX, top: SAFE_TOP_MM + 9, bottom: PAGE_H - SAFE_BOTTOM_MM },
  styles: {
    font: 'helvetica',
    fontSize: 7.5,
    textColor: INK,
    lineColor: HAIR,
    lineWidth: 0.15,
    cellPadding: 1.4,
    valign: 'middle' as const,
  },
  headStyles: { fillColor: WASH, textColor: INK, fontStyle: 'bold' as const, fontSize: 7 },
  willDrawPage: () => ctx.beginPage(),
});

function heading(doc: jsPDF, text: string, y: number) {
  doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...INK);
  doc.text(text.toUpperCase(), MX, y);
}

function drawTitle(ctx: Ctx, y: number): number {
  const { doc, m } = ctx;
  doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...MUTED);
  doc.text(`Generated: ${m.generatedAt}`, MX, y);
  doc.setFont('helvetica', 'bold').setFontSize(10.5).setTextColor(...INK);
  doc.text(REPORT_TITLE, PAGE_W / 2, y + 8, { align: 'center' });
  let nextY = y + 13.5;
  if (m.college || m.program) {
    doc.setFont('helvetica', 'bold').setFontSize(9.5).setTextColor(...INK);
    const scope = [m.college, m.program ? formatProgramLabel(m.program) : undefined]
      .filter(Boolean)
      .join(' \u00B7 ');
    for (const line of doc.splitTextToSize(scope, CONTENT_W) as string[]) {
      doc.text(line, PAGE_W / 2, nextY, { align: 'center' });
      nextY += 4.5;
    }
    nextY += 0.5;
  }
  if (m.semester) {
    doc.setFont('helvetica', 'italic').setFontSize(9).setTextColor(...INK);
    doc.text(`Reporting Period: ${m.semester}`, PAGE_W / 2, nextY, { align: 'center' });
    nextY += 5.5;
  }
  if (m.grouping === 'section') {
    doc.setFont('helvetica', 'italic').setFontSize(7.5).setTextColor(...MUTED);
    doc.text('Colleges grouped by teaching section (the college that owns each program)', PAGE_W / 2, nextY, { align: 'center' });
    nextY += 5;
  }
  return Math.max(y + 19, nextY + 0.5);
}

function drawKpis(ctx: Ctx, y: number): number {
  const k = ctx.m.kpis;
  const headLabel = ctx.m.program ? 'Program Faculty Headcount' : ctx.m.college ? 'College Faculty Headcount' : 'Institutional Faculty Headcount';
  autoTable(ctx.doc, {
    ...tableBase(ctx),
    startY: y,
    head: [[headLabel, 'Fully Encoded', 'Partially Encoded', 'Not Yet Encoded']],
    body: [
      [String(k.headcount), String(k.fully), String(k.partial), String(k.notYet)],
      ['unique faculty', share(k.fully, k.headcount), share(k.partial, k.headcount), share(k.notYet, k.headcount)],
    ],
    styles: { ...tableBase(ctx).styles, halign: 'center' },
    didParseCell: (d) => {
      if (d.section === 'body' && d.row.index === 0) {
        d.cell.styles.fontSize = 14;
        d.cell.styles.fontStyle = 'bold';
        d.cell.styles.cellPadding = 2.4;
      }
      if (d.section === 'body' && d.row.index === 1) {
        d.cell.styles.textColor = MUTED;
        d.cell.styles.fontSize = 7;
      }
    },
  });
  return lastY(ctx.doc) + 7;
}

function drawProgress(ctx: Ctx, y: number): number {
  const { doc, m } = ctx;
  heading(doc, 'Overall examination progress', y);
  y += 4.5;
  const items = [
    ['Prelim', m.progress.prelim],
    ['Mid Term', m.progress.midTerm],
    ['Final', m.progress.final],
  ] as const;
  const barX = MX + 22;
  const barW = 84;
  for (const [label, s] of items) {
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...INK);
    doc.text(label, MX, y + 2.3);
    doc.setFillColor(...BAR_TRACK).rect(barX, y, barW, 2.8, 'F');
    if (s.pct) doc.setFillColor(...progressColor(s.pct)).rect(barX, y, (barW * s.pct) / 100, 2.8, 'F');
    doc.text(`${pct(s.pct)}  (${s.submitted} of ${s.total} classes)`, barX + barW + 4, y + 2.3);
    y += 5.8;
  }
  return y + 5;
}

function drawColleges(ctx: Ctx, y: number): number {
  const { doc, m } = ctx;
  heading(doc, 'College summary', y);
  const num = { halign: 'right' as const };
  const total: RowInput = [
    'Institution (unique faculty)',
    m.kpis.headcount,
    m.kpis.fully,
    m.kpis.partial,
    m.kpis.notYet,
    pct(m.progress.prelim.pct),
    pct(m.progress.midTerm.pct),
    pct(m.progress.final.pct),
  ].map((content) => ({ content, styles: { fontStyle: 'bold', fillColor: WASH } }) as CellDef);
  const rows: RowInput[] = m.colleges.map((c) => [
    c.college,
    c.total,
    c.fully,
    c.partial,
    c.notYet,
    pct(c.prelimPct),
    pct(c.midTermPct),
    pct(c.finalPct),
  ]);
  if (!m.college) rows.push(total);
  autoTable(doc, {
    ...tableBase(ctx),
    startY: y + 2,
    head: [['College', 'Faculty', 'Fully', 'Partial', 'Not Yet', 'Prelim %', 'Mid Term %', 'Final %']],
    body: rows,
    columnStyles: {
      0: { cellWidth: 62 },
      1: { ...num, cellWidth: 16 },
      2: { ...num, cellWidth: 16 },
      3: { ...num, cellWidth: 16 },
      4: { ...num, cellWidth: 16 },
      5: { ...num, cellWidth: 17 },
      6: { ...num, cellWidth: 18 },
      7: { ...num, cellWidth: 17 },
    },
    didParseCell: (d) => {
      if (d.section === 'head' && d.column.index > 0) d.cell.styles.halign = 'right';
    },
  });
  let end = lastY(doc) + 3;
  if (m.excludedPlaceholderRows > 0) {
    doc.setFont('helvetica', 'italic').setFontSize(7).setTextColor(...MUTED);
    doc.text(
      `Note: ${m.excludedPlaceholderRows} rows listing "TO BE ANNOUNCED" as the instructor were excluded from all counts.`,
      MX,
      end + 1,
    );
    end += 5;
  }
  return end;
}

const DEF_TERM_W = 30;
const defLines = (doc: jsPDF, text: string) => {
  doc.setFont('helvetica', 'normal').setFontSize(7.5);
  return doc.splitTextToSize(text, CONTENT_W - 6 - DEF_TERM_W) as string[];
};

function definitionsHeight(doc: jsPDF): number {
  return 3 + 4.5 + DEFINITIONS.reduce((h, [, text]) => h + defLines(doc, text).length * 3.2 + 1.8, 0) + 1;
}

function drawDefinitions(doc: jsPDF, y: number): number {
  const h = definitionsHeight(doc);
  doc.setDrawColor(...HAIR).setLineWidth(0.3);
  doc.rect(MX, y, CONTENT_W, h);
  doc.setFont('helvetica', 'bold').setFontSize(7.5).setTextColor(...INK);
  doc.text('DEFINITIONS', MX + 3, y + 5);
  let cy = y + 9.5;
  for (const [term, text] of DEFINITIONS) {
    doc.setFont('helvetica', 'bold').setFontSize(7.5).setTextColor(...INK);
    doc.text(term, MX + 3, cy);
    doc.setFont('helvetica', 'normal').setTextColor(...INK);
    for (const line of defLines(doc, text)) {
      doc.text(line, MX + 3 + DEF_TERM_W, cy);
      cy += 3.2;
    }
    cy += 1.8;
  }
  return y + h;
}

const SIG_H = 30;

function drawSignatures(doc: jsPDF, y: number, sig: ReportSignatories) {
  const cols = [
    { x: MX, label: 'Prepared by:', who: sig.preparedBy, w: 80 },
    { x: 110, label: 'Noted by:', who: sig.notedBy, w: 84 },
  ];
  for (const c of cols) {
    doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...INK);
    doc.text(c.label, c.x, y);
    doc.setDrawColor(...INK).setLineWidth(0.2);
    doc.line(c.x, y + 13, c.x + c.w - 8, y + 13);
    doc.setFont('helvetica', 'bold').setFontSize(9);
    doc.text(c.who.name, c.x, y + 17.5);
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...INK);
    let ty = y + 22;
    for (const line of doc.splitTextToSize(c.who.title, c.w) as string[]) {
      doc.text(line, c.x, ty);
      ty += 3.6;
    }
  }
}

function drawPage1(ctx: Ctx) {
  const { doc } = ctx;
  let y = drawTitle(ctx, SAFE_TOP_MM + 4);
  y = drawKpis(ctx, y);
  y = drawProgress(ctx, y);
  y = drawColleges(ctx, y);

  const sigTop = SAFE_BOTTOM_MM - SIG_H;
  const defH = definitionsHeight(doc);
  if (y + 2 + defH + 4 <= sigTop) {
    drawDefinitions(doc, y + 2);
    drawSignatures(doc, sigTop, ctx.signatories); // pinned to the bottom of the printable area
  } else {
    // Many colleges: definitions and signatures continue on the next page, still inside the safe window.
    ctx.addPage();
    const end = drawDefinitions(doc, SAFE_TOP_MM + 4);
    drawSignatures(doc, Math.min(sigTop, end + 8), ctx.signatories);
  }
}

const COLS = ['Program', 'Subject', 'Section', 'Prelim', 'Mid Term', 'Final', 'Outstanding Period'];
const COL_W = [18, 52, 23, 17, 17, 17, 34];
const LINE_MM = 3.05;
const PAD_MM = 1.4;

function rowHeight(doc: jsPDF, c: FacultyGroup['classes'][number]): number {
  doc.setFont('helvetica', 'normal').setFontSize(7.5);
  const lines = Math.max(
    (doc.splitTextToSize(c.subject, COL_W[1] - PAD_MM * 2) as string[]).length,
    (doc.splitTextToSize(c.outstanding, COL_W[6] - PAD_MM * 2) as string[]).length,
    1,
  );
  return lines * LINE_MM + PAD_MM * 2;
}

/** One instructor: a single header bar, then every outstanding class nested beneath it. */
function placeFaculty(ctx: Ctx, summaryLine: string | null, f: FacultyGroup, y: number, no: number): number {
  const { doc } = ctx;
  const BAR_H = 6.5;
  let progH = 0;
  if (summaryLine) {
    doc.setFont('helvetica', 'bold').setFontSize(7.5);
    const lines = (doc.splitTextToSize(summaryLine, CONTENT_W - PAD_MM * 2) as string[]).length;
    progH = Math.max(6, lines * LINE_MM + PAD_MM * 2);
  }
  const rowsH = f.classes.map((c) => rowHeight(doc, c));
  const total = progH + BAR_H + rowsH.reduce((a, b) => a + b, 0);
  const minFit = progH + BAR_H + rowsH[0] + 6;
  const room = SAFE_BOTTOM_MM - y;
  const tall = total > 100;

  // Keep the block together; only a very long block may split, and then never orphan its header bar.
  if (total + 6 > room && (!tall || minFit > room)) {
    ctx.addPage();
    y = SAFE_TOP_MM + 9;
  }

  const needHead = ctx.headerPage !== ctx.page || tall;
  const body: RowInput[] = [];
  if (summaryLine) {
    body.push([
      { content: summaryLine, colSpan: 7, styles: { fontStyle: 'bold', fillColor: [255, 255, 255], minCellHeight: 6 } },
    ]);
  }
  const barIdx = body.length;
  body.push([{ content: '', colSpan: 7, styles: { fillColor: WASH, minCellHeight: BAR_H } }]);
  for (const c of f.classes) {
    const st = (s: PeriodState): CellDef => ({
      content: stateText(s),
      styles: s === 'N/A' ? { textColor: MUTED } : s === 'PENDING' ? { fontStyle: 'bold' } : { textColor: MUTED },
    });
    body.push([c.program, c.subject, c.section, st(c.prelim), st(c.midTerm), st(c.final), c.outstanding]);
  }

  autoTable(doc, {
    ...tableBase(ctx),
    startY: y,
    head: needHead ? [COLS] : undefined,
    showHead: needHead ? 'everyPage' : 'never',
    body,
    rowPageBreak: 'avoid',
    columnStyles: Object.fromEntries(COL_W.map((w, i) => [i, { cellWidth: w }])),
    didDrawCell: (d) => {
      if (d.section !== 'body' || d.row.index !== barIdx || d.column.index !== 0) return;
      const { x, y: cy, height } = d.cell;
      const base = cy + height / 2 + 1;
      doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...INK);
      const who = `${no}. ${f.teacher}`;
      doc.text(who, x + 2, base);
      let cx = x + 2 + doc.getTextWidth(who) + 2.5;
      doc.setFont('helvetica', 'normal');
      doc.text('-', cx, base);
      cx += doc.getTextWidth('-') + 2.5;
      const label = STATUS_LABEL[f.status];
      doc.setFont('helvetica', 'bold').setFontSize(6.5);
      const w = doc.getTextWidth(label) + 3.6;
      doc.setDrawColor(110, 110, 110).setLineWidth(0.2);
      doc.roundedRect(cx, cy + height / 2 - 2, w, 4, 0.9, 0.9, 'S');
      doc.text(label, cx + 1.8, base - 0.2);
      cx += w + 2.5;
      doc.setFont('helvetica', 'normal').setFontSize(8);
      doc.text('-', cx, base);
      cx += doc.getTextWidth('-') + 2.5;
      const n = f.classes.length;
      doc.setFontSize(7.5).setTextColor(...MUTED);
      doc.text(`${n} ${n === 1 ? 'class' : 'classes'} pending`, cx, base);
    },
  });
  if (needHead) ctx.headerPage = ctx.page;
  return lastY(doc) + 2.5;
}

function drawDetail(ctx: Ctx) {
  const { doc, m } = ctx;
  for (const g of m.groups) {
    doc.addPage();
    ctx.college = { name: g.college, startPage: ctx.page };
    ctx.beginPage();
    let y = SAFE_TOP_MM + 5;
    doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(...INK);
    doc.text(g.college, MX, y);
    doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...MUTED);
    doc.text('Outstanding faculty: Partially Encoded and Not Yet Encoded', MX, y + 5);
    y += 11;

    let no = 0; // faculty number restarts at 1 for every college and runs on across its programs
    for (const p of g.programs) {
      const s = p.summary;
      const line =
        `${formatProgramLabel(s.program)}  |  ${s.total} faculty: ${s.counts['FULLY ENCODED']} fully, ` +
        `${s.counts['PARTIALLY ENCODED']} partial, ${s.counts['NOT YET ENCODED']} not yet  |  ` +
        `Prelim ${pct(s.prelimPct)}, Mid Term ${pct(s.midTermPct)}, Final ${pct(s.finalPct)}`;
      p.faculty.forEach((f, i) => {
        y = placeFaculty(ctx, i === 0 ? line : null, f, y, ++no);
      });
    }
  }
  ctx.college = null;
}

function drawFooters(ctx: Ctx) {
  const { doc, m } = ctx;
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(...MUTED);
    doc.text(`${m.semester ? m.semester + '  |  ' : ''}Generated ${m.generatedAt}`, MX, SAFE_BOTTOM_MM + 12);
    doc.text(`Page ${i} of ${total}`, PAGE_W - MX, SAFE_BOTTOM_MM + 12, { align: 'right' });
  }
}

/** The finished report as a PDF Blob, for a preview object URL or a file download. */
export function renderVpaaPdfBlob(m: VpaaModel, options: RenderOptions = {}): Blob {
  return renderVpaaPdf(m, options).output('blob');
}

/** Draw the VPAA executive report (A4 portrait). Runs entirely in the browser. */
export function renderVpaaPdf(m: VpaaModel, options: RenderOptions = {}): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  doc.setProperties({
    title: `${REPORT_TITLE}${m.college ? ' - ' + m.college : ''}${m.semester ? ' - ' + m.semester : ''}`,
    subject: UNIVERSITY,
    creator: 'EdTech Tools',
  });
  const ctx = new Ctx(doc, m, options.letterhead, normalizeSignatories(options.signatories));
  ctx.beginPage();
  drawPage1(ctx);
  drawDetail(ctx);
  drawFooters(ctx);
  return doc;
}
