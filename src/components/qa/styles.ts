const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link';
const PRESS =
  'active:scale-[0.98] transition-[transform,background-color,color,border-color] duration-150 ease-[cubic-bezier(.23,1,.32,1)]';

export const QA_BTN_PRIMARY = `inline-flex min-h-[40px] items-center justify-center gap-2 rounded-md bg-qa-accent px-4 text-sm font-semibold text-qa-primary-fg hover-fine:bg-qa-accent-h disabled:cursor-not-allowed disabled:opacity-45 ${PRESS} ${FOCUS}`;

export const QA_BTN_SECONDARY = `inline-flex min-h-[40px] items-center justify-center gap-2 rounded-md border border-hair bg-qa-s1 px-3.5 text-sm font-medium text-qa-ink hover-fine:border-hair-strong hover-fine:bg-qa-s3 disabled:cursor-not-allowed disabled:opacity-45 ${PRESS} ${FOCUS}`;

export const QA_BTN_TERTIARY = `inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-md border border-hair bg-qa-s2 px-3 text-sm font-medium text-qa-ink hover-fine:bg-qa-hov disabled:cursor-not-allowed disabled:opacity-45 ${PRESS} ${FOCUS}`;

export const QA_BTN_ICON = `inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-hair bg-qa-s1 text-qa-ink2 hover-fine:border-hair-strong hover-fine:bg-qa-s3 hover-fine:text-qa-ink disabled:cursor-not-allowed disabled:opacity-45 ${PRESS} ${FOCUS}`;

export const QA_PANEL = 'rounded-xl border border-hair bg-qa-s1 transition-colors duration-200';
export const QA_TILE = 'rounded-lg border border-hair-soft bg-qa-s2 transition-colors duration-200';
export const QA_INPUT = `min-h-[40px] w-full rounded-md border border-hair bg-qa-bg px-3.5 text-sm text-qa-ink placeholder:text-qa-ink4 focus:border-hair-strong ${FOCUS}`;

export function QA_CHIP(active: boolean): string {
  return `inline-flex min-h-[36px] items-center gap-2 rounded-md border px-3 text-sm font-medium tabular-nums ${PRESS} ${FOCUS} ${
    active
      ? 'border-qa-accent bg-qa-accent text-qa-primary-fg'
      : 'border-hair bg-qa-s1 text-qa-ink2 hover-fine:border-hair-strong hover-fine:bg-qa-s3 hover-fine:text-qa-ink'
  }`;
}

export function QA_STATUS_PILL(status: string): { pill: string; dot: string } {
  switch (status) {
    case 'Done':
    case 'Closed':
    case 'Pass':
    case 'Passed':
      return {
        pill: `inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-qa-green-t/20 bg-qa-green-b px-2.5 font-mono text-xs font-medium text-qa-green-t ${PRESS} ${FOCUS}`,
        dot: '#00bb7f',
      };
    case 'In Progress':
    case 'In progress':
    case 'Deferred':
      return {
        pill: `inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-qa-blue-t/20 bg-qa-blue-b px-2.5 font-mono text-xs font-medium text-qa-blue-t ${PRESS} ${FOCUS}`,
        dot: status === 'Deferred' ? '#818cf8' : '#38bdf8',
      };
    case 'Retest':
      return {
        pill: `inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-qa-violet-t/20 bg-qa-violet-b px-2.5 font-mono text-xs font-medium text-qa-violet-t ${PRESS} ${FOCUS}`,
        dot: '#ac4bff',
      };
    case 'Open':
    case 'Blocked':
    case 'Fail':
    case 'Critical':
    case 'Blocker':
    case 'Overdue':
      return {
        pill: `inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-qa-red-t/20 bg-qa-red-b px-2.5 font-mono text-xs font-medium text-qa-red-t ${PRESS} ${FOCUS}`,
        dot: status === 'Blocker' ? '#e11d48' : '#ff6568',
      };
    case 'Minor':
    case 'Major':
      return {
        pill: `inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-qa-amber-t/25 bg-qa-s3b px-2.5 font-mono text-xs font-medium text-qa-amber-t ${PRESS} ${FOCUS}`,
        dot: status === 'Minor' ? '#fcbb00' : '#f97316',
      };
    default:
      return {
        pill: `inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-hair bg-qa-s2 px-2.5 font-mono text-xs font-medium text-qa-ink2 hover-fine:bg-qa-hov ${PRESS} ${FOCUS}`,
        dot: '#787878',
      };
  }
}

export const TEST_RESULT_DOT: Record<string, string> = {
  Pending: '#787878',
  Pass: '#00bb7f',
  Passed: '#00bb7f',
  Minor: '#fcbb00',
  Major: '#f97316',
  Critical: '#ff6568',
  Blocker: '#e11d48',
  'Out of Scope': 'var(--qa-ink3)',
  Deferred: '#818cf8',
  Fail: '#ff6568',
  Blocked: '#e11d48',
};

/* Compact toolbar vocabulary: one 36px row under the tabs. */
export const QA_SEGMENT_WRAP =
  'inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-md border border-hair bg-qa-bg p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

export function QA_SEGMENT(active: boolean): string {
  return `inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded px-2.5 text-xs font-medium tabular-nums transition-colors duration-150 ${FOCUS} ${
    active ? 'bg-qa-s3 text-qa-ink' : 'text-qa-ink3 hover-fine:text-qa-ink'
  }`;
}

export function QA_SEGMENT_COUNT(active: boolean): string {
  return `font-mono text-xs ${active ? 'text-qa-ink2' : 'text-qa-ink4'}`;
}

export const QA_BTN_PRIMARY_SM = `inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md bg-qa-accent px-3.5 text-xs font-semibold text-qa-primary-fg hover-fine:bg-qa-accent-h disabled:cursor-not-allowed disabled:opacity-45 ${PRESS} ${FOCUS}`;

export const QA_BTN_SECONDARY_SM = `inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md border border-hair bg-qa-s1 px-3 text-xs font-medium text-qa-ink hover-fine:border-hair-strong hover-fine:bg-qa-s3 disabled:cursor-not-allowed disabled:opacity-45 ${PRESS} ${FOCUS}`;

export const QA_INPUT_SM = `h-9 w-full rounded-md border border-hair bg-qa-bg px-3 text-sm text-qa-ink placeholder:text-qa-ink4 focus:border-hair-strong ${FOCUS}`;

/** View switch (List / Board / Calendar) sized to the compact toolbar. */
export const QA_VIEW_WRAP = 'inline-flex shrink-0 rounded-md border border-hair bg-qa-bg p-0.5';
export function QA_VIEW_BTN(active: boolean): string {
  return `inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-xs font-medium transition-colors duration-150 ${FOCUS} ${
    active ? 'bg-qa-s3 text-qa-ink' : 'text-qa-ink3 hover-fine:text-qa-ink'
  }`;
}
