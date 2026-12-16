'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Check, Copy, Download, Eye, FileSpreadsheet, Loader2, Mail, Search, X } from 'lucide-react';
import {
  computeApprovalSummary,
  listFaculty,
  listPrograms,
  type FacultyStatus,
  type PeriodApprovalState,
  type RawRow,
} from '@/lib/grade-engine';
import { formatProgramLabel } from '@/lib/grade-engine/degree-titles';
import { buildFilteredFacultyWorkbookBytes, buildFollowUpNotice, followUpFileName } from '@/lib/grade-engine/followUp';
import { BTN_GHOST, BTN_PRIMARY, PILL_ACTIVE } from '@/components/buttonStyles';
import { useShortcuts } from '@/components/useShortcuts';
import { buildVpaaModel } from '@/lib/vpaa-report/model';
import { buildCollegeSummaryText } from '@/lib/vpaa-report/summary';
import { STATUS_STYLE, STATUSES } from './status-style';

export type DrillFilter = { status: FacultyStatus | 'ALL'; college: string | null };

const SLIDE_MS = 200;
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';
const RING = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-focusring';

const STAGE_PILL: Record<PeriodApprovalState, { label: string; cls: string }> = {
  COMPLETED: { label: 'Completed', cls: 'bg-qa-green-b text-qa-green-t' },
  SUBMITTED_TO_DEAN: { label: '@ Dean', cls: 'bg-qa-blue-b text-qa-blue-t' },
  SUBMITTED_TO_PROGRAM_HEAD: { label: '@ Prog. Head', cls: 'bg-qa-gold-soft text-qa-gold-ink' },
  PENDING: { label: 'Pending', cls: 'bg-qa-red-b text-qa-red-t' },
  'N/A': { label: 'N/A', cls: 'bg-qa-s2 text-qa-ink4' },
};

function PeriodPill({ stage }: { stage: PeriodApprovalState }) {
  const { label, cls } = STAGE_PILL[stage];
  return (
    <span className={`inline-block whitespace-nowrap rounded px-2 py-0.5 font-mono text-xs font-medium ${cls}`}>
      {label}
    </span>
  );
}

