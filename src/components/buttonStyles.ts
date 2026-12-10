const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link';
const PRESS =
  'active:scale-[0.98] transition-[transform,background-color,color,border-color] duration-150 ease-[cubic-bezier(.23,1,.32,1)]';

export const BTN_PRIMARY = `inline-flex min-h-[40px] items-center justify-center gap-2 rounded-md bg-qa-accent px-4 text-sm font-semibold text-qa-primary-fg hover-fine:bg-qa-accent-h disabled:cursor-not-allowed disabled:opacity-45 ${PRESS} ${FOCUS}`;

export const BTN_GHOST = `inline-flex min-h-[40px] items-center justify-center gap-2 rounded-md border border-hair bg-qa-s1 px-4 text-sm font-medium text-qa-ink hover-fine:border-hair-strong hover-fine:bg-qa-s3 disabled:cursor-not-allowed disabled:opacity-45 ${PRESS} ${FOCUS}`;

export const BTN_SECONDARY = BTN_GHOST;

export const BTN_PRIMARY_LG = `inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-qa-accent px-5 text-sm font-semibold text-qa-primary-fg hover-fine:bg-qa-accent-h disabled:cursor-not-allowed disabled:opacity-45 ${PRESS} ${FOCUS}`;

export const PILL_ACTIVE =
  'rounded bg-qa-green-b px-2 py-0.5 font-mono text-xs font-medium text-qa-green-t';

export const PILL_PLANNED =
  'rounded border border-hair bg-qa-s2 px-2 py-0.5 font-mono text-xs font-medium text-qa-ink4';
