'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Search, X } from 'lucide-react';
import { listFaculty, listPrograms, type FacultyStatus, type PeriodState, type RawRow } from '@/lib/grade-engine';
import { STATUS_STYLE, STATUSES } from './status-style';

export type DrillFilter = { status: FacultyStatus | 'ALL'; college: string | null };

const SLIDE_MS = 200;
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';
const RING = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/50';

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
  const [program, setProgram] = useState(''); // '' = all programs
  const [entered, setEntered] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const closing = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const onCloseRef = useRef(onClose);
  const college = initial.college;

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Slide out first (200ms), then tell the parent to unmount. Instant under reduced motion.
  const requestClose = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    setEntered(false);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    timer.current = window.setTimeout(() => onCloseRef.current(), reduce ? 0 : SLIDE_MS);
  }, []);

  useEffect(() => {
    // Two frames so the off-screen state paints before the transition starts.
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setEntered(true)));
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') requestClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer.current);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [requestClose]);

  // Keep Tab inside the dialog (aria-modal promises this).
  const trapTab = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !panelRef.current) return;
    const items = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  // Derived in memory from the already-parsed rows; the workbook is never re-read.
  const programs = useMemo(() => listPrograms(rows, college ?? undefined), [rows, college]);
  const scoped = useMemo(
    () => listFaculty(rows, college ?? undefined, program || undefined),
    [rows, college, program],
  );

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
  const title = `${status === 'ALL' ? 'All' : STATUS_STYLE[status].label} Faculty — ${college ?? 'All Colleges'}${
    program ? ` · ${program}` : ''
  }`;
  const tabs: { key: FacultyStatus | 'ALL'; label: string }[] = [
    { key: 'ALL', label: 'All' },
    ...STATUSES.map((s) => ({ key: s, label: STATUS_STYLE[s].label })),
  ];

  // Standard tablist keyboard model: arrows move and select, Home/End jump.
  const onTabKeys = (e: KeyboardEvent<HTMLDivElement>) => {
    const idx = tabs.findIndex((t) => t.key === status);
    let next = idx;
    if (e.key === 'ArrowRight') next = (idx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;
    else return;
    e.preventDefault();
    setStatus(tabs[next].key);
    e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drill-title"
      onKeyDown={trapTab}
    >
      <div
        className={`absolute inset-0 bg-black/80 backdrop-blur-sm transition-opacity duration-200 ease-out ${
          entered ? 'opacity-100' : 'opacity-0'
        }`}
        onClick={requestClose}
        aria-hidden
      />
      <div
        ref={panelRef}
        className={`relative flex h-full w-full max-w-5xl flex-col border-l border-white/[0.08] bg-[#08090a] shadow-2xl transition-transform duration-200 ease-out ${
          entered ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="space-y-3 border-b border-white/[0.08] px-5 py-4">
          <div className="flex items-start justify-between gap-4">
            <h3 id="drill-title" className="text-base font-medium tracking-tight text-[#f7f8f8]">
              {title}{' '}
              <span className="font-mono text-sm font-normal tabular-nums text-[#7c818c]">({visible.length} Faculty)</span>
            </h3>
            <button
              ref={closeRef}
              type="button"
              onClick={requestClose}
              aria-label="Close (Esc)"
              className={`rounded-md p-1.5 text-[#8a8f98] transition duration-100 hover:bg-white/[0.04] hover:text-[#f7f8f8] active:scale-[0.98] ${RING}`}
            >
              <X className="w-4 h-4" aria-hidden />
            </button>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter by status" onKeyDown={onTabKeys}>
              {tabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={status === t.key}
                  tabIndex={status === t.key ? 0 : -1}
                  onClick={() => setStatus(t.key)}
                  className={`rounded border px-3 py-1.5 text-xs transition duration-100 active:scale-[0.98] ${RING} ${
                    status === t.key
                      ? 'border-white/30 bg-white/[0.10] font-medium text-[#f7f8f8]'
                      : 'border-white/[0.08] bg-[#0f1011] text-[#8a8f98] hover:text-[#f7f8f8]'
                  }`}
                >
                  {t.label} <span className="font-mono tabular-nums opacity-70">{counts[t.key]}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
            <label className="block sm:w-44">
              <span className="sr-only">Filter by academic program</span>
              <select
                value={program}
                onChange={(e) => setProgram(e.target.value)}
                className="w-full rounded border border-white/[0.08] bg-[#0f1011] px-3 py-2 text-sm text-[#f7f8f8] focus:border-white/30 focus:outline-none"
              >
                <option value="">All programs ({programs.length})</option>
                {programs.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
            <label className="relative block sm:w-64">
              <span className="sr-only">Search by faculty, subject or section</span>
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7c818c]"
                aria-hidden
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Faculty, subject or section"
                className="w-full rounded border border-white/[0.08] bg-[#0f1011] py-2 pl-8 pr-3 text-sm text-[#f7f8f8] placeholder-[#7c818c] focus:border-white/30 focus:outline-none"
              />
            </label>
            </div>
          </div>
        </div>

        <div className="typeset typeset-compact flex-1 overflow-auto">
          {visible.length === 0 ? (
            <p className="px-5 py-12 text-center text-sm text-[#7c818c]">No faculty match this view.</p>
          ) : (
            <table className="w-full min-w-[56rem] border-separate border-spacing-0 text-left text-xs">
              <thead className="sticky top-0 z-10 bg-[#0c0d0e] text-[11px] font-mono uppercase tracking-wider text-[#7c818c]">
                <tr className="[&>*]:border-b [&>*]:border-white/[0.08]">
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
                      className="transition-colors hover:bg-[#16181a] [&>*]:border-b [&>*]:border-white/[0.04]"
                    >
                      <th scope="row" className="px-4 py-3.5 align-top font-medium text-[#f7f8f8]">
                        {i === 0 ? f.teacher : <span className="sr-only">{f.teacher}</span>}
                      </th>
                      <td className="px-4 py-3.5 align-top text-[#8a8f98]">{c.college}</td>
                      <td className="px-4 py-3.5 align-top text-[#f7f8f8]">
                        {c.subject} <span className="font-mono text-[#7c818c]">· {c.section}</span>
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
                            className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLE[f.status].badge}`}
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
