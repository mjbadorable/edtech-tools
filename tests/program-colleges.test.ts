import { describe, it, expect } from 'vitest';
import { computeReport, listFaculty, type RawRow } from '../src/lib/grade-engine';
import {
  collegeAlignmentWarnings,
  resolveOwningCollege,
  rewriteRowsByOwningCollege,
} from '../src/lib/grade-engine/program-colleges';
import { buildVpaaModel, reportFileName } from '../src/lib/vpaa-report/model';
import { renderVpaaPdf } from '../src/lib/vpaa-report/pdf';
import { buildCollegeSummaryText } from '../src/lib/vpaa-report/summary';

const BUS = 'College of Business';
const CLASE = 'College of Liberal Arts Sciences and Education';
const CRIM = 'College of Criminal Justice';
const TECH = 'College of Technology';

const row = (o: Partial<RawRow>): RawRow => ({
  Session: '1st Sem, AY 2026-2027',
  'College Name': BUS,
  'Section Name': 'BSBA MM 1-A',
  'Subject Name': 'Marketing',
  'Teacher Name': 'Ana Cruz',
  EXAM: 'Final',
  Status: 'Submitted',
  'Date of Submission': null,
  'Status by Program Head': null,
  'Date (Program Head)': null,
  'Status by Dean': null,
  'Date (Dean)': null,
  ...o,
});
const cls = (sts: [boolean, boolean, boolean], o: Partial<RawRow> = {}) =>
  (['Prelim', 'Mid Term', 'Final'] as const).map((exam, i) =>
    row({ ...o, EXAM: exam, Status: sts[i] ? 'Submitted' : 'Pending' }),
  );

describe('resolveOwningCollege', () => {
  it('maps official codes to their owning college', () => {
    expect(resolveOwningCollege('BSBA MM')).toBe(BUS);
    expect(resolveOwningCollege('BSCRIM')).toBe(CRIM);
    expect(resolveOwningCollege('BS CpE')).toBe(TECH);
    expect(resolveOwningCollege('JD')).toBe('College of Law');
    expect(resolveOwningCollege('BSN')).toBe('College of Nursing, Nutrition and Dietetics');
  });
  it('is case-insensitive and tolerates extra spaces', () => {
    expect(resolveOwningCollege('Phar')).toBe('College of Pharmacy and Medical Technology');
    expect(resolveOwningCollege('PHAR')).toBe('College of Pharmacy and Medical Technology');
    expect(resolveOwningCollege('  bs   cpe ')).toBe(TECH);
  });
  it('supports the aliases used in degree-titles', () => {
    expect(resolveOwningCollege('BSIT')).toBe(CLASE);
    expect(resolveOwningCollege('BS IT')).toBe(CLASE);
    expect(resolveOwningCollege('AB Com')).toBe(CLASE);
    expect(resolveOwningCollege('BA COM')).toBe(CLASE);
    expect(resolveOwningCollege('BSED SocSci')).toBe(CLASE);
    expect(resolveOwningCollege('MAED - Social Science')).toBe(CLASE);
  });
  it('maps the PhD in Education curriculum-development code to CLASE', () => {
    expect(resolveOwningCollege('PhD in Education - Curriculum Development')).toBe(CLASE);
  });
  it('never guesses: Special Class, unknown and SHS codes stay unmapped', () => {
    expect(resolveOwningCollege('Special Class')).toBeUndefined();
    expect(resolveOwningCollege('Unspecified')).toBeUndefined();
    expect(resolveOwningCollege('ABM')).toBeUndefined();
    expect(resolveOwningCollege('')).toBeUndefined();
  });
});

describe('rewriteRowsByOwningCollege', () => {
  const rows = [
    ...cls([true, true, true], { 'Teacher Name': 'Ana', 'Section Name': 'BSBA MM 1-A' }), // matches
    ...cls([true, false, false], { 'Teacher Name': 'Ana', 'Section Name': 'BSIT 1-A', 'Subject Name': 'GE 6' }), // tagged Business, owned by CLASE
    ...cls([false, false, false], { 'Teacher Name': 'Bo', 'Section Name': 'Special Class 1', 'Subject Name': 'Taxation' }), // unmapped
  ];

  it('moves only mapped, mismatched rows to the owning college', () => {
    const out = rewriteRowsByOwningCollege(rows);
    expect(out.filter((r) => r['Section Name'] === 'BSBA MM 1-A').every((r) => r['College Name'] === BUS)).toBe(true);
    expect(out.filter((r) => r['Section Name'] === 'BSIT 1-A').every((r) => r['College Name'] === CLASE)).toBe(true);
  });
  it('keeps unmapped codes under their MasterSoft College Name', () => {
    const out = rewriteRowsByOwningCollege(rows);
    expect(out.filter((r) => r['Section Name'] === 'Special Class 1').every((r) => r['College Name'] === BUS)).toBe(true);
  });
  it('keeps every row and every other field, and does not mutate the input', () => {
    const before = JSON.stringify(rows);
    const out = rewriteRowsByOwningCollege(rows);
    expect(out).toHaveLength(rows.length);
    expect(out.map((r) => ({ ...r, 'College Name': '' }))).toEqual(rows.map((r) => ({ ...r, 'College Name': '' })));
    expect(JSON.stringify(rows)).toBe(before);
  });
  it('is equivalent to the original when nothing is mismatched', () => {
    const clean = cls([true, false, true], { 'Section Name': 'BSBA FM 2-B' });
    expect(rewriteRowsByOwningCollege(clean)).toEqual(clean);
    expect(computeReport(rewriteRowsByOwningCollege(clean))).toEqual(computeReport(clean));
  });
  it('leaves the university-level totals unchanged', () => {
    const a = computeReport(rows).university;
    const b = computeReport(rewriteRowsByOwningCollege(rows)).university;
    expect(b).toEqual(a);
  });
  it('can change college headcounts: a GE teacher is counted where they teach', () => {
    const before = computeReport(rows).colleges.map((c) => [c.college, c.total]);
    const after = computeReport(rewriteRowsByOwningCollege(rows)).colleges.map((c) => [c.college, c.total]);
    expect(before).toEqual([[BUS, 2]]);
    expect(after).toEqual([[BUS, 2], [CLASE, 1]]); // Ana now also appears under CLASE
    expect(listFaculty(rewriteRowsByOwningCollege(rows), CLASE).map((f) => f.teacher)).toEqual(['ANA']);
  });
});

