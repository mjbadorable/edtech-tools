/**
 * Primary action button (BrewedOps electric blue). White text is 5.17:1 on blue-600; the dark-mode
 * hover is #2e6fef (4.53:1) because Tailwind's blue-500 with white text is only 3.68:1.
 */
export const BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white transition duration-100 hover:bg-blue-700 dark:hover:bg-[#2e6fef] active:scale-[0.98] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focusring';

/** Ghost button: hairline border on a card surface; lifts one surface level on hover. */
export const BTN_GHOST =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-hair bg-surface px-3 py-2 text-xs font-medium text-ink transition duration-100 hover:border-hair-strong hover:bg-surface-hover active:scale-[0.98] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-focusring';

/** Same as BTN_GHOST, kept for existing imports. */
export const BTN_SECONDARY = BTN_GHOST;

/** Larger primary button for hero calls to action. */
export const BTN_PRIMARY_LG = BTN_PRIMARY.replace('px-4 py-2 text-xs', 'px-5 py-2.5 text-sm');

/** Active navigation / selected pill. */
export const PILL_ACTIVE = 'border border-accent-line bg-accent-soft text-blue-600 dark:text-blue-400';

/** Status pill for modules that are not available yet. */
export const PILL_PLANNED = 'border border-hair bg-wash text-ink-2';
