import { SAFE_BOTTOM_MM, SAFE_TOP_MM } from '../pdf/a4Document';

export const FACULTY_BAR_H = 6.5;
export const TIER_HEAD_H = 7.5;
export const NAME_ROW_H = 4.2;

export type Page1OverflowPlan =
  | { mode: 'both-on-page1'; definitionsY: number; signaturesY: number }
  | { mode: 'signatures-page1-definitions-page2'; signaturesY: number; definitionsY: number }
  | { mode: 'both-on-page2'; definitionsY: number; signaturesY: number };

/**
 * Pure Page 1 overflow decision for the VPAA summary:
 * 1. Both Definitions and Signatures fit on Page 1 -> pin Signatures to SAFE_BOTTOM_MM.
 * 2. Only Signatures fit on Page 1 -> keep Page 1 signed and move Definitions to Page 2.
 * 3. Summary table fills Page 1 -> move both Definitions and Signatures to Page 2.
 */
export function planPage1Overflow(
  yAfterColleges: number,
  definitionsH: number,
  signaturesH: number,
  safeTop = SAFE_TOP_MM,
  safeBottom = SAFE_BOTTOM_MM,
): Page1OverflowPlan {
  const sigTop = safeBottom - signaturesH;
  if (yAfterColleges + 2 + definitionsH + 4 <= sigTop) {
    return { mode: 'both-on-page1', definitionsY: yAfterColleges + 2, signaturesY: sigTop };
  }
  if (yAfterColleges + 4 <= sigTop) {
    return {
      mode: 'signatures-page1-definitions-page2',
      signaturesY: sigTop,
      definitionsY: safeTop + 4,
    };
  }
  const definitionsY = safeTop + 4;
  return {
    mode: 'both-on-page2',
    definitionsY,
    signaturesY: Math.min(sigTop, definitionsY + definitionsH + 8),
  };
}

export interface FacultyPlacementPlan {
  fitsOnCurrentPage: boolean;
  startY: number;
  isTall: boolean;
  needMm: number;
  totalMm: number;
}

/**
 * Pure keep-together / tall-block split rule for one instructor's pending-class table.
 * Normal blocks stay intact; very long blocks (>100mm) may split across pages as long as
 * their header bar and first class row fit without being orphaned.
 */
export function planFacultyPlacement(
  currentY: number,
  classRowHeights: number[],
  safeTop = SAFE_TOP_MM,
  safeBottom = SAFE_BOTTOM_MM,
): FacultyPlacementPlan {
  const totalMm = FACULTY_BAR_H + classRowHeights.reduce((a, b) => a + b, 0);
  const minFit = FACULTY_BAR_H + (classRowHeights[0] ?? 0) + 6;
  const isTall = totalMm > 100;
  const needMm = isTall ? minFit : totalMm + 6;
  const room = safeBottom - currentY;
  const fitsOnCurrentPage = !(totalMm + 6 > room && (!isTall || minFit > room));
  return {
    fitsOnCurrentPage,
    startY: fitsOnCurrentPage ? currentY : safeTop + 9,
    isTall,
    needMm,
    totalMm,
  };
}

export interface FullyListChunk {
  pageBreak: boolean;
  startY: number;
  headingContinued: boolean;
  startIndex: number;
  count: number;
  rows: number;
  endY: number;
}

/**
 * Pure 2-column vertical pagination planner for the numbered Fully Encoded faculty name list.
 */
export function planFullyListChunks(
  initialY: number,
  totalNames: number,
  safeTop = SAFE_TOP_MM,
  safeBottom = SAFE_BOTTOM_MM,
): FullyListChunk[] {
  if (totalNames <= 0) return [];
  const chunks: FullyListChunk[] = [];
  let y = initialY;
  let done = 0;
  while (done < totalNames) {
    const left = totalNames - done;
    const minNeed = TIER_HEAD_H + Math.min(2, Math.ceil(left / 2)) * NAME_ROW_H + 2;
    const pageBreak = safeBottom - y < minNeed;
    const startY = pageBreak ? safeTop + 9 : y;
    const listY = startY + TIER_HEAD_H;
    const rowsAvail = Math.max(1, Math.floor((safeBottom - listY - 1) / NAME_ROW_H));
    const count = Math.min(left, rowsAvail * 2);
    const rows = Math.ceil(count / 2);
    const endY = listY + rows * NAME_ROW_H + 2;
    chunks.push({
      pageBreak,
      startY,
      headingContinued: done > 0,
      startIndex: done,
      count,
      rows,
      endY,
    });
    y = endY;
    done += count;
  }
  return chunks;
}
