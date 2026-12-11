import { jsPDF } from 'jspdf';
import autoTable, { type CellDef, type RowInput } from 'jspdf-autotable';
import type { ApprovalCounts, FacultyStatus, PeriodState } from '../grade-engine';
import { formatProgramLabel } from '../grade-engine/degree-titles';
import type { FacultyGroup, ProgramSection, VpaaModel } from './model';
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

type RGB = [number, number, number];
const GREEN: RGB = [22, 163, 74];
const AMBER: RGB = [217, 119, 6];
const RED: RGB = [220, 38, 38];

/** Completion health: on track >= 90, in progress >= 70, otherwise action required. */
export function progressColor(pct: number): RGB {
  if (pct >= 90) return GREEN;
  if (pct >= 70) return AMBER;
  return RED;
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
  ['Done (Completed)', 'Exam grades submitted and approved by both the Program Head (Academic Supervisor) and the Dean.'],
  ['@ Dean', 'Exam grades approved by the Program Head and awaiting final approval by the Dean.'],
  ['@ Prog.Hd', 'Exam grades submitted by faculty and awaiting review by the Program Head (Academic Supervisor).'],
];

const INK: [number, number, number] = [17, 17, 17];
const MUTED: [number, number, number] = [102, 102, 102];
const HAIR: [number, number, number] = [200, 200, 200];
const WASH: [number, number, number] = [243, 243, 243];

const STATUS_COLOR: Record<FacultyStatus, RGB> = {
  'FULLY ENCODED': GREEN,
  'PARTIALLY ENCODED': AMBER,
  'NOT YET ENCODED': RED,
};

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
  if (m.statusFilter) {
    const label =
      m.statusFilter === 'NOT YET ENCODED'
        ? 'Not Yet Encoded Faculty Only'
        : m.statusFilter === 'PARTIALLY ENCODED'
          ? 'Partially Encoded Faculty Only'
          : 'Fully Encoded Faculty Only';
    doc.setFont('helvetica', 'bold').setFontSize(8.5).setTextColor(...STATUS_COLOR[m.statusFilter]);
    doc.text(`Filtered View: ${label}`, PAGE_W / 2, nextY, { align: 'center' });
    doc.setTextColor(...INK);
    nextY += 4;
  }
  if (m.grouping === 'section') {
    doc.setFont('helvetica', 'italic').setFontSize(7.5).setTextColor(...MUTED);
    doc.text('Colleges grouped by teaching section (the college that owns each program)', PAGE_W / 2, nextY, { align: 'center' });
    nextY += 5;
  }
  return Math.max(y + 19, nextY + 0.5);
}

interface Kpi {
  headcount: number;
  fully: number;
  partial: number;
  notYet: number;
}

/** The 4-column headcount box. Page 1 and every program section share this exact drawing. */
function drawKpis(ctx: Ctx, y: number, k: Kpi, headLabel: string, gap = 7): number {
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
  return lastY(ctx.doc) + gap;
}

/** Heading plus one horizontal bar per exam period. Shared by page 1 and every program section. */
function drawProgress(ctx: Ctx, y: number, progress: VpaaModel['progress'], title: string, gap = 5, rowStep = 5.8): number {
  const { doc } = ctx;
  heading(doc, title, y);
  y += 4.2;
  const items = [
    ['Prelim', progress.prelim],
    ['Mid Term', progress.midTerm],
    ['Final', progress.final],
  ] as const;
  const barX = MX + 22;
  const barW = 84;
  for (const [label, s] of items) {
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...INK);
    doc.text(label, MX, y + 2.3);
    doc.setFillColor(...BAR_TRACK).rect(barX, y, barW, 2.8, 'F');
    if (s.pct) doc.setFillColor(...progressColor(s.pct)).rect(barX, y, (barW * s.pct) / 100, 2.8, 'F');
    doc.text(`${pct(s.pct)}  (${s.submitted} of ${s.total} classes)`, barX + barW + 4, y + 2.3);
    y += rowStep;
  }
  return y + gap;
}

