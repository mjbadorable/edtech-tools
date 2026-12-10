import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  DEFAULT_SIGNATORIES,
  normalizeSignatories,
  type ReportSignatories,
} from '../vpaa-report/signatories';
import { PAGE_H, PAGE_W, SAFE_BOTTOM_MM, SAFE_TOP_MM, progressColor } from '../vpaa-report/pdf';
import { computeSystemMetrics } from './metrics';
import type { QaBug, QaMilestone, QaSystem, QaTestCase } from './types';

const MX = 16;
const CONTENT_W = PAGE_W - MX * 2;
const INK: [number, number, number] = [17, 17, 17];
const MUTED: [number, number, number] = [102, 102, 102];
const HAIR: [number, number, number] = [200, 200, 200];
const WASH: [number, number, number] = [243, 243, 243];
const BAR_TRACK: [number, number, number] = [241, 245, 249];

type WithTable = jsPDF & { lastAutoTable?: { finalY: number } };
const lastY = (doc: jsPDF) => (doc as WithTable).lastAutoTable?.finalY ?? SAFE_TOP_MM;

export function qaReportFileName(codeOrName: string, now: Date): string {
  const clean = codeOrName
    .trim()
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, ' ');
  const stamp = now.toISOString().slice(0, 10);
  return `${clean || 'QA'} - QA Sign-Off Report ${stamp}.pdf`;
}

export interface QaPdfOptions {
  letterhead?: { dataUrl: string };
  signatories?: ReportSignatories;
  now?: Date;
}

