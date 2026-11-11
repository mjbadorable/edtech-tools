import { CheckCircle2, CircleDashed, CircleDot } from 'lucide-react';
import type { FacultyStatus } from '@/lib/grade-engine';

export const STATUS_STYLE: Record<
  FacultyStatus,
  { label: string; badge: string; cell: string; icon: typeof CheckCircle2 }
> = {
  'FULLY ENCODED': {
    label: 'Fully Encoded',
    badge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
    cell: 'bg-emerald-50 text-emerald-700 font-semibold dark:bg-emerald-950/50 dark:text-emerald-300',
    icon: CheckCircle2,
  },
  'PARTIALLY ENCODED': {
    label: 'Partially Encoded',
    badge: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
    cell: 'bg-amber-50 text-amber-700 font-semibold dark:bg-amber-950/50 dark:text-amber-300',
    icon: CircleDot,
  },
  'NOT YET ENCODED': {
    label: 'Not Yet Encoded',
    badge: 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300',
    cell: 'bg-rose-50 text-rose-700 font-semibold dark:bg-rose-950/50 dark:text-rose-300',
    icon: CircleDashed,
  },
};

export const STATUSES = Object.keys(STATUS_STYLE) as FacultyStatus[];
