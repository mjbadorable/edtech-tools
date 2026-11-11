import { jsPDF } from 'jspdf';
import autoTable, { type CellDef, type RowInput } from 'jspdf-autotable';
import type { PeriodState } from '../grade-engine';
import type { VpaaModel } from './model';

export const UNIVERSITY = 'University of San Agustin, Inc.';
export const ADDRESS = 'General Luna St, Iloilo City Proper, Iloilo City, 5000 Iloilo, Philippines';
export const REPORT_TITLE = 'GRADE ENCODING STATUS REPORT (EXECUTIVE VPAA SUMMARY)';

const MARGIN = { left: 40, right: 40, top: 54, bottom: 46 };
const INK: [number, number, number] = [17, 17, 17];
const MUTED: [number, number, number] = [102, 102, 102];
const HAIRLINE: [number, number, number] = [205, 205, 205];
const WASH: [number, number, number] = [245, 245, 245];

type WithTable = jsPDF & { lastAutoTable?: { finalY: number } };

const pct = (n: number | null) => (n === null ? 'N/A' : `${n}%`);
const share = (n: number, total: number) => (total === 0 ? '0%' : `${Math.round((n / total) * 100)}%`);
const stateLabel = (s: PeriodState) => (s === 'SUBMITTED' ? 'Submitted' : s === 'PENDING' ? 'Pending' : 'N/A');

const baseTable = {
  theme: 'grid' as const,
  margin: MARGIN,
  styles: { font: 'helvetica', fontSize: 8, textColor: INK, lineColor: HAIRLINE, lineWidth: 0.4, cellPadding: 4, valign: 'middle' as const },
  headStyles: { fillColor: WASH, textColor: INK, fontStyle: 'bold' as const, fontSize: 7.5 },
  alternateRowStyles: { fillColor: [255, 255, 255] as [number, number, number] },
};

/** Placeholder crest (neutral vector mark). Replace with the official seal artwork when supplied. */
function drawCrestPlaceholder(doc: jsPDF, x: number, y: number, size: number) {
  doc.setDrawColor(...INK).setLineWidth(1);
  doc.circle(x + size / 2, y + size / 2, size / 2, 'S');
  doc.setLineWidth(0.4);
  doc.circle(x + size / 2, y + size / 2, size / 2 - 4, 'S');
  doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...INK);
  doc.text('USA', x + size / 2, y + size / 2 + 3.5, { align: 'center' });
}

function sectionHeading(doc: jsPDF, text: string, y: number) {
  doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...INK);
  doc.text(text.toUpperCase(), MARGIN.left, y);
  return y + 6;
}

function drawLetterhead(doc: jsPDF, m: VpaaModel): number {
  const crest = 46;
  drawCrestPlaceholder(doc, MARGIN.left, 36, crest);
  doc.setFont('helvetica', 'bold').setFontSize(16).setTextColor(...INK);
  doc.text(UNIVERSITY, MARGIN.left + crest + 14, 56);
  doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...MUTED);
  doc.text(ADDRESS, MARGIN.left + crest + 14, 71);

  const width = doc.internal.pageSize.getWidth();
  doc.setDrawColor(...HAIRLINE).setLineWidth(0.6);
  doc.line(MARGIN.left, 92, width - MARGIN.right, 92);

  doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(...INK);
  doc.text(REPORT_TITLE, MARGIN.left, 112);
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...MUTED);
  if (m.semester) doc.text(m.semester, MARGIN.left, 127);
  doc.text(`Generated: ${m.generatedAt}`, width - MARGIN.right, 127, { align: 'right' });
  return 142;
}

function drawSummary(doc: jsPDF, m: VpaaModel, startY: number): number {
  const k = m.kpis;
  let y = sectionHeading(doc, 'Executive summary', startY + 8);
  autoTable(doc, {
    ...baseTable,
    startY: y,
    head: [['Institutional Faculty Headcount', 'Fully Encoded', 'Partially Encoded', 'Not Yet Encoded']],
    body: [
      [String(k.headcount), String(k.fully), String(k.partial), String(k.notYet)],
      ['unique faculty', share(k.fully, k.headcount), share(k.partial, k.headcount), share(k.notYet, k.headcount)],
    ],
    styles: { ...baseTable.styles, halign: 'center' },
    didParseCell: (d) => {
      if (d.section === 'body' && d.row.index === 0) {
        d.cell.styles.fontSize = 15;
        d.cell.styles.fontStyle = 'bold';
        d.cell.styles.cellPadding = 7;
      }
      if (d.section === 'body' && d.row.index === 1) {
        d.cell.styles.textColor = MUTED;
        d.cell.styles.fontSize = 7.5;
      }
    },
  });
  y = (doc as WithTable).lastAutoTable!.finalY + 16;

  y = sectionHeading(doc, 'Overall examination progress', y);
  const p = m.progress;
  const cell = (s: { submitted: number; total: number; pct: number | null }) =>
    `${pct(s.pct)}  (${s.submitted} of ${s.total} classes)`;
  autoTable(doc, {
    ...baseTable,
    startY: y,
    head: [['Prelim', 'Mid Term', 'Final']],
    body: [[cell(p.prelim), cell(p.midTerm), cell(p.final)]],
    styles: { ...baseTable.styles, halign: 'center', cellPadding: 6 },
  });
  y = (doc as WithTable).lastAutoTable!.finalY + 16;

  y = sectionHeading(doc, 'College summary', y);
  const num = { halign: 'right' as const };
  autoTable(doc, {
    ...baseTable,
    startY: y,
    head: [['College', 'Faculty', 'Fully', 'Partial', 'Not Yet', 'Prelim %', 'Mid Term %', 'Final %']],
    body: m.colleges.map((c) => [
      c.college,
      c.total,
      c.fully,
      c.partial,
      c.notYet,
      pct(c.prelimPct),
      pct(c.midTermPct),
      pct(c.finalPct),
    ]),
    columnStyles: {
      0: { cellWidth: 190 },
      1: num, 2: num, 3: num, 4: num, 5: num, 6: num, 7: num,
    },
    headStyles: { ...baseTable.headStyles },
    didParseCell: (d) => {
      if (d.section === 'head' && d.column.index > 0) d.cell.styles.halign = 'right';
    },
  });
  y = (doc as WithTable).lastAutoTable!.finalY + 12;

  if (m.excludedPlaceholderRows > 0) {
    doc.setFont('helvetica', 'italic').setFontSize(7.5).setTextColor(...MUTED);
    doc.text(
      `Note: ${m.excludedPlaceholderRows} rows listing "TO BE ANNOUNCED" as the instructor were excluded from all counts.`,
      MARGIN.left,
      y,
    );
    y += 10;
  }
  return y;
}