/** Compact 1-line approval pipeline summary strip (Completed / Submitted to Dean / Submitted to Program Head / Pending). */
function drawApprovalStrip(doc: jsPDF, y: number, a: ApprovalCounts, gap = 3): number {
  const h = 4.4;
  doc.setFillColor(...WASH).rect(MX, y, CONTENT_W, h, 'F');
  doc.setDrawColor(...HAIR).setLineWidth(0.15).rect(MX, y, CONTENT_W, h, 'S');
  doc.setFont('helvetica', 'bold').setFontSize(6.8).setTextColor(...INK);
  doc.text('APPROVAL PIPELINE:', MX + 2.5, y + 3.1);
  const text = `${a.completed} Completed  |  ${a.submittedToDean} Submitted to Dean  |  ${a.submittedToProgramHead} Submitted to Program Head  |  ${a.pending} Not Yet Submitted`;
  doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(...INK);
  doc.text(text, MX + 34, y + 3.1);
  return y + h + gap;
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
    m.approvals.completed,
    m.approvals.submittedToDean,
    m.approvals.submittedToProgramHead,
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
    c.approvals.completed,
    c.approvals.submittedToDean,
    c.approvals.submittedToProgramHead,
  ]);
  if (!m.college) rows.push(total);
  autoTable(doc, {
    ...tableBase(ctx),
    startY: y + 2,
    head: [['College', 'Fac', 'Fully', 'Part', 'Not Yet', 'Pre %', 'Mid %', 'Fin %', 'Done', '@ Dean', '@ Prog.Hd']],
    body: rows,
    // Page 1 must also hold the definitions and signatures, so its summary rows are a little tighter.
    styles: { ...tableBase(ctx).styles, cellPadding: { top: 0.95, bottom: 0.95, left: 1.4, right: 1.4 } },
    columnStyles: {
      0: { cellWidth: 58 },
      1: { ...num, cellWidth: 10 },
      2: { ...num, cellWidth: 10 },
      3: { ...num, cellWidth: 10 },
      4: { ...num, cellWidth: 12 },
      5: { ...num, cellWidth: 11 },
      6: { ...num, cellWidth: 11 },
      7: { ...num, cellWidth: 11 },
      8: { ...num, cellWidth: 11 },
      9: { ...num, cellWidth: 13 },
      10: { ...num, cellWidth: 21 },
    },
    didParseCell: (d) => {
      if (d.section === 'head' && d.column.index > 0) d.cell.styles.halign = 'right';
    },
  });
  let end = lastY(doc) + 2;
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
const DEF_LINE_H = 3.1;
const DEF_GAP = 1.3;
const defLines = (doc: jsPDF, text: string) => {
  doc.setFont('helvetica', 'normal').setFontSize(7.5);
  return doc.splitTextToSize(text, CONTENT_W - 6 - DEF_TERM_W) as string[];
};

function definitionsHeight(doc: jsPDF): number {
  return 3 + 4.5 + DEFINITIONS.reduce((h, [, text]) => h + defLines(doc, text).length * DEF_LINE_H + DEF_GAP, 0) + 1;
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
      cy += DEF_LINE_H;
    }
    cy += DEF_GAP;
  }
  return y + h;
}

const SIG_TITLE_W = { preparedBy: 80, notedBy: 84 } as const;

/** Label at +0, line at +13, name at +17.5, title lines from +22 every 3.6mm: the block grows with long titles. */
function signaturesHeight(doc: jsPDF, sig: ReportSignatories): number {
  doc.setFont('helvetica', 'normal').setFontSize(8);
  const lines = Math.max(
    (doc.splitTextToSize(sig.preparedBy.title, SIG_TITLE_W.preparedBy) as string[]).length,
    (doc.splitTextToSize(sig.notedBy.title, SIG_TITLE_W.notedBy) as string[]).length,
    1,
  );
  return 22 + (lines - 1) * 3.6 + 0.6;
}

