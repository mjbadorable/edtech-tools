import { CheckCircle2, CircleDashed, CircleDot } from 'lucide-react';
import type { FacultyStatus } from '@/lib/grade-engine';

/** Quiet, bordered pills on the dark surface. Gold is reserved for brand and Pending/Partial states. */
export const STATUS_STYLE: Record<
  FacultyStatus,
  { label: string; badge: string; cell: string; icon: typeof CheckCircle2 }
> = {
  'FULLY ENCODED': {
    label: 'Fully Encoded',
    badge: 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/50',
    cell: 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/50 font-semibold',
    icon: CheckCircle2,
  },
  'PARTIALLY ENCODED': {
    label: 'Partially Encoded',
    badge: 'bg-amber-950/60 text-amber-400 border border-amber-800/50',
    cell: 'bg-amber-950/60 text-amber-400 border border-amber-800/50 font-semibold',
    icon: CircleDot,
  },
  'NOT YET ENCODED': {
    label: 'Not Yet Encoded',
    badge: 'bg-rose-950/60 text-rose-400 border border-rose-800/50',
    cell: 'bg-rose-950/60 text-rose-400 border border-rose-800/50 font-semibold',
    icon: CircleDashed,
  },
};

export const STATUSES = Object.keys(STATUS_STYLE) as FacultyStatus[];
