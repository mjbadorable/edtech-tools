const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link';
const PRESS =
  'active:scale-[0.97] transition-[transform,background-color,color] duration-150 ease-[cubic-bezier(.23,1,.32,1)]';

export const QA_BTN_PRIMARY = `inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-qa-accent px-5 text-sm font-medium text-white hover-fine:bg-qa-accent-h disabled:cursor-not-allowed disabled:opacity-45 ${PRESS} ${FOCUS}`;

export const QA_BTN_SECONDARY = `inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-qa-s3 px-4 text-sm font-medium text-qa-ink hover-fine:bg-qa-hov disabled:cursor-not-allowed disabled:opacity-45 ${PRESS} ${FOCUS}`;

export const QA_BTN_TERTIARY = `inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full bg-qa-s3b px-4 text-sm font-medium text-qa-ink hover-fine:bg-qa-hov disabled:cursor-not-allowed disabled:opacity-45 ${PRESS} ${FOCUS}`;

export const QA_BTN_ICON = `inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-qa-s3 text-qa-ink2 hover-fine:bg-qa-hov hover-fine:text-qa-ink disabled:cursor-not-allowed disabled:opacity-45 ${PRESS} ${FOCUS}`;

export const QA_PANEL = 'rounded-[20px] bg-qa-s1 transition-colors duration-200';
export const QA_TILE = 'rounded-[14px] bg-qa-s2 transition-colors duration-200';
export const QA_INPUT = `min-h-[44px] w-full rounded-full bg-qa-s3 px-4 text-sm text-qa-ink placeholder:text-qa-ink4 ${FOCUS}`;

export function QA_CHIP(active: boolean): string {
  return `inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 text-sm font-medium tabular-nums ${PRESS} ${FOCUS} ${
    active
      ? 'bg-qa-ink text-qa-bg'
      : 'bg-qa-s3 text-qa-ink2 hover-fine:bg-qa-hov hover-fine:text-qa-ink'
  }`;
}

export function QA_STATUS_PILL(status: string): { pill: string; dot: string } {
  switch (status) {
    case 'Done':
    case 'Closed':
    case 'Pass':
    case 'Passed':
      return {
        pill: `inline-flex min-h-[40px] items-center gap-2 rounded-full bg-qa-green-b px-3.5 text-sm font-medium text-qa-green-t ${PRESS} ${FOCUS}`,
        dot: '#10b981',
      };
    case 'In Progress':
    case 'In progress':
    case 'Deferred':
      return {
        pill: `inline-flex min-h-[40px] items-center gap-2 rounded-full bg-qa-blue-b px-3.5 text-sm font-medium text-qa-blue-t ${PRESS} ${FOCUS}`,
        dot: status === 'Deferred' ? '#818cf8' : '#3b82f6',
      };
    case 'Retest':
      return {
        pill: `inline-flex min-h-[40px] items-center gap-2 rounded-full bg-qa-violet-b px-3.5 text-sm font-medium text-qa-violet-t ${PRESS} ${FOCUS}`,
        dot: '#8b5cf6',
      };
    case 'Open':
    case 'Blocked':
    case 'Fail':
    case 'Critical':
    case 'Blocker':
    case 'Overdue':
      return {
        pill: `inline-flex min-h-[40px] items-center gap-2 rounded-full bg-qa-red-b px-3.5 text-sm font-medium text-qa-red-t ${PRESS} ${FOCUS}`,
        dot: status === 'Blocker' ? '#e11d48' : status === 'Critical' ? '#ef4444' : '#f43f5e',
      };
    case 'Minor':
    case 'Major':
      return {
        pill: `inline-flex min-h-[40px] items-center gap-2 rounded-full bg-qa-s3b px-3.5 text-sm font-medium text-qa-amber-t ${PRESS} ${FOCUS}`,
        dot: status === 'Minor' ? '#eab308' : '#f97316',
      };
    default:
      return {
        pill: `inline-flex min-h-[40px] items-center gap-2 rounded-full bg-qa-s3b px-3.5 text-sm font-medium text-qa-ink2 hover-fine:bg-qa-hov ${PRESS} ${FOCUS}`,
        dot: '#71717a',
      };
  }
}

export const TEST_RESULT_DOT: Record<string, string> = {
  Pending: '#71717a',
  Pass: '#10b981',
  Passed: '#10b981',
  Minor: '#eab308',
  Major: '#f97316',
  Critical: '#ef4444',
  Blocker: '#e11d48',
  'Out of Scope': 'var(--qa-ink3)',
  Deferred: '#818cf8',
  Fail: '#ef4444',
  Blocked: '#e11d48',
};

/* Compact toolbar vocabulary: one 36px row under the tabs. */
export const QA_SEGMENT_WRAP =
  'inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full bg-qa-s3 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

export function QA_SEGMENT(active: boolean): string {
  return `inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-medium tabular-nums transition-colors duration-150 ${FOCUS} ${
    active ? 'bg-qa-seg text-qa-ink shadow-sm' : 'text-qa-ink3 hover-fine:text-qa-ink'
  }`;
}

export function QA_SEGMENT_COUNT(active: boolean): string {
  return `text-xs ${active ? 'text-qa-ink3' : 'text-qa-ink4'}`;
}

export const QA_BTN_PRIMARY_SM = `inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full bg-qa-accent px-4 text-sm font-medium text-white hover-fine:bg-qa-accent-h disabled:cursor-not-allowed disabled:opacity-45 ${PRESS} ${FOCUS}`;

export const QA_BTN_SECONDARY_SM = `inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full bg-qa-s3 px-3.5 text-sm font-medium text-qa-ink hover-fine:bg-qa-hov disabled:cursor-not-allowed disabled:opacity-45 ${PRESS} ${FOCUS}`;

export const QA_INPUT_SM = `h-9 w-full rounded-full bg-qa-s3 px-4 text-sm text-qa-ink placeholder:text-qa-ink4 ${FOCUS}`;

/** View switch (List / Board / Calendar) sized to the compact toolbar. */
export const QA_VIEW_WRAP = 'inline-flex shrink-0 rounded-full bg-qa-s3 p-1';
export function QA_VIEW_BTN(active: boolean): string {
  return `inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors duration-150 ${FOCUS} ${
    active ? 'bg-qa-seg text-qa-ink shadow-sm' : 'text-qa-ink3 hover-fine:text-qa-ink'
  }`;
}