export function renderQaSignOffPdf(
  system: QaSystem,
  milestones: QaMilestone[],
  testCases: QaTestCase[],
  bugs: QaBug[],
  options: QaPdfOptions = {},
): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const now = options.now ?? new Date();
  const sig = normalizeSignatories(options.signatories ?? DEFAULT_SIGNATORIES);
  const metrics = computeSystemMetrics(milestones, testCases, bugs);
  const stamped = new Set<number>();

  const stampCurrentPage = () => {
    const p = doc.getNumberOfPages();
    if (stamped.has(p)) return;
    stamped.add(p);
    if (options.letterhead?.dataUrl) {
      const fmt = options.letterhead.dataUrl.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG';
      doc.addImage(options.letterhead.dataUrl, fmt, 0, 0, PAGE_W, PAGE_H, 'qa-letterhead', 'FAST');
    }
  };

  stampCurrentPage();

  let y = SAFE_TOP_MM + 4;
  doc.setFont('helvetica', 'bold').setFontSize(12).setTextColor(...INK);
  doc.text('QUALITY ASSURANCE & UAT SIGN-OFF REPORT', MX, y);
  y += 5.5;
  doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...INK);
  doc.text(`${system.code} - ${system.name}`, MX, y);
  y += 4.5;
  doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...MUTED);
  const metaParts = [
    `Phase: ${system.phase}`,
    system.version ? `Version: ${system.version}` : '',
    system.owner ? `Owner: ${system.owner}` : '',
    `Readiness: ${metrics.readiness}`,
    `Generated: ${now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`,
  ].filter(Boolean);
  doc.text(metaParts.join('  |  '), MX, y);
  y += 6;

  // KPI summary table
  autoTable(doc, {
    startY: y,
    margin: { left: MX, right: MX, top: SAFE_TOP_MM, bottom: PAGE_H - SAFE_BOTTOM_MM },
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 8, textColor: INK, lineColor: HAIR, lineWidth: 0.25 },
    headStyles: { fillColor: WASH, textColor: INK, fontStyle: 'bold', halign: 'center' },
    bodyStyles: { halign: 'center', fontStyle: 'bold', fontSize: 11 },
    head: [['Test Pass Rate', 'Passed / Total', 'Milestones Done', 'Open Bugs']],
    body: [
      [
        metrics.passRatePct === null ? 'N/A' : `${metrics.passRatePct}%`,
        `${metrics.testCounts.pass} / ${metrics.testCounts.total}`,
        `${metrics.milestoneCounts.done} / ${metrics.milestoneCounts.total}`,
        `${metrics.openBugs.total} (${metrics.openBugs.critical} Crit)`,
      ],
    ],
    didDrawPage: stampCurrentPage,
  });

  y = lastY(doc) + 6;

  // Progress bar for Test Pass Rate
  const passPct = metrics.passRatePct ?? 0;
  doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...INK);
  doc.text('QA EXECUTION PROGRESS', MX, y);
  y += 3;
  doc.setFillColor(...BAR_TRACK).rect(MX, y, CONTENT_W - 24, 3.5, 'F');
  if (passPct > 0) {
    doc.setFillColor(...progressColor(passPct)).rect(MX, y, ((CONTENT_W - 24) * passPct) / 100, 3.5, 'F');
  }
  doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...INK);
  doc.text(`${passPct}%`, MX + CONTENT_W - 20, y + 3);
  y += 8;

  // Milestones table
  if (milestones.length > 0) {
    doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...INK);
    doc.text('PROJECT TIMELINE & MILESTONES', MX, y);
    autoTable(doc, {
      startY: y + 2,
      margin: { left: MX, right: MX, top: SAFE_TOP_MM, bottom: PAGE_H - SAFE_BOTTOM_MM },
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 7.5, textColor: INK, lineColor: HAIR, lineWidth: 0.2 },
      headStyles: { fillColor: WASH, textColor: INK, fontStyle: 'bold' },
      head: [['#', 'Milestone', 'Target Date', 'Owner', 'Status']],
      body: milestones.map((m, i) => [String(i + 1), m.title, m.targetDate || '-', m.owner || '-', m.status]),
      didDrawPage: stampCurrentPage,
    });
    y = lastY(doc) + 6;
  }

  // Test cases table
  if (testCases.length > 0) {
    if (y > SAFE_BOTTOM_MM - 28) {
      doc.addPage();
      stampCurrentPage();
      y = SAFE_TOP_MM + 4;
    }
    doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...INK);
    doc.text('QA TEST CASES', MX, y);
    autoTable(doc, {
      startY: y + 2,
      margin: { left: MX, right: MX, top: SAFE_TOP_MM, bottom: PAGE_H - SAFE_BOTTOM_MM },
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 7.5, textColor: INK, lineColor: HAIR, lineWidth: 0.2 },
      headStyles: { fillColor: WASH, textColor: INK, fontStyle: 'bold' },
      head: [['Code', 'Module', 'Scenario', 'Expected Result', 'Status']],
      body: testCases.map((t) => [t.code, t.module, t.scenario, t.expectedResult, t.status]),
      didDrawPage: stampCurrentPage,
    });
    y = lastY(doc) + 6;
  }

  // Bugs table
  if (bugs.length > 0) {
    if (y > SAFE_BOTTOM_MM - 28) {
      doc.addPage();
      stampCurrentPage();
      y = SAFE_TOP_MM + 4;
    }
    doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...INK);
    doc.text('DEFECT / BUG LOG', MX, y);
    autoTable(doc, {
      startY: y + 2,
      margin: { left: MX, right: MX, top: SAFE_TOP_MM, bottom: PAGE_H - SAFE_BOTTOM_MM },
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 7.5, textColor: INK, lineColor: HAIR, lineWidth: 0.2 },
      headStyles: { fillColor: WASH, textColor: INK, fontStyle: 'bold' },
      head: [['Severity', 'Status', 'TC', 'Defect Title', 'Actual Result']],
      body: bugs.map((b) => [b.severity, b.status, b.testCaseCode || '-', b.title, b.actualResult || '-']),
      didDrawPage: stampCurrentPage,
    });
    y = lastY(doc) + 8;
  }

  // Signatories block
  if (y + 28 > SAFE_BOTTOM_MM) {
    doc.addPage();
    stampCurrentPage();
    y = SAFE_TOP_MM + 6;
  }
  const cols = [
    { x: MX, label: 'Prepared by:', who: sig.preparedBy, w: 80 },
    { x: 110, label: 'Noted by:', who: sig.notedBy, w: 84 },
  ];
  for (const c of cols) {
    doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...INK);
    doc.text(c.label, c.x, y);
    doc.setDrawColor(...INK).setLineWidth(0.2).line(c.x, y + 12, c.x + c.w - 8, y + 12);
    doc.setFont('helvetica', 'bold').setFontSize(9).text(c.who.name, c.x, y + 16.5);
    doc.setFont('helvetica', 'normal').setFontSize(8).text(c.who.title, c.x, y + 21);
  }

  // Page numbers
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(...MUTED);
    doc.text(`Page ${i} of ${totalPages}`, PAGE_W - MX, 262, { align: 'right' });
  }

  return doc;
}

export function renderQaSignOffPdfBlob(
  system: QaSystem,
  milestones: QaMilestone[],
  testCases: QaTestCase[],
  bugs: QaBug[],
  options: QaPdfOptions = {},
): Blob {
  return renderQaSignOffPdf(system, milestones, testCases, bugs, options).output('blob');
}
