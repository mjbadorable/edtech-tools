import { extractProgram, isPlaceholderTeacher, normalizeTeacherName, type FlaggedRow, type RawRow, type Warning } from './index';

/**
 * How colleges are grouped in the report.
 * - `faculty`: by the `College Name` MasterSoft reports on each row (who to chase; the default).
 * - `section`: by the college that owns the section's academic program (who is teaching that college's students).
 */
export type Grouping = 'faculty' | 'section';

/**
 * Program code -> owning college, from the university curriculum export. Keys are lower-case and use the
 * same spellings and aliases as degree-titles.ts. Codes that belong to no single college (Special Class)
 * and codes not listed here are deliberately absent: they are never guessed, so they keep their MasterSoft
 * college. Senior high school tracks are left out until they appear in a real export.
 */
const OWNERS: Record<string, string[]> = {
  'College of Business': ['bsa', 'bsba fm', 'bsba mm', 'bshm', 'bsma', 'bstm', 'mba', 'mpa'],
  'College of Criminal Justice': ['bscrim'],
  'College of Law': ['jd', 'sp law'],
  'College of Liberal Arts Sciences and Education': [
    'ab com', 'ba com', 'ab philo', 'ba philo', 'ab polsci', 'ba polsci', 'bmme', 'bmmp piano', 'bmmp voice',
    'bs bio (med)', 'bs bio (micro)', 'bs chem', 'bscs', 'bsfs', 'bsit', 'bs it', 'bs psych', 'bcaed', 'beed', 'blis',
    'bsed', 'bsed eng', 'bsed fil', 'bsed math', 'bsed ss', 'bsed socsci', 'bsned (ece)', 'phd', 'phd educ mgmt',
    'phd in education - curriculum development', 'maed', 'maed english', 'maed mathematics', 'maed-social science',
    'maed sped', 'ma guid & coun',
  ],
  'College of Nursing, Nutrition and Dietetics': ['bsn', 'bsnd'],
  'College of Pharmacy and Medical Technology': ['mls', 'phar'],
  'College of Technology': ['bsarch', 'bs che', 'bsce', 'ce special class', 'bs cpe', 'bs ece', 'bsid', 'bsme', 'bfa', 'bla'],
};

const PROGRAM_COLLEGES = new Map<string, string>(
  Object.entries(OWNERS).flatMap(([college, codes]) => codes.map((c) => [c, college] as const)),
);

const squash = (s: string) => s.trim().replace(/\s+/g, ' ');

/** The college that owns a program code (case-insensitive), or undefined when unmapped or ambiguous. */
export function resolveOwningCollege(program: string): string | undefined {
  const key = squash(program).toLowerCase();
  if (!key) return undefined;
  return PROGRAM_COLLEGES.get(key) ?? PROGRAM_COLLEGES.get(key.replace(/\s*-\s*/g, '-'));
}

const ownerOfRow = (r: RawRow) => resolveOwningCollege(extractProgram(r['Section Name']));

/**
 * Copy of the rows with `College Name` replaced by the section's owning college. Rows whose program is
 * unmapped or ambiguous keep their MasterSoft college. Every row and every other field is preserved, and
 * the input is not changed. Used only by the "teaching section" grouping.
 */
export function rewriteRowsByOwningCollege(rows: RawRow[]): RawRow[] {
  return rows.map((r) => {
    const owner = ownerOfRow(r);
    return owner && owner !== squash(r['College Name']) ? { ...r, 'College Name': owner } : r;
  });
}

const byFlag = (a: FlaggedRow, b: FlaggedRow) =>
  a.college.localeCompare(b.college) || a.section.localeCompare(b.section) || a.subject.localeCompare(b.subject);

/**
 * Audit of `College Name` against the section's owning college, one entry per class. Always computed from
 * the original MasterSoft rows. Placeholder instructors are ignored (they have their own warning).
 */
export function collegeAlignmentWarnings(rows: RawRow[], grouping: Grouping): Warning[] {
  const seen = new Set<string>();
  const mismatched: FlaggedRow[] = [];
  const unmapped: FlaggedRow[] = [];
  for (const r of rows) {
    if (isPlaceholderTeacher(r['Teacher Name'])) continue;
    const college = squash(r['College Name']);
    const section = squash(r['Section Name']);
    const subject = squash(r['Subject Name']);
    const teacher = normalizeTeacherName(r['Teacher Name']);
    const key = [r.Session, college, section, subject, teacher].map(squash).join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    const owner = ownerOfRow(r);
    if (!owner) unmapped.push({ college, section, subject, teacher });
    else if (owner !== college) mismatched.push({ college, owner, section, subject, teacher });
  }
  const noun = (n: number) => `${n} ${n === 1 ? 'class' : 'classes'}`;
  const out: Warning[] = [];
  if (mismatched.length) {
    out.push({
      code: 'COLLEGE_PROGRAM_MISMATCH',
      message:
        `${noun(mismatched.length)} tagged to a different college than the one that owns the section's program. ` +
        (grouping === 'section'
          ? 'Grouping is by teaching section college, so they are counted under the owning college shown below.'
          : 'They stay under the MasterSoft college; switch to "By teaching section college" to count them under the owning college.'),
      rowCount: mismatched.length,
      rows: mismatched.sort(byFlag),
    });
  }
  if (unmapped.length) {
    out.push({
      code: 'UNMAPPED_PROGRAM',
      message:
        `${noun(unmapped.length)} use program codes with no single owning college (for example Special Class). ` +
        'They keep their MasterSoft college in both groupings.',
      rowCount: unmapped.length,
      rows: unmapped.sort(byFlag),
    });
  }
  return out;
}
