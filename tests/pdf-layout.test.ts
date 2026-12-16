import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  planFacultyPlacement,
  planFullyListChunks,
  planPage1Overflow,
} from '../src/lib/vpaa-report/layout';
import { PAGE_H, PAGE_W, SAFE_BOTTOM_MM, SAFE_TOP_MM, progressColor } from '../src/lib/pdf/a4Document';
import { renderQaSignOffPdf } from '../src/lib/qa-tracker/pdf';
import { normalizeSignatories } from '../src/lib/vpaa-report/signatories';

const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

describe('shared A4 PDF constants & health colors (src/lib/pdf/a4Document)', () => {
  it('exposes canonical A4 dimensions and safe window bounds', () => {
    expect(PAGE_W).toBe(210);
    expect(PAGE_H).toBe(297);
    expect(SAFE_TOP_MM).toBe(45);
    expect(SAFE_BOTTOM_MM).toBe(250);
  });

  it('maps completion percentages to green / amber / red', () => {
    expect(progressColor(95)).toEqual([22, 163, 74]);
    expect(progressColor(75)).toEqual([217, 119, 6]);
    expect(progressColor(40)).toEqual([220, 38, 38]);
  });

  it('keeps qa-tracker/pdf.ts decoupled from vpaa-report/pdf.ts (no cross-tool import)', () => {
    const src = readFileSync(join(process.cwd(), 'src', 'lib', 'qa-tracker', 'pdf.ts'), 'utf8');
    expect(src).not.toMatch(/from\s+['"]\.\.\/vpaa-report\/pdf['"]/);
  });
});

describe('planPage1Overflow (pure VPAA Page 1 layout planner)', () => {
  it('pins both definitions and signatures on page 1 when there is room', () => {
    const plan = planPage1Overflow(160, 42, 23);
    expect(plan.mode).toBe('both-on-page1');
    expect(plan.definitionsY).toBe(162);
    expect(plan.signaturesY).toBe(SAFE_BOTTOM_MM - 23);
    expect(plan.definitionsY + 42 + 4).toBeLessThanOrEqual(plan.signaturesY);
  });

  it('keeps signatures on page 1 and moves only definitions to page 2 when tightly packed', () => {
    // sigTop = 250 - 23 = 227; y = 205 -> 205 + 2 + 42 + 4 = 253 > 227, but 205 + 4 = 209 <= 227
    const plan = planPage1Overflow(205, 42, 23);
    expect(plan.mode).toBe('signatures-page1-definitions-page2');
    expect(plan.signaturesY).toBe(227);
    expect(plan.definitionsY).toBe(SAFE_TOP_MM + 4);
  });

  it('moves both definitions and signatures to page 2 when summary fills page 1', () => {
    // sigTop = 250 - 23 = 227; y = 225 -> 225 + 4 = 229 > 227
    const plan = planPage1Overflow(225, 42, 23);
    expect(plan.mode).toBe('both-on-page2');
    expect(plan.definitionsY).toBe(SAFE_TOP_MM + 4);
    expect(plan.signaturesY).toBeLessThanOrEqual(227);
    expect(plan.signaturesY + 23).toBeLessThanOrEqual(SAFE_BOTTOM_MM);
  });
});

describe('planFacultyPlacement (pure keep-together & tall-block split planner)', () => {
  it('keeps a normal faculty block on the current page when it fits', () => {
    const plan = planFacultyPlacement(120, [6, 6, 6]);
    expect(plan.fitsOnCurrentPage).toBe(true);
    expect(plan.isTall).toBe(false);
    expect(plan.startY).toBe(120);
  });

  it('moves a normal faculty block to a new page rather than splitting it', () => {
    const plan = planFacultyPlacement(225, [6, 6, 6, 6]);
    expect(plan.fitsOnCurrentPage).toBe(false);
    expect(plan.isTall).toBe(false);
    expect(plan.startY).toBe(SAFE_TOP_MM + 9);
  });

  it('allows a very tall (>100mm) faculty block to start on current page if header + first row fit', () => {
    const twentyRows = Array.from({ length: 20 }, () => 6);
    const plan = planFacultyPlacement(200, twentyRows);
    expect(plan.isTall).toBe(true);
    expect(plan.fitsOnCurrentPage).toBe(true);
    expect(plan.startY).toBe(200);
  });

  it('moves even a tall faculty block to a new page if its header + first row would be orphaned', () => {
    const twentyRows = Array.from({ length: 20 }, () => 6);
    const plan = planFacultyPlacement(242, twentyRows);
    expect(plan.isTall).toBe(true);
    expect(plan.fitsOnCurrentPage).toBe(false);
    expect(plan.startY).toBe(SAFE_TOP_MM + 9);
  });
});

describe('planFullyListChunks (pure 2-column Fully Encoded pagination)', () => {
  it('returns no chunks for an empty list', () => {
    expect(planFullyListChunks(100, 0)).toEqual([]);
  });

  it('places a small list on the current page without breaking', () => {
    const chunks = planFullyListChunks(100, 8);
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toMatchObject({
      pageBreak: false,
      headingContinued: false,
      startIndex: 0,
      count: 8,
      rows: 4,
    });
    expect(chunks[0].endY).toBeLessThanOrEqual(SAFE_BOTTOM_MM);
  });

  it('splits a 64-name list starting near the bottom across pages with continuation heading and safe bounds', () => {
    const chunks = planFullyListChunks(210, 64);
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    expect(chunks[0].headingContinued).toBe(false);
    expect(chunks[1].headingContinued).toBe(true);
    expect(chunks[1].pageBreak).toBe(true);
    const totalPlaced = chunks.reduce((sum, c) => sum + c.count, 0);
    expect(totalPlaced).toBe(64);
    for (const chunk of chunks) {
      expect(chunk.endY).toBeLessThanOrEqual(SAFE_BOTTOM_MM);
    }
  });
});

describe('renderQaSignOffPdf (shared A4 foundation + e-signatures)', () => {
  it('stamps e-signature images before Prepared by / Noted by labels via the shared A4 module', () => {
    const doc = renderQaSignOffPdf(
      {
        id: 'sys-1',
        code: 'SYS',
        name: 'Sample System',
        phase: 'In QA',
        version: '1.0',
        owner: 'QA Team',
        environmentUrl: '',
        notes: '',
        createdAt: 0,
        updatedAt: 0,
      },
      [
        {
          id: 'm-1',
          systemId: 'sys-1',
          title: 'Kickoff',
          phase: 'Phase 1',
          targetDate: '2026-12-01',
          status: 'Done',
          owner: 'QA',
          notes: '',
          sortOrder: 0,
          updatedAt: 0,
        },
      ],
      [
        {
          id: 'tc-1',
          systemId: 'sys-1',
          code: 'TC-001',
          module: 'Login Page',
          scenario: 'Valid Login',
          expectedResult: 'Redirects to dashboard',
          status: 'Pass',
          notes: '',
          updatedAt: 0,
        },
      ],
      [],
      {
        now: new Date('2026-12-16T00:00:00Z'),
        signatories: normalizeSignatories({
          preparedBy: { name: 'PREPARED', title: 'QA Lead', signatureDataUrl: TINY_PNG },
          notedBy: { name: 'NOTED', title: 'Supervisor', signatureDataUrl: TINY_PNG },
        }),
      },
    );
    const pages = (doc.internal as unknown as { pages: string[][] }).pages.slice(1).map((p) => p.join('\n'));
    expect(pages.join('\n')).toContain('MODULE PASS-RATE BREAKDOWN');
    expect(pages.join('\n')).toContain('Login Page');
    const sigPage = pages.find((p) => p.includes('(Prepared by:) Tj')) ?? '';
    expect(sigPage).not.toBe('');
    const firstImg = sigPage.search(/\/I\w*\s+Do/);
    expect(firstImg).toBeGreaterThan(-1);
    expect(sigPage.indexOf('(Prepared by:) Tj')).toBeGreaterThan(firstImg);
    expect(sigPage.indexOf('(Noted by:) Tj')).toBeGreaterThan(firstImg);
  });
});