function drawDetail(doc: jsPDF, m: VpaaModel, summaryEndY: number) {
  const width = doc.internal.pageSize.getWidth();
  if (m.groups.length === 0) {
    doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...INK);
    doc.text('All faculty have fully encoded their grades. No outstanding items.', MARGIN.left, summaryEndY + 14);
    return;
  }

  for (const g of m.groups) {
    doc.addPage();
    let y = MARGIN.top;
    doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(...INK);
    doc.text(g.college, MARGIN.left, y);
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...MUTED);
    doc.text('Outstanding faculty: Partially Encoded and Not Yet Encoded', MARGIN.left, y + 12);
    y += 22;

    const body: RowInput[] = [];
    for (const p of g.programs) {
      const s = p.summary;
      const line =
        `${s.program}  |  ${s.total} faculty: ${s.counts['FULLY ENCODED']} fully, ` +
        `${s.counts['PARTIALLY ENCODED']} partial, ${s.counts['NOT YET ENCODED']} not yet  |  ` +
        `Prelim ${pct(s.prelimPct)}, Mid Term ${pct(s.midTermPct)}, Final ${pct(s.finalPct)}`;
      const head: CellDef = {
        content: line,
        colSpan: 8,
        styles: { fontStyle: 'bold', fillColor: WASH, fontSize: 8 },
      };
      body.push([head]);
      for (const r of p.rows) {
        const na = (s: PeriodState): CellDef => ({
          content: stateLabel(s),
          styles: s === 'N/A' ? { textColor: MUTED } : s === 'PENDING' ? { fontStyle: 'bold' } : {},
        });
        body.push([r.teacher, r.program, r.subject, r.section, na(r.prelim), na(r.midTerm), na(r.final), r.outstanding]);
      }
    }

    autoTable(doc, {
      ...baseTable,
      startY: y,
      head: [['Faculty Name', 'Program', 'Subject', 'Section', 'Prelim', 'Mid Term', 'Final', 'Outstanding Period']],
      body,
      showHead: 'everyPage',
      rowPageBreak: 'avoid',
      styles: { ...baseTable.styles, fontSize: 7.5, cellPadding: 3.5 },
      columnStyles: {
        0: { cellWidth: 105 },
        1: { cellWidth: 52 },
        2: { cellWidth: 128 },
        3: { cellWidth: 48 },
        4: { cellWidth: 44 },
        5: { cellWidth: 44 },
        6: { cellWidth: 44 },
        7: { cellWidth: 67 },
      },
      // Running header on continuation pages so a page torn off the stack still says what it is.
      didDrawPage: () => {
        doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...MUTED);
        doc.text(`${UNIVERSITY}  |  Grade Encoding Status Report`, MARGIN.left, 28);
        doc.text(g.college, width - MARGIN.right, 28, { align: 'right' });
      },
    });
  }
}

function drawPageNumbers(doc: jsPDF, m: VpaaModel) {
  const total = doc.getNumberOfPages();
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setDrawColor(...HAIRLINE).setLineWidth(0.4);
    doc.line(MARGIN.left, h - 34, w - MARGIN.right, h - 34);
    doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...MUTED);
    doc.text(`${m.semester ? m.semester + '  |  ' : ''}Generated ${m.generatedAt}`, MARGIN.left, h - 22);
    doc.text(`Page ${i} of ${total}`, w - MARGIN.right, h - 22, { align: 'right' });
  }
}

/** Draw the VPAA executive report (US Letter, portrait). Runs entirely in the browser. */
export function renderVpaaPdf(m: VpaaModel): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'letter', orientation: 'portrait' });
  doc.setProperties({
    title: `${REPORT_TITLE}${m.semester ? ' - ' + m.semester : ''}`,
    subject: UNIVERSITY,
    creator: 'EdTech Tools',
  });
  const endY = drawSummary(doc, m, drawLetterhead(doc, m));
  drawDetail(doc, m, endY);
  drawPageNumbers(doc, m);
  return doc;
}
