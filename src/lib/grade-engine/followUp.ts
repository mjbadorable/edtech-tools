import { utils, write } from 'xlsx';
import type { computeApprovalSummary, listFaculty, PeriodApprovalState } from './index';

type ApprovalSummary = ReturnType<typeof computeApprovalSummary>;
type FacultyRecord = ReturnType<typeof listFaculty>[number];

const APPROVAL_LABEL: Record<PeriodApprovalState, string> = {
  COMPLETED: 'Completed',
  SUBMITTED_TO_DEAN: 'Submitted to Dean',
  SUBMITTED_TO_PROGRAM_HEAD: 'Submitted to Program Head',
  PENDING: 'Not Yet Submitted',
  'N/A': 'N/A',
};

export const FOLLOW_UP_HEADERS = [
  'Faculty',
  'Encoding Status',
  'Program',
  'Subject',
  'Section',
  'Prelim',
  'Mid Term',
  'Final',
  'Prelim Approval',
  'Mid Term Approval',
  'Final Approval',
] as const;

export interface FollowUpNoticeInput {
  scopeLabel: string;
  semester?: string;
  faculty: FacultyRecord[];
  approvals: ApprovalSummary;
}

/** Plain-text follow-up notice ready to paste into email, Viber, or Messenger. */
export function buildFollowUpNotice({ scopeLabel, semester, faculty, approvals }: FollowUpNoticeInput): string {
  const notYet = faculty.filter((f) => f.status === 'NOT YET ENCODED');
  const partial = faculty.filter((f) => f.status === 'PARTIALLY ENCODED');
  const header = `Grade Encoding Follow-Up — ${scopeLabel}${semester ? ` (${semester})` : ''}`;

  const lines: string[] = [
    header,
    '',
    'Approval Pipeline:',
    `- Completed: ${approvals.completed}`,
    `- Pending at Dean: ${approvals.submittedToDean}`,
    `- Pending at Program Head: ${approvals.submittedToProgramHead}`,
    `- Not Yet Submitted: ${approvals.pending}`,
  ];

  if (notYet.length > 0) {
    lines.push('', `Not Yet Encoded (${notYet.length}):`);
    notYet.forEach((f, idx) => {
      lines.push(`${idx + 1}. ${f.teacher} — ${f.classes.length} ${f.classes.length === 1 ? 'class' : 'classes'} pending`);
    });
  }

  if (partial.length > 0) {
    lines.push('', `Partially Encoded (${partial.length}):`);
    partial.forEach((f, idx) => {
      const pendingClasses = f.classes.filter((c) => c.prelim === 'PENDING' || c.midTerm === 'PENDING' || c.final === 'PENDING').length;
      lines.push(`${idx + 1}. ${f.teacher} — ${pendingClasses} of ${f.classes.length} classes with pending periods`);
    });
  }

  if (notYet.length === 0 && partial.length === 0) {
    lines.push('', 'All faculty in this view are Fully Encoded.');
  } else {
    lines.push('', 'Kindly coordinate with the concerned faculty and reviewers so grades can be completed and approved on schedule.');
  }

  return lines.join('\n');
}

export function followUpFileName(scopeLabel: string, now: Date = new Date()): string {
  const slug = scopeLabel
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || 'Grade-Report';
  return `Grade-Follow-Up-${slug}-${now.toISOString().slice(0, 10)}.xlsx`;
}

/** Browser-local Excel export of the currently filtered faculty & classes. */
export function buildFilteredFacultyWorkbookBytes({
  scopeLabel,
  faculty,
}: {
  scopeLabel: string;
  faculty: FacultyRecord[];
}): Uint8Array {
  const rows: string[][] = [[...FOLLOW_UP_HEADERS]];
  for (const f of faculty) {
    for (const c of f.classes) {
      rows.push([
        f.teacher,
        f.status,
        c.program,
        c.subject,
        c.section,
        c.prelim,
        c.midTerm,
        c.final,
        APPROVAL_LABEL[c.prelimStage],
        APPROVAL_LABEL[c.midTermStage],
        APPROVAL_LABEL[c.finalStage],
      ]);
    }
  }
  const sheet = utils.aoa_to_sheet(rows);
  sheet['!cols'] = [
    { wch: 28 },
    { wch: 18 },
    { wch: 14 },
    { wch: 30 },
    { wch: 14 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 22 },
    { wch: 22 },
    { wch: 22 },
  ];
  const wb = utils.book_new();
  const sheetName = (scopeLabel.replace(/[\\/?*[\]:]/g, ' ').trim() || 'Faculty').slice(0, 31);
  utils.book_append_sheet(wb, sheet, sheetName);
  const out = write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Uint8Array(out);
}
