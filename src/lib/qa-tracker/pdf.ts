import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  DEFAULT_SIGNATORIES,
  normalizeSignatories,
  type ReportSignatories,
} from '../vpaa-report/signatories';
import {
  A4Document,
  BAR_TRACK,
  CONTENT_W,
  HAIR,
  INK,
  MUTED,
  MX,
  PAGE_H,
  progressColor,
  SAFE_BOTTOM_MM,
  SAFE_TOP_MM,
  WASH,
} from '../pdf/a4Document';
import { computeSystemMetrics } from './metrics';
import { computeModuleHealth } from './v2Helpers';
import type { QaBug, QaMilestone, QaSystem, QaTestCase } from './types';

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
  const a4 = new A4Document(doc, { letterhead: options.letterhead, letterheadAlias: 'qa-letterhead' });

  a4.beginPage();

  const tableMargin = { left: MX, right: MX, top: SAFE_TOP_MM, bottom: PAGE_H - SAFE_BOTTOM_MM };
  const willDrawPage = () => a4.beginPage();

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
    margin: tableMargin,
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
    willDrawPage,
  });

  y = a4.lastTableY() + 6;

  // Progress bar for Test Pass Rate
  const passPct = metrics.passRatePct ?? 0;
  a4.drawHeading('QA execution progress', y);
  y += 3;
  doc.setFillColor(...BAR_TRACK).rect(MX, y, CONTENT_W - 24, 3.5, 'F');
  if (passPct > 0) {
    doc.setFillColor(...progressColor(passPct)).rect(MX, y, ((CONTENT_W - 24) * passPct) / 100, 3.5, 'F');
  }
  doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...INK);
  doc.text(`${passPct}%`, MX + CONTENT_W - 20, y + 3);
  y += 8;

  // Module pass-rate breakdown
  const modules = computeModuleHealth(testCases, bugs);
  if (modules.length > 0) {
    y = a4.ensureRoom(y, 26, 4);
    doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...INK);
    doc.text('MODULE PASS-RATE BREAKDOWN', MX, y);
    autoTable(doc, {
      startY: y + 2,
      margin: tableMargin,
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 7.5, textColor: INK, lineColor: HAIR, lineWidth: 0.2 },
      headStyles: { fillColor: WASH, textColor: INK, fontStyle: 'bold' },
      head: [['Module', 'Passed / Total', 'Pass Rate', 'Open Defects']],
      body: modules.map((m) => [m.module, `${m.passed} / ${m.total}`, `${m.passRate}%`, String(m.openBugs)]),
      willDrawPage,
    });
    y = a4.lastTableY() + 6;
  }

  // Milestones table
  if (milestones.length > 0) {
    doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...INK);
    doc.text('PROJECT TIMELINE & MILESTONES', MX, y);
    autoTable(doc, {
      startY: y + 2,
      margin: tableMargin,
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 7.5, textColor: INK, lineColor: HAIR, lineWidth: 0.2 },
      headStyles: { fillColor: WASH, textColor: INK, fontStyle: 'bold' },
      head: [['#', 'Milestone', 'Target Date', 'Owner', 'Status']],
      body: milestones.map((m, i) => [String(i + 1), m.title, m.targetDate || '-', m.owner || '-', m.status]),
      willDrawPage,
    });
    y = a4.lastTableY() + 6;
  }

  // Test cases table
  if (testCases.length > 0) {
    y = a4.ensureRoom(y, 28, 4);
    doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...INK);
    doc.text('QA TEST CASES', MX, y);
    autoTable(doc, {
      startY: y + 2,
      margin: tableMargin,
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 7.5, textColor: INK, lineColor: HAIR, lineWidth: 0.2 },
      headStyles: { fillColor: WASH, textColor: INK, fontStyle: 'bold' },
      head: [['Code', 'Module', 'Scenario', 'Expected Result', 'Status']],
      body: testCases.map((t) => [t.code, t.module, t.scenario, t.expectedResult, t.status]),
      willDrawPage,
    });
    y = a4.lastTableY() + 6;
  }

  // Bugs table
  if (bugs.length > 0) {
    y = a4.ensureRoom(y, 28, 4);
    doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...INK);
    doc.text('DEFECT / BUG LOG', MX, y);
    autoTable(doc, {
      startY: y + 2,
      margin: tableMargin,
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 7.5, textColor: INK, lineColor: HAIR, lineWidth: 0.2 },
      headStyles: { fillColor: WASH, textColor: INK, fontStyle: 'bold' },
      head: [['Severity', 'Status', 'TC', 'Defect Title', 'Actual Result']],
      body: bugs.map((b) => [b.severity, b.status, b.testCaseCode || '-', b.title, b.actualResult || '-']),
      willDrawPage,
    });
    y = a4.lastTableY() + 8;
  }

  // Audited shared signatories block (with e-signature support + dynamic multi-line title height)
  const sigH = a4.signaturesHeight(sig);
  y = a4.ensureRoom(y, sigH, 6);
  a4.drawSignatures(y, sig);

  a4.drawFooters();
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