function drawSignatures(doc: jsPDF, y: number, sig: ReportSignatories) {
  const cols = [
    { x: MX, label: 'Prepared by:', who: sig.preparedBy, w: SIG_TITLE_W.preparedBy },
    { x: 110, label: 'Noted by:', who: sig.notedBy, w: SIG_TITLE_W.notedBy },
  ];
  for (const c of cols) {
    // The e-signature is drawn FIRST, in a box that starts below the label (480x126 aspect, 49mm x 12.9mm,
    // resting just over the line). The label and line are drawn after it, so even an opaque image can't hide them.
    if (c.who.signatureDataUrl) {
      try {
        const format = /^data:image\/jpe?g/.test(c.who.signatureDataUrl) ? 'JPEG' : 'PNG';
        doc.addImage(c.who.signatureDataUrl, format, c.x + 4, y + 0.8, 49, 12.9, undefined, 'FAST');
      } catch {
        // Ignore malformed image data so PDF generation never fails.
      }
    }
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
  const headLabel = ctx.m.program
    ? 'Program Faculty Headcount'
    : ctx.m.college
      ? 'College Faculty Headcount'
      : 'Institutional Faculty Headcount';
  y = drawKpis(ctx, y, ctx.m.kpis, headLabel, 3.5);
  y = drawProgress(ctx, y, ctx.m.progress, 'Overall examination progress', 2, 5.0);
  y = drawApprovalStrip(doc, y, ctx.m.approvals, 3);
  y = drawColleges(ctx, y);

  const sigTop = SAFE_BOTTOM_MM - signaturesHeight(doc, ctx.signatories);
  const defH = definitionsHeight(doc);
  if (y + 2 + defH + 4 <= sigTop) {
    drawDefinitions(doc, y + 2);
    drawSignatures(doc, sigTop, ctx.signatories); // pinned to the bottom of the printable area
  } else if (y + 4 <= sigTop) {
    // Many colleges: page 1 still ends signed; only the definitions box continues at the top of the next page.
    drawSignatures(doc, sigTop, ctx.signatories);
    ctx.addPage();
    drawDefinitions(doc, SAFE_TOP_MM + 4);
  } else {
    // The summary itself fills page 1: definitions and signatures continue on the next page, inside the safe window.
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

const BAR_H = 6.5;
const TIER_HEAD_H = 7.5;
const FIRST_BLOCK_MIN = 22; // header bar + one class row + breathing room
const PROGRAM_GAP = 4;
// Approximate height of a one-line program band + KPI box + progress bars (about 59-61 mm when rendered).
// It only decides when to start a new page; the keep-with-next margin below absorbs the 3-5 mm of slack,
// and the layout tests assert that nothing is ever drawn past SAFE_BOTTOM_MM.
const PROGRAM_BODY_H = 54;

/** Room a faculty block needs before it may start on this page (mirrors the split rule in placeFaculty). */
function facultyNeed(doc: jsPDF, f: FacultyGroup): number {
  const rowsH = f.classes.map((c) => rowHeight(doc, c));
  const total = BAR_H + rowsH.reduce((a, b) => a + b, 0);
  const minFit = BAR_H + (rowsH[0] ?? 0) + 6;
  return total > 100 ? minFit : total + 6;
}

/** Start a new page unless `need` mm fit above the printable bottom. Returns the y to draw at. */
function ensureRoom(ctx: Ctx, y: number, need: number): number {
  if (SAFE_BOTTOM_MM - y >= need) return y;
  ctx.addPage();
  return SAFE_TOP_MM + 9;
}

/** One instructor: a single numbered header bar, then every pending class nested beneath it. */
function placeFaculty(ctx: Ctx, f: FacultyGroup, y: number, no: number): number {
  const { doc } = ctx;
  const rowsH = f.classes.map((c) => rowHeight(doc, c));
  const total = BAR_H + rowsH.reduce((a, b) => a + b, 0);
  const minFit = BAR_H + (rowsH[0] ?? 0) + 6;
  const room = SAFE_BOTTOM_MM - y;
  const tall = total > 100;

  // Keep the block together; only a very long block may split, and then never orphan its header bar.
  if (total + 6 > room && (!tall || minFit > room)) {
    ctx.addPage();
    y = SAFE_TOP_MM + 9;
  }

  const needHead = ctx.headerPage !== ctx.page || tall;
  const body: RowInput[] = [];
  body.push([{ content: '', colSpan: 7, styles: { fillColor: WASH, minCellHeight: BAR_H } }]);
  for (const c of f.classes) {
    const st = (s: PeriodState): CellDef => ({
      content: stateText(s),
      styles: s === 'N/A' ? { textColor: MUTED } : s === 'PENDING' ? { fontStyle: 'bold' } : { textColor: MUTED },
    });
    body.push([c.program, c.subject, c.section, st(c.prelim), st(c.midTerm), st(c.final), c.outstanding]);
  }
  const color = STATUS_COLOR[f.status];

  autoTable(doc, {
    ...tableBase(ctx),
    startY: y,
    head: needHead ? [COLS] : undefined,
    showHead: needHead ? 'everyPage' : 'never',
    body,
    rowPageBreak: 'avoid',
    columnStyles: Object.fromEntries(COL_W.map((w, i) => [i, { cellWidth: w }])),
    didDrawCell: (d) => {
      if (d.section !== 'body' || d.row.index !== 0 || d.column.index !== 0) return;
      const { x, y: cy, height } = d.cell;
      const base = cy + height / 2 + 1;
      doc.setFillColor(...color).rect(x, cy, 1.6, height, 'F'); // status colour stripe
      doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...INK);
      const who = `${no}. ${f.teacher}`;
      doc.text(who, x + 3.6, base);
      let cx = x + 3.6 + doc.getTextWidth(who) + 2.5;
      doc.setFont('helvetica', 'normal');
      doc.text('-', cx, base);
      cx += doc.getTextWidth('-') + 2.5;
      const label = STATUS_LABEL[f.status];
      doc.setFont('helvetica', 'bold').setFontSize(6.5).setTextColor(...color);
      const w = doc.getTextWidth(label) + 3.6;
      doc.setDrawColor(...color).setLineWidth(0.25);
      doc.roundedRect(cx, cy + height / 2 - 2, w, 4, 0.9, 0.9, 'S');
      doc.text(label, cx + 1.8, base - 0.2);
      cx += w + 2.5;
      doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...INK);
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

/** Coloured group heading: "NOT YET ENCODED (3)" over a rule in the same colour. */
function drawTierHeading(doc: jsPDF, y: number, text: string, color: RGB): number {
  doc.setFillColor(...color).rect(MX, y + 0.9, 2.4, 2.4, 'F');
  doc.setFont('helvetica', 'bold').setFontSize(8.5).setTextColor(...color);
  doc.text(text, MX + 4.2, y + 3.2);
  doc.setDrawColor(...color).setLineWidth(0.45);
  doc.line(MX, y + 4.8, PAGE_W - MX, y + 4.8);
  doc.setTextColor(...INK);
  return y + TIER_HEAD_H;
}

/** Not Yet / Partially encoded: heading, then each instructor's numbered header bar and pending classes. */
function drawFacultyTier(ctx: Ctx, y: number, status: FacultyStatus, list: FacultyGroup[]): number {
  if (list.length === 0) return y;
  y = ensureRoom(ctx, y, TIER_HEAD_H + facultyNeed(ctx.doc, list[0]));
  y = drawTierHeading(ctx.doc, y, `${STATUS_LABEL[status]} (${list.length})`, STATUS_COLOR[status]);
  list.forEach((f, i) => {
    y = placeFaculty(ctx, f, y, i + 1);
  });
  return y + 1;
}

const NAME_ROW_H = 4.2;
const NAME_COL_W = CONTENT_W / 2;

function fitName(doc: jsPDF, text: string, maxW: number): string {
  if (doc.getTextWidth(text) <= maxW) return text;
  let t = text;
  while (t.length > 1 && doc.getTextWidth(t + '...') > maxW) t = t.slice(0, -1);
  return t + '...';
}

/** Fully encoded: instructor names only, numbered, in two columns that read top to bottom. */
function drawFullyList(ctx: Ctx, y: number, names: string[]): number {
  if (names.length === 0) return y;
  const { doc } = ctx;
  let done = 0;
  while (done < names.length) {
    const left = names.length - done;
    y = ensureRoom(ctx, y, TIER_HEAD_H + Math.min(2, Math.ceil(left / 2)) * NAME_ROW_H + 2);
    const label =
      done === 0 ? `${STATUS_LABEL['FULLY ENCODED']} (${names.length})` : `${STATUS_LABEL['FULLY ENCODED']} (continued)`;
    y = drawTierHeading(doc, y, label, GREEN);
    const rowsAvail = Math.floor((SAFE_BOTTOM_MM - y - 1) / NAME_ROW_H);
    const take = Math.min(left, rowsAvail * 2);
    const rows = Math.ceil(take / 2);
    doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...INK);
    for (let k = 0; k < take; k++) {
      const col = Math.floor(k / rows);
      const row = k % rows;
      const text = fitName(doc, `${done + k + 1}. ${names[done + k]}`, NAME_COL_W - 4);
      doc.text(text, MX + 1.5 + col * NAME_COL_W, y + row * NAME_ROW_H + 3.2);
    }
    y += rows * NAME_ROW_H + 2;
    done += take;
  }
  return y;
}

/** Program band: a tinted block with a dark edge and the full program label. */
function drawProgramBand(ctx: Ctx, y: number, label: string): number {
  const { doc } = ctx;
  doc.setFont('helvetica', 'bold').setFontSize(9.5);
  const lines = doc.splitTextToSize(label, CONTENT_W - 8) as string[];
  const h = lines.length * 4.4 + 3.4;
  doc.setFillColor(...WASH).rect(MX, y, CONTENT_W, h, 'F');
  doc.setFillColor(...INK).rect(MX, y, 1.6, h, 'F');
  doc.setTextColor(...INK);
  lines.forEach((line, i) => doc.text(line, MX + 5, y + 4.6 + i * 4.4));
  return y + h + 3;
}

function drawProgramIntro(ctx: Ctx, p: ProgramSection, y: number): number {
  const s = p.summary;
  y = drawProgramBand(ctx, y, formatProgramLabel(s.program));
  y = drawKpis(
    ctx,
    y,
    { headcount: s.total, fully: s.counts['FULLY ENCODED'], partial: s.counts['PARTIALLY ENCODED'], notYet: s.counts['NOT YET ENCODED'] },
    'Program Faculty Headcount',
    3.5,
  );
  y = drawProgress(ctx, y, p.progress, 'Examination progress', 0.8, 5.1);
  return drawApprovalStrip(ctx.doc, y, s.approvals, 1.5);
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
    const detailSub =
      m.statusFilter === 'NOT YET ENCODED'
        ? 'Filtered by status: Not Yet Encoded faculty only'
        : m.statusFilter === 'PARTIALLY ENCODED'
          ? 'Filtered by status: Partially Encoded faculty only'
          : m.statusFilter === 'FULLY ENCODED'
            ? 'Filtered by status: Fully Encoded faculty only'
            : 'Faculty status by program: Not Yet Encoded, Partially Encoded and Fully Encoded';
    doc.text(detailSub, MX, y + 5);
    y += 11;

    g.programs.forEach((p, i) => {
      // Programs flow on; start a new page only when the header, KPI box and bars (plus the start of
      // the first status group, so they are never left alone at the bottom) do not fit.
      const bandLines = (doc.splitTextToSize(formatProgramLabel(p.summary.program), CONTENT_W - 8) as string[]).length;
      const need = bandLines * 4.4 + 3.4 + PROGRAM_BODY_H + TIER_HEAD_H + FIRST_BLOCK_MIN;
      if (SAFE_BOTTOM_MM - y < need) {
        ctx.addPage();
        y = SAFE_TOP_MM + 9;
      } else if (i > 0) {
        y += PROGRAM_GAP;
      }
      y = drawProgramIntro(ctx, p, y);
      y = drawFacultyTier(ctx, y, 'NOT YET ENCODED', p.notYet);
      y = drawFacultyTier(ctx, y, 'PARTIALLY ENCODED', p.partial);
      y = drawFullyList(ctx, y, p.fully);
    });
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
