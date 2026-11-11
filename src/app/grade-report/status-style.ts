import { CheckCircle2, CircleDashed, CircleDot } from 'lucide-react';
import type { FacultyStatus } from '@/lib/grade-engine';

/**
 * Functional status colours, balanced for both themes (light: tinted paper, dark: deep tint).
 * These are the only saturated colours in the UI; they appear only on badges and dots.
 */
const EMERALD =
  'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-400 dark:border-emerald-800/50';
const AMBER =
  'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-400 dark:border-amber-800/50';
const ROSE =
  'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-400 dark:border-rose-800/50';
export const SLATE =
  'bg-zinc-100 text-zinc-600 border border-zinc-200 dark:bg-slate-900 dark:text-slate-400 dark:border-slate-800';

export const PERIOD_PILL = { SUBMITTED: EMERALD, PENDING: AMBER, 'N/A': SLATE } as const;

export const STATUS_STYLE: Record<
  FacultyStatus,
  { label: string; badge: string; cell: string; icon: typeof CheckCircle2 }
> = {
  'FULLY ENCODED': { label: 'Fully Encoded', badge: EMERALD, cell: `${EMERALD} font-semibold`, icon: CheckCircle2 },
  'PARTIALLY ENCODED': { label: 'Partially Encoded', badge: AMBER, cell: `${AMBER} font-semibold`, icon: CircleDot },
  'NOT YET ENCODED': { label: 'Not Yet Encoded', badge: ROSE, cell: `${ROSE} font-semibold`, icon: CircleDashed },
};

export const STATUSES = Object.keys(STATUS_STYLE) as FacultyStatus[];
