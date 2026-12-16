import { jsPDF } from 'jspdf';
import type { ReportSignatories } from '../vpaa-report/signatories';

export const UNIVERSITY = 'University of San Agustin, Inc.';
export const ADDRESS = 'General Luna St, Iloilo City Proper, Iloilo City, 5000 Iloilo, Philippines';

export const PAGE_W = 210;
export const PAGE_H = 297;
/** Printable window between the letterhead's header block and its footer logos. */
export const SAFE_TOP_MM = 45;
export const SAFE_BOTTOM_MM = 250;
export const MX = 16;
export const CONTENT_W = PAGE_W - MX * 2;

export type RGB = [number, number, number];
export const GREEN: RGB = [22, 163, 74];
export const AMBER: RGB = [217, 119, 6];
export const RED: RGB = [220, 38, 38];
export const INK: RGB = [17, 17, 17];
export const MUTED: RGB = [102, 102, 102];
export const HAIR: RGB = [200, 200, 200];
export const WASH: RGB = [243, 243, 243];
export const BAR_TRACK: RGB = [241, 245, 249];

/** Completion health: on track >= 90, in progress >= 70, otherwise action required. */
export function progressColor(pct: number): RGB {
  if (pct >= 90) return GREEN;
  if (pct >= 70) return AMBER;
  return RED;
}

const SIG_TITLE_W = { preparedBy: 80, notedBy: 84 } as const;

type WithTable = jsPDF & { lastAutoTable?: { finalY: number } };

export interface A4DocumentOptions {
  letterhead?: { dataUrl: string };
  letterheadAlias?: string;
  /** Draw a plain-text university header when no image letterhead is provided. */
  fallbackHeader?: boolean;
}

/**
 * Shared A4 portrait PDF document shell for institutional reports.
 * Owns idempotent letterhead stamping, continuation headers, safe-window page breaks,
 * audited image-before-label e-signatures, and page footers.
 */
export class A4Document {
  private stamped = new Set<number>();
  continuation: { label: string; startPage: number } | null = null;
  private readonly letterhead?: { dataUrl: string };
  private readonly letterheadAlias: string;
  private readonly fallbackHeader: boolean;

  constructor(readonly doc: jsPDF, options: A4DocumentOptions = {}) {
    this.letterhead = options.letterhead;
    this.letterheadAlias = options.letterheadAlias ?? 'letterhead';
    this.fallbackHeader = options.fallbackHeader ?? false;
  }

  get page(): number {
    return this.doc.getCurrentPageInfo().pageNumber;
  }

  lastTableY(fallback = SAFE_TOP_MM): number {
    return (this.doc as WithTable).lastAutoTable?.finalY ?? fallback;
  }

  /** Called once per page before content is drawn (also hooked via autoTable willDrawPage). */
  beginPage(): void {
    if (this.stamped.has(this.page)) return;
    this.stamped.add(this.page);
    this.stampLetterhead();
    if (this.continuation && this.page !== this.continuation.startPage) {
      this.doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...INK);
      this.doc.text(`${this.continuation.label} (continued)`, MX, SAFE_TOP_MM + 4);
    }
  }

  private stampLetterhead(): void {
    const { doc } = this;
    if (this.letterhead?.dataUrl) {
      const fmt = /^data:image\/jpe?g/i.test(this.letterhead.dataUrl) ? 'JPEG' : 'PNG';
      // One alias: the image data is embedded once and referenced on every page.
      doc.addImage(this.letterhead.dataUrl, fmt, 0, 0, PAGE_W, PAGE_H, this.letterheadAlias, 'FAST');
      return;
    }
    if (!this.fallbackHeader) return;
    doc.setFont('helvetica', 'bold').setFontSize(15).setTextColor(...INK);
    doc.text(UNIVERSITY, PAGE_W / 2, 20, { align: 'center' });
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...MUTED);
    doc.text(ADDRESS, PAGE_W / 2, 26, { align: 'center' });
    doc.setDrawColor(...HAIR).setLineWidth(0.3);
    doc.line(MX, 32, PAGE_W - MX, 32);
  }

  addPage(): void {
    this.doc.addPage();
    this.beginPage();
  }

  /** Start a new page unless `need` mm fit above SAFE_BOTTOM_MM. Returns the next y coordinate. */
  ensureRoom(y: number, need: number, topOffset = 9): number {
    if (SAFE_BOTTOM_MM - y >= need) return y;
    this.addPage();
    return SAFE_TOP_MM + topOffset;
  }

  drawHeading(text: string, y: number): void {
    this.doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...INK);
    this.doc.text(text.toUpperCase(), MX, y);
  }

  /** Label at +0, line at +13, name at +17.5, title lines from +22 every 3.6mm. */
  signaturesHeight(sig: ReportSignatories): number {
    this.doc.setFont('helvetica', 'normal').setFontSize(8);
    const lines = Math.max(
      (this.doc.splitTextToSize(sig.preparedBy.title, SIG_TITLE_W.preparedBy) as string[]).length,
      (this.doc.splitTextToSize(sig.notedBy.title, SIG_TITLE_W.notedBy) as string[]).length,
      1,
    );
    return 22 + (lines - 1) * 3.6 + 0.6;
  }

  /**
   * Draw Prepared by / Noted by columns.
   * E-signature images are stamped FIRST inside a box starting below the label so even
   * an opaque white-background image can never cover the label or signature rule.
   */
  drawSignatures(y: number, sig: ReportSignatories): void {
    const { doc } = this;
    const cols = [
      { x: MX, label: 'Prepared by:', who: sig.preparedBy, w: SIG_TITLE_W.preparedBy },
      { x: 110, label: 'Noted by:', who: sig.notedBy, w: SIG_TITLE_W.notedBy },
    ];
    for (const c of cols) {
      if (c.who.signatureDataUrl) {
        try {
          const format = /^data:image\/jpe?g/i.test(c.who.signatureDataUrl) ? 'JPEG' : 'PNG';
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

  /** Stamp optional left metadata and "Page i of N" at SAFE_BOTTOM_MM + 12 (262mm) across all pages. */
  drawFooters(leftText?: string): void {
    const { doc } = this;
    const total = doc.getNumberOfPages();
    for (let i = 1; i <= total; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(...MUTED);
      if (leftText) doc.text(leftText, MX, SAFE_BOTTOM_MM + 12);
      doc.text(`Page ${i} of ${total}`, PAGE_W - MX, SAFE_BOTTOM_MM + 12, { align: 'right' });
    }
  }
}
