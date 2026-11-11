/**
 * Primary action button (BrewedOps electric blue). White text is 5.17:1 on blue-600; the dark-mode
 * hover is #2e6fef (4.53:1) because Tailwind's blue-500 with white text is only 3.68:1.
 */
export const BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white transition duration-100 hover:bg-blue-700 dark:hover:bg-[#2e6fef] active:scale-[0.98] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focusring';

/** Quiet secondary button: hairline border, no fill. */
export const BTN_SECONDARY =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-hair bg-transparent px-3 py-2 text-xs font-medium text-ink transition duration-100 hover:bg-wash active:scale-[0.98] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-focusring';

/** Active navigation / selected pill. */
export const PILL_ACTIVE = 'border border-accent-line bg-accent-soft text-blue-600 dark:text-blue-400';