describe('collegeAlignmentWarnings', () => {
  const rows = [
    ...cls([true, true, true], { 'Section Name': 'BSBA MM 1-A' }),
    ...cls([true, false, false], { 'Section Name': 'BSIT 1-A', 'Subject Name': 'GE 6' }),
    ...cls([false, false, false], { 'Section Name': 'Special Class 1', 'Subject Name': 'Taxation' }),
    ...cls([false, false, false], { 'Section Name': 'Special Class 1', 'Subject Name': 'Taxation', 'Teacher Name': 'TO BE ANNOUNCED' }),
  ];

  it('flags classes whose college differs from the program owner, one entry per class', () => {
    const w = collegeAlignmentWarnings(rows, 'faculty').find((x) => x.code === 'COLLEGE_PROGRAM_MISMATCH')!;
    expect(w.rowCount).toBe(1);
    expect(w.rows[0]).toMatchObject({ college: BUS, owner: CLASE, section: 'BSIT 1-A', subject: 'GE 6' });
    expect(w.message).toMatch(/1 class/);
  });
  it('reports unmapped codes separately and never as a mismatch', () => {
    const ws = collegeAlignmentWarnings(rows, 'faculty');
    const u = ws.find((x) => x.code === 'UNMAPPED_PROGRAM')!;
    expect(u.rowCount).toBe(1);
    expect(u.rows[0]).toMatchObject({ college: BUS, section: 'Special Class 1' });
    expect(u.rows[0].owner).toBeUndefined();
    expect(ws.find((x) => x.code === 'COLLEGE_PROGRAM_MISMATCH')!.rows.some((r) => r.section === 'Special Class 1')).toBe(false);
  });
  it('does not flag placeholder instructors and returns nothing when everything lines up', () => {
    const clean = cls([true, true, true], { 'Section Name': 'BSBA MM 1-A' });
    expect(collegeAlignmentWarnings(clean, 'faculty')).toEqual([]);
  });
  it('words the message for the active grouping mode', () => {
    const f = collegeAlignmentWarnings(rows, 'faculty').find((x) => x.code === 'COLLEGE_PROGRAM_MISMATCH')!.message;
    const s = collegeAlignmentWarnings(rows, 'section').find((x) => x.code === 'COLLEGE_PROGRAM_MISMATCH')!.message;
    expect(f).not.toBe(s);
    expect(s).toMatch(/teaching section/i);
  });
});

describe('section-grouped report output', () => {
  const rows = [
    ...cls([true, true, true], { 'Teacher Name': 'Ana', 'Section Name': 'BSBA MM 1-A' }),
    ...cls([false, false, false], { 'Teacher Name': 'Ana', 'Section Name': 'BSIT 1-A', 'Subject Name': 'GE 6' }),
  ];
  const NOW = new Date(2026, 10, 12, 9, 0);

  it('records the grouping on the model and defaults to faculty grouping', () => {
    expect(buildVpaaModel(rows, NOW).grouping).toBe('faculty');
    expect(buildVpaaModel(rewriteRowsByOwningCollege(rows), NOW, undefined, undefined, 'section').grouping).toBe('section');
  });
  it('adds a by-section slug to the file name only in section mode', () => {
    expect(reportFileName('1st Sem, AY 2026-2027', CLASE, undefined, 'section')).toBe(
      'grade-encoding-status-report-college-of-liberal-arts-sciences-and-education-by-section-1st-sem-ay-2026-2027.pdf',
    );
    expect(reportFileName('1st Sem, AY 2026-2027', CLASE, undefined, 'faculty')).toBe(
      'grade-encoding-status-report-college-of-liberal-arts-sciences-and-education-1st-sem-ay-2026-2027.pdf',
    );
  });
  it('notes the grouping in the PDF and the copied summary when switched', () => {
    const m = buildVpaaModel(rewriteRowsByOwningCollege(rows), NOW, CLASE, undefined, 'section');
    const doc = renderVpaaPdf(m);
    const text = (doc as unknown as { internal: { pages: unknown[] } }).internal.pages.flat().join(' ');
    expect(text).toContain('teaching section');
    expect(buildCollegeSummaryText(m)).toMatch(/teaching section/i);
    expect(buildCollegeSummaryText(buildVpaaModel(rows, NOW, BUS))).not.toMatch(/teaching section/i);
  });
});
