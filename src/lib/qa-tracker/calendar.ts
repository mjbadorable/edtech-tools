import type { QaMilestone } from './types';

export interface CalendarCell {
  /** YYYY-MM-DD, or empty for leading/trailing padding cells */
  isoDate: string;
  day: number | null;
  milestones: QaMilestone[];
}

export function parseIsoDate(iso: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  return { year, month, day };
}

export function buildMonthGrid(year: number, month: number, milestones: QaMilestone[]): CalendarCell[] {
  const firstDow = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const byDate = new Map<string, QaMilestone[]>();

  for (const ms of milestones) {
    const parsed = parseIsoDate(ms.targetDate);
    if (!parsed || parsed.year !== year || parsed.month !== month) continue;
    const key = ms.targetDate.trim();
    byDate.set(key, [...(byDate.get(key) ?? []), ms]);
  }

  const cells: CalendarCell[] = [];
  for (let i = 0; i < firstDow; i++) {
    cells.push({ isoDate: '', day: null, milestones: [] });
  }
  const mm = String(month + 1).padStart(2, '0');
  for (let d = 1; d <= daysInMonth; d++) {
    const isoDate = `${year}-${mm}-${String(d).padStart(2, '0')}`;
    cells.push({ isoDate, day: d, milestones: byDate.get(isoDate) ?? [] });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ isoDate: '', day: null, milestones: [] });
  }
  return cells;
}

export function initialCalendarMonth(
  milestones: Pick<QaMilestone, 'targetDate'>[],
  fallback: Date = new Date(),
): { year: number; month: number } {
  const dated = milestones
    .map((m) => parseIsoDate(m.targetDate))
    .filter((d): d is NonNullable<typeof d> => d !== null)
    .sort((a, b) => a.year - b.year || a.month - b.month || a.day - b.day);
  if (dated.length > 0) {
    return { year: dated[0].year, month: dated[0].month };
  }
  return { year: fallback.getFullYear(), month: fallback.getMonth() };
}

export function formatDisplayDate(iso: string): string {
  const parsed = parseIsoDate(iso);
  if (!parsed) return iso || 'No date';
  const d = new Date(Date.UTC(parsed.year, parsed.month, parsed.day));
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
