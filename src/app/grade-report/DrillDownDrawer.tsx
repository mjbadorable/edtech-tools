'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { listFaculty, type FacultyStatus, type PeriodState, type RawRow } from '@/lib/grade-engine';
import { STATUS_STYLE, STATUSES } from './status-style';

export type DrillFilter = { status: FacultyStatus | 'ALL'; college: string | null };

const PERIOD_STYLE: Record<PeriodState, { label: string; cls: string }> = {
  SUBMITTED: { label: 'Submitted', cls: 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/50' },
  PENDING: { label: 'Pending', cls: 'bg-amber-950/60 text-amber-400 border border-amber-800/50' },
  'N/A': { label: 'N/A', cls: 'bg-slate-900 text-slate-400 border border-slate-800' },
};

function PeriodPill({ state }: { state: PeriodState }) {
  const s = PERIOD_STYLE[state];
  return <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${s.cls}`}>{s.label}</span>;
}

export default function DrillDownDrawer({
  rows,
  initial,
  onClose,
}: {
  rows: RawRow[];
  initial: DrillFilter;
  onClose: () => void;
}) {
  const [status, setStatus] = useState<FacultyStatus | 'ALL'>(initial.status);
  const [query, setQuery] = useState('');
  const closeRef = useRef<HTMLButtonElement>(null);
  const college = initial.college;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  // Derived in memory from the already-parsed rows; the workbook is never re-read.
  const scoped = useMemo(() => listFaculty(rows, college ?? undefined), [rows, college]);

  const searched = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return scoped;
    return scoped.flatMap((f) => {
      if (f.teacher.toLowerCase().includes(q)) return [f];
      const classes = f.classes.filter(
        (c) => c.subject.toLowerCase().includes(q) || c.section.toLowerCase().includes(q),
      );
      return classes.length ? [{ ...f, classes }] : [];
    });
  }, [scoped, query]);

  const counts = useMemo(() => {
    const c: Record<FacultyStatus | 'ALL', number> = {
      ALL: searched.length,
      'FULLY ENCODED': 0,
      'PARTIALLY ENCODED': 0,
      'NOT YET ENCODED': 0,
    };
    for (const f of searched) c[f.status]++;
    return c;
  }, [searched]);

  const visible = status === 'ALL' ? searched : searched.filter((f) => f.status === status);
  const title = `${status === 'ALL' ? 'All' : STATUS_STYLE[status].label} Faculty — ${college ?? 'All Colleges'}`;
  const tabs: { key: FacultyStatus | 'ALL'; label: string }[] = [
    { key: 'ALL', label: 'All' },
    ...STATUSES.map((s) => ({ key: s, label: STATUS_STYLE[s].label })),
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-labelledby="drill-title">
      <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div className="relative flex h-full w-full max-w-5xl flex-col border-l border-slate-800 bg-[#0c1322] shadow-2xl">
        <div className="space-y-3 border-b border-slate-800 px-5 py-4">
          <div className="flex items-start justify-between gap-4">
            <h3 id="drill-title" className="text-base font-semibold tracking-tight text-slate-50">
              {title}{' '}
              <span className="font-mono text-sm font-normal tabular-nums text-slate-500">({visible.length} Faculty)</span>
            </h3>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Close (Esc)"
              className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-800/60 hover:text-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500"
            >
              <X className="w-4 h-4" aria-hidden />
            </button>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter by status">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={status === t.key}
                  onClick={() => setStatus(t.key)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500 ${
                    status === t.key
                      ? 'border-amber-500/50 bg-amber-500/10 text-amber-400'
                      : 'border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  {t.label} <span className="font-mono tabular-nums opacity-80">{counts[t.key]}</span>
                </button>
              ))}
            </div>
            <label className="relative block sm:w-64">
              <span className="sr-only">Search by faculty, subject or section</span>
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
                aria-hidden
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Faculty, subject or section"
                className="w-full rounded-lg border border-slate-800 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-slate-200 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </label>
          </div>
        </div>

        <div className="typeset typeset-compact flex-1 overflow-auto">
          {visible.length === 0 ? (
            <p className="px-5 py-12 text-center text-sm text-slate-500">No faculty match this view.</p>
          ) : (
            <table className="w-full min-w-[56rem] text-left text-xs">
              <thead className="sticky top-0 z-10 bg-[#0c1322] text-[11px] font-mono uppercase tracking-wider text-slate-500">
                <tr className="border-b border-slate-800">
                  <th scope="col" className="px-4 py-3 font-medium">Faculty Name</th>
                  <th scope="col" className="px-4 py-3 font-medium">College</th>
                  <th scope="col" className="px-4 py-3 font-medium">Subject &amp; Section</th>
                  <th scope="col" className="px-4 py-3 font-medium">Prelim</th>
                  <th scope="col" className="px-4 py-3 font-medium">Mid Term</th>
                  <th scope="col" className="px-4 py-3 font-medium">Final</th>
                  <th scope="col" className="px-4 py-3 font-medium">Overall</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((f) =>
                  f.classes.map((c, i) => (
                    <tr
                      key={`${f.teacher}|${c.college}|${c.subject}|${c.section}`}
                      className="border-b border-slate-800/60 transition-colors hover:bg-slate-800/40"
                    >
                      <th scope="row" className="px-4 py-3.5 align-top font-semibold text-slate-50">
                        {i === 0 ? f.teacher : <span className="sr-only">{f.teacher}</span>}
                      </th>
                      <td className="px-4 py-3.5 align-top text-slate-300">{c.college}</td>
                      <td className="px-4 py-3.5 align-top text-slate-200">
                        {c.subject} <span className="font-mono text-slate-500">· {c.section}</span>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <PeriodPill state={c.prelim} />
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <PeriodPill state={c.midTerm} />
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <PeriodPill state={c.final} />
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        {i === 0 && (
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_STYLE[f.status].badge}`}
                          >
                            {STATUS_STYLE[f.status].label}
                          </span>
                        )}
                      </td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