export default function DrillDownDrawer({
  rows,
  initial,
  onClose,
  onPreviewReport,
  onDownloadReport,
  exporting = false,
  suspended = false,
}: {
  rows: RawRow[];
  initial: DrillFilter;
  onClose: () => void;
  onPreviewReport?: (
    college: string | null,
    program: string | null,
    opener: HTMLElement | null,
    statusFilter?: FacultyStatus,
  ) => void;
  onDownloadReport?: (college: string | null, program: string | null, statusFilter?: FacultyStatus) => void;
  exporting?: boolean;
  suspended?: boolean;
}) {
  const [status, setStatus] = useState<FacultyStatus | 'ALL'>(initial.status);
  const [query, setQuery] = useState('');
  const [program, setProgram] = useState(''); // '' = all programs
  const [entered, setEntered] = useState(false);
  const [copy, setCopy] = useState<{ state: 'idle' | 'copied' | 'manual'; text: string }>({ state: 'idle', text: '' });
  const searchRef = useRef<HTMLInputElement>(null);
  const previewBtnRef = useRef<HTMLButtonElement>(null);
  const manualRef = useRef<HTMLTextAreaElement>(null);
  const copyTimer = useRef<number | undefined>(undefined);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const closing = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const onCloseRef = useRef(onClose);
  const suspendedRef = useRef(suspended);
  const college = initial.college;

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    suspendedRef.current = suspended;
  }, [suspended]);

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
      if (e.key === 'Escape' && !suspendedRef.current) requestClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer.current);
      window.clearTimeout(copyTimer.current);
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
  const approvals = useMemo(
    () => computeApprovalSummary(rows, college ?? undefined, program || undefined),
    [rows, college, program],
  );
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
    program ? ` · ${formatProgramLabel(program)}` : ''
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

  const activeStatusFilter: FacultyStatus | undefined = status === 'ALL' ? undefined : status;
  const scopeLabel = [
    college ?? 'All Colleges',
    program,
    activeStatusFilter ? STATUS_STYLE[activeStatusFilter].label : undefined,
  ]
    .filter(Boolean)
    .join(' · ');

  // "/" jumps to search and "p" previews, both only while this drawer is the active layer.
  useShortcuts(
    {
      '/': () => {
        searchRef.current?.focus();
      },
      p: () => {
        if (exporting || !onPreviewReport) return false;
        onPreviewReport(college, program || null, previewBtnRef.current, activeStatusFilter);
      },
    },
    !suspended,
  );

  // Copies a plain-text status summary; if the clipboard is blocked, shows it selected for manual copy.
  const copyTextWithFallback = async (text: string) => {
    window.clearTimeout(copyTimer.current);
    try {
      await navigator.clipboard.writeText(text);
      setCopy({ state: 'copied', text });
      copyTimer.current = window.setTimeout(() => setCopy({ state: 'idle', text: '' }), 2500);
    } catch {
      setCopy({ state: 'manual', text });
      requestAnimationFrame(() => manualRef.current?.select());
    }
  };

  const copySummary = async () => {
    const text = buildCollegeSummaryText(
      buildVpaaModel(rows, new Date(), college ?? undefined, program || undefined, 'faculty', activeStatusFilter),
    );
    await copyTextWithFallback(text);
  };

  const copyFollowUp = async () => {
    const text = buildFollowUpNotice({
      scopeLabel,
      semester: rows[0]?.Session || undefined,
      faculty: visible,
      approvals,
    });
    await copyTextWithFallback(text);
  };

  const exportFilteredXlsx = () => {
    const bytes = buildFilteredFacultyWorkbookBytes({ scopeLabel, faculty: visible });
    const blob = new Blob([bytes.buffer as ArrayBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = followUpFileName(scopeLabel);
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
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
        className={`absolute inset-0 bg-scrim backdrop-blur-sm transition-opacity duration-200 ease-out ${
          entered ? 'opacity-100' : 'opacity-0'
        }`}
        onClick={requestClose}
        aria-hidden
      />
      <div
        ref={panelRef}
        className={`relative flex h-full w-full max-w-5xl flex-col border-l border-hair bg-panel shadow-2xl transition-transform duration-200 ease-out ${
          entered ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="space-y-3 border-b border-hair px-5 py-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h3 id="drill-title" className="text-base font-medium tracking-tight text-ink">
              {title}{' '}
              <span className="font-mono text-sm font-normal tabular-nums text-ink-3">({visible.length} Faculty)</span>
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              {onPreviewReport && (
                <button
                  ref={previewBtnRef}
                  type="button"
                  disabled={exporting}
                  onClick={(e) => onPreviewReport(college, program || null, e.currentTarget, activeStatusFilter)}
                  aria-label={`Preview PDF report for ${scopeLabel}`}
                  className={BTN_PRIMARY}
                >
                  {exporting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
                  ) : (
                    <Eye className="h-3.5 w-3.5" aria-hidden />
                  )}
                  {exporting
                    ? 'Generating…'
                    : activeStatusFilter === 'NOT YET ENCODED'
                      ? 'Preview Not Yet PDF'
                      : 'Preview Report'}
                </button>
              )}
              {onDownloadReport && (
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => onDownloadReport(college, program || null, activeStatusFilter)}
                  aria-label={`Download PDF report for ${scopeLabel}`}
                  className={BTN_GHOST}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden />
                  Download PDF
                </button>
              )}
              <button type="button" onClick={copySummary} className={BTN_GHOST}>
                {copy.state === 'copied' ? (
                  <Check className="h-3.5 w-3.5" aria-hidden />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden />
                )}
                {copy.state === 'copied' ? 'Copied' : 'Copy summary'}
              </button>
              <button type="button" onClick={copyFollowUp} className={BTN_GHOST}>
                <Mail className="h-3.5 w-3.5" aria-hidden />
                Copy follow-up
              </button>
              <button
                type="button"
                disabled={visible.length === 0}
                onClick={exportFilteredXlsx}
                className={BTN_GHOST}
              >
                <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden />
                Export .xlsx
              </button>
              <button
                ref={closeRef}
                type="button"
                onClick={requestClose}
                aria-label="Close (Esc)"
                className={`rounded-md p-1.5 text-ink-2 transition duration-100 hover:bg-wash hover:text-ink active:scale-[0.98] ${RING}`}
              >
                <X className="w-4 h-4" aria-hidden />
              </button>
            </div>
          </div>
          <p className="sr-only" role="status" aria-live="polite">
            {copy.state === 'copied' ? 'Summary copied to the clipboard' : ''}
          </p>
          {copy.state === 'manual' && (
            <div className="space-y-1.5 rounded-lg border border-hair bg-surface p-3">
              <label htmlFor="copy-fallback" className="text-xs text-ink-2">
                Your browser blocked clipboard access. Select the text below and copy it (Ctrl+C).
              </label>
              <textarea
                id="copy-fallback"
                ref={manualRef}
                readOnly
                value={copy.text}
                rows={7}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full rounded border border-hair bg-panel p-2 font-mono text-xs text-ink focus:border-edge-focus focus:outline-none"
              />
            </div>
          )}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-lg border border-hair-soft bg-qa-s2 px-3.5 py-2.5 text-xs tabular-nums">
            <span className="font-semibold text-qa-ink">
              {program ? 'Program approval pipeline:' : 'Approval pipeline:'}
            </span>
            <span className="inline-flex items-center gap-1.5 text-qa-ink2">
              <span className="h-2 w-2 rounded-full bg-[#00bb7f]" aria-hidden />
              Completed: <strong className="font-mono text-qa-green-t">{approvals.completed.toLocaleString()}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 text-qa-ink2">
              <span className="h-2 w-2 rounded-full bg-[#38bdf8]" aria-hidden />
              To Dean: <strong className="font-mono text-qa-blue-t">{approvals.submittedToDean.toLocaleString()}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 text-qa-ink2">
              <span className="h-2 w-2 rounded-full bg-[#fcbb00]" aria-hidden />
              To Prog. Head:{' '}
              <strong className="font-mono text-qa-amber-t">{approvals.submittedToProgramHead.toLocaleString()}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 text-qa-ink3">
              <span className="h-2 w-2 rounded-full bg-qa-ink4" aria-hidden />
              Pending: <strong className="font-mono">{approvals.pending.toLocaleString()}</strong>
            </span>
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
                      ? `${PILL_ACTIVE} font-medium`
                      : 'border-hair bg-surface text-ink-2 hover:text-ink'
                  }`}
                >
                  {t.label} <span className="font-mono tabular-nums opacity-70">{counts[t.key]}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
            <label className="block sm:w-56">
              <span className="sr-only">Filter by academic program</span>
              <select
                value={program}
                onChange={(e) => {
                  setProgram(e.target.value);
                  setCopy({ state: 'idle', text: '' }); // a copied or shown summary is for the previous scope
                }}
                className="w-full rounded border border-hair bg-surface px-3 py-2 text-sm text-ink focus:border-edge-focus focus:outline-none"
              >
                <option value="">All programs ({programs.length})</option>
                {programs.map((p) => (
                  <option key={p} value={p}>
                    {formatProgramLabel(p)}
                  </option>
                ))}
              </select>
            </label>
            <label className="relative block sm:w-64">
              <span className="sr-only">Search by faculty, subject or section</span>
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-3"
                aria-hidden
              />
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Faculty, subject or section (/)"
                className="w-full rounded border border-hair bg-surface py-2 pl-8 pr-3 text-sm text-ink placeholder:text-ink-3 focus:border-edge-focus focus:outline-none"
              />
            </label>
            </div>
          </div>
        </div>

        <div className="typeset typeset-compact flex-1 overflow-auto">
          {visible.length === 0 ? (
            <p className="px-5 py-12 text-center text-sm text-ink-3">No faculty match this view.</p>
          ) : (
            <table className="w-full min-w-[56rem] border-separate border-spacing-0 text-left text-xs">
              <thead className="sticky top-0 z-10 bg-thead text-xs font-mono uppercase tracking-wider text-ink-3">
                <tr className="[&>*]:border-b [&>*]:border-hair">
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
                      className="transition-colors hover:bg-rowhover [&>*]:border-b [&>*]:border-hair-soft"
                    >
                      <th scope="row" className="px-4 py-3.5 align-top font-medium text-ink">
                        {i === 0 ? f.teacher : <span className="sr-only">{f.teacher}</span>}
                      </th>
                      <td className="px-4 py-3.5 align-top text-ink-2">{c.college}</td>
                      <td className="px-4 py-3.5 align-top text-ink">
                        {c.subject} <span className="font-mono text-ink-3">· {c.section}</span>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <PeriodPill stage={c.prelimStage} />
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <PeriodPill stage={c.midTermStage} />
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <PeriodPill stage={c.finalStage} />
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        {i === 0 && (
                          <span
                            className={`inline-block rounded-md px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[f.status].badge}`}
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
