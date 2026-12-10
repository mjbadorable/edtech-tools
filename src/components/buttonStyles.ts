const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link';
const PRESS =
  'active:scale-[0.97] transition-[transform,background-color,color] duration-150 ease-[cubic-bezier(.23,1,.32,1)]';

export const BTN_PRIMARY = `inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-qa-accent px-5 text-sm font-medium text-white hover-fine:bg-qa-accent-h disabled:cursor-not-allowed disabled:opacity-45 ${PRESS} ${FOCUS}`;

export const BTN_GHOST = `inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-qa-s3 px-4 text-sm font-medium text-qa-ink hover-fine:bg-qa-hov disabled:cursor-not-allowed disabled:opacity-45 ${PRESS} ${FOCUS}`;

export const BTN_SECONDARY = BTN_GHOST;

export const BTN_PRIMARY_LG = `inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-qa-accent px-6 text-sm font-medium text-white hover-fine:bg-qa-accent-h disabled:cursor-not-allowed disabled:opacity-45 ${PRESS} ${FOCUS}`;

export const PILL_ACTIVE = 'rounded-full bg-qa-green-b px-3 py-1 text-sm font-medium text-qa-green-t';

export const PILL_PLANNED = 'rounded-full bg-qa-s3b px-3 py-1 text-sm font-medium text-qa-ink3';
