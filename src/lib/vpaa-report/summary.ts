import { formatProgramLabel, resolveDegreeTitle } from '../grade-engine/degree-titles';
import type { VpaaModel } from './model';

const pct = (p: { submitted: number; total: number; pct: number | null }) =>
  p.pct === null ? 'n/a' : `${p.pct}% (${p.submitted}/${p.total})`;

/**
 * Plain-text status summary for an email follow-up (for example to a dean). Pure: it only formats the
 * numbers already in the model, so it works for a whole college, one program, or the whole institution.
 */
export function buildCollegeSummaryText(m: VpaaModel): string {
  const scope = [m.college ?? 'All Colleges', m.program ? formatProgramLabel(m.program) : undefined]
    .filter(Boolean)
    .join(' \u00B7 ');
  const k = m.kpis;
  const pending = k.partial + k.notYet;
  const a = m.approvals;
  const lines = [
    `Grade Encoding Status - ${scope}`,
    `${m.semester ? m.semester + ', as' : 'As'} of ${m.generatedAt}`,
    ...(m.grouping === 'section' ? ['Grouping: by teaching section college (faculty are counted under the college whose sections they teach)'] : []),
    '',
    `Pending faculty: ${pending} of ${k.headcount}`,
    `Fully encoded: ${k.fully}; partially encoded: ${k.partial}; not yet encoded: ${k.notYet}`,
    `Submission by exam period: Prelim ${pct(m.progress.prelim)}, Mid Term ${pct(m.progress.midTerm)}, Final ${pct(m.progress.final)}`,
    `Approval pipeline (exam submissions): ${a.completed} completed (Dean approved); ${a.submittedToDean} submitted to Dean; ${a.submittedToProgramHead} submitted to Program Head (Academic Supervisor); ${a.pending} not yet submitted`,
  ];
  const programs = m.groups
    .flatMap((g) => g.programs.map((p) => p.summary))
    .map((s) => ({
      name: s.program,
      pending: s.total - s.counts['FULLY ENCODED'],
      approvals: s.approvals,
    }))
    .filter((p) => p.pending > 0 || p.approvals.submittedToDean > 0 || p.approvals.submittedToProgramHead > 0);
  if (programs.length) {
    lines.push('', 'Pending faculty by program:');
    for (const p of programs) {
      const full = resolveDegreeTitle(p.name);
      const titleSuffix = full !== p.name ? ` (${full})` : '';
      const ap = p.approvals;
      const stageNote =
        ap.completed > 0 || ap.submittedToDean > 0 || ap.submittedToProgramHead > 0
          ? ` [${ap.completed} completed, ${ap.submittedToDean} @ Dean, ${ap.submittedToProgramHead} @ Prog. Head]`
          : '';
      lines.push(`- ${p.name}: ${p.pending} pending${titleSuffix}${stageNote}`);
    }
  }
  lines.push('', 'Please complete the outstanding grade encoding in MasterSoft. Thank you.');
  return lines.join('\n');
}
