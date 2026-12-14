'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Download,
  Eye,
  FileImage,
  Keyboard,
  PenLine,
  FileSpreadsheet,
  Loader2,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import {
  computeReport,
  formatSemester,
  parseRows,
  type ApprovalCounts,
  type FacultyStatus,
  type ParseError,
  type PeriodProgress,
  type RawRow,
  type Report,
  type Warning,
} from '@/lib/grade-engine';
import {
  collegeAlignmentWarnings,
  rewriteRowsByOwningCollege,
  type Grouping,
} from '@/lib/grade-engine/program-colleges';
import { formatProgramLabel } from '@/lib/grade-engine/degree-titles';
import { assertWorkbookFileSize, readFirstSheetJson } from '@/lib/xlsx-guard';
import { BTN_GHOST, BTN_PRIMARY, PILL_ACTIVE } from '@/components/buttonStyles';
import LetterheadModal from '@/components/LetterheadModal';
import SignatoriesModal from '@/components/SignatoriesModal';
import PdfPreviewModal from '@/components/PdfPreviewModal';
import ShortcutLegend from '@/components/ShortcutLegend';
import { useShortcuts } from '@/components/useShortcuts';
import { loadSignatories } from '@/lib/vpaa-report/signatories';
import { getActiveLetterhead } from '@/lib/letterhead';
import { loadStoredLetterhead } from '@/lib/letterhead/storage';
import { buildVpaaModel, reportFileName } from '@/lib/vpaa-report/model';
import DrillDownDrawer, { type DrillFilter } from './DrillDownDrawer';
import { STATUS_STYLE, STATUSES } from './status-style';

const pct = (n: number, d: number) => (d === 0 ? 0 : Math.round((n / d) * 100));

const LABEL = 'text-sm font-medium text-qa-ink3';
const RING = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link';

function StatCard({
  label,
  value,
  sub,
  badge,
  icon: Icon,
  onOpen,
}: {
  label: string;
  value: number;
  sub: string;
  badge?: { text: string; cls: string };
  icon: typeof Users;
  onOpen: (opener: HTMLElement) => void;
}) {
  return (
    <button
      type="button"
      onClick={(e) => onOpen(e.currentTarget)}
      aria-label={`${label}: ${value}. View details`}
      className={`cursor-pointer rounded-xl border border-hair bg-qa-s1 p-6 text-left transition-[transform,background-color] duration-150 ease-[cubic-bezier(.23,1,.32,1)] hover-fine:bg-qa-rowh active:scale-[0.97] ${RING}`}
    >
      <div className="flex items-center justify-between">
        <span className={LABEL}>{label}</span>
        <Icon className="h-4 w-4 text-qa-ink4" aria-hidden />
      </div>
      <div className="mt-3 flex items-baseline gap-2.5">
        <span className="tabular-nums text-[44px] font-bold leading-none tracking-[-0.04em] text-qa-ink">
          {value.toLocaleString()}
        </span>
        {badge && (
          <span className={`tabular-nums rounded-md px-2.5 py-0.5 text-sm font-medium ${badge.cls}`}>
            {badge.text}
          </span>
        )}
      </div>
      <p className="mt-2 text-sm tabular-nums text-qa-ink3">{sub}</p>
    </button>
  );
}

function PeriodBars({ periods }: { periods: PeriodProgress }) {
  const items = [
    { key: 'PRELIM', label: 'Prelim' },
    { key: 'MID TERM', label: 'Mid Term' },
    { key: 'FINAL', label: 'Final' },
  ] as const;
  return (
    <div className="rounded-xl border border-hair bg-qa-s1 p-6">
      <h3 className="text-base font-semibold text-qa-ink">Exam period progress</h3>
      <p className="mt-0.5 text-sm text-qa-ink3">
        Classes with grades submitted, out of classes that have the period.
      </p>
      <div className="mt-5 grid gap-5 sm:grid-cols-3">
        {items.map(({ key, label }) => {
          const { submitted, total } = periods[key];
          const p = pct(submitted, total);
          return (
            <div key={key}>
              <div className="flex items-baseline justify-between">
                <span className={LABEL}>{label}</span>
                <span className="tabular-nums text-sm font-medium text-qa-ink">
                  {p}% <span className="font-normal text-qa-ink3">· {submitted}/{total}</span>
                </span>
              </div>
              <div
                className="mt-2 h-2 overflow-hidden rounded-full bg-qa-track"
                role="progressbar"
                aria-label={`${label} completion`}
                aria-valuenow={p}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="qa-bar-grow h-full rounded-full bg-qa-accent"
                  style={{ width: `${p}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Below this share of submitted classes a college row is flagged in gold so it stands out. */
const LOW_COMPLETION = 50;

/** A period percentage with a 4px completion bar under it (College breakdown). */
function PeriodCell({ label, period }: { label: string; period: { submitted: number; total: number } }) {
  if (!period.total) {
    return (
      <td className="px-4 py-3.5 text-right tabular-nums text-qa-ink4">
        <span aria-label={`${label}: no classes`}>—</span>
      </td>
    );
  }
  const p = pct(period.submitted, period.total);
  const low = p < LOW_COMPLETION;
  return (
    <td className="px-4 py-3.5 text-right">
      <span className={`tabular-nums ${low ? 'font-semibold text-qa-gold-ink' : 'text-qa-ink2'}`}>{p}%</span>
      <span
        className="mt-1.5 ml-auto block h-1 w-16 overflow-hidden rounded-full bg-qa-track"
        role="progressbar"
        aria-label={`${label} completion`}
        aria-valuenow={p}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <span
          className={`block h-full rounded-full ${low ? 'bg-qa-gold' : 'bg-qa-accent'}`}
          style={{ width: `${p}%` }}
        />
      </span>
    </td>
  );
}

function Warnings({ warnings, parseErrors }: { warnings: Warning[]; parseErrors: ParseError[] }) {
  if (warnings.length === 0 && parseErrors.length === 0) return null;
  const count = warnings.length + (parseErrors.length ? 1 : 0);
  return (
    <details className="group min-w-0 rounded-xl border border-hair bg-qa-s1 text-sm">
      <summary
        className={`flex min-h-[52px] cursor-pointer list-none items-center gap-2.5 rounded-xl px-5 py-3 font-semibold text-qa-ink ${RING}`}
      >
        <AlertTriangle className="h-4 w-4 shrink-0 text-qa-amber-t" aria-hidden />
        <span className="min-w-0">
          {count} validation {count === 1 ? 'warning' : 'warnings'} — the report was still generated
        </span>
        <ChevronDown
          className="ml-auto h-4 w-4 shrink-0 text-qa-ink3 transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
          aria-hidden
        />
      </summary>
      <div className="min-w-0 space-y-5 px-5 pb-5 pt-1 text-sm text-qa-ink2">
        {warnings.map((w) => {
          const hasOwner = w.rows.some((r) => r.owner);
          const hasExam = w.rows.some((r) => r.exam);
          const hasTeacher = w.rows.some((r) => r.teacher);
          const unit = w.code === 'PLACEHOLDER_TEACHER' ? 'row' : 'class';
          return (
          <div key={w.code} className="min-w-0">
            <p className="font-medium text-qa-ink">
              {w.message} (<span className="tabular-nums">{w.rowCount}</span> {w.rowCount === 1 ? unit : unit === 'row' ? 'rows' : 'classes'})
            </p>
            {/* Own scroll region (both axes) so wide rows never widen the page on phones. */}
            <div
              role="region"
              aria-label={`${w.code === 'COLLEGE_PROGRAM_MISMATCH' ? 'College mismatch' : w.code === 'UNMAPPED_PROGRAM' ? 'Unmapped program' : 'Flagged'} rows`}
              tabIndex={0}
              className={`qa-scroll mt-2.5 max-h-64 max-w-full overflow-auto overscroll-contain rounded-lg bg-qa-s2 ${RING}`}
            >
              <table className="w-full min-w-[640px] border-separate border-spacing-0 text-left text-sm">
                <thead className="sticky top-0 z-[1] bg-qa-s3 text-xs font-semibold text-qa-ink3">
                  <tr>
                    <th scope="col" className="whitespace-nowrap px-3 py-2.5">{hasOwner ? 'MasterSoft college' : 'College'}</th>
                    {hasOwner && <th scope="col" className="whitespace-nowrap px-3 py-2.5">Owning college</th>}
                    <th scope="col" className="whitespace-nowrap px-3 py-2.5">Section</th>
                    <th scope="col" className="whitespace-nowrap px-3 py-2.5">Subject</th>
                    {hasTeacher && <th scope="col" className="whitespace-nowrap px-3 py-2.5">Instructor</th>}
                    {hasExam && <th scope="col" className="whitespace-nowrap px-3 py-2.5">Exam</th>}
                  </tr>
                </thead>
                <tbody className="text-qa-ink2">
                  {w.rows.map((r, i) => (
                    <tr key={i} className="[&>*]:border-b [&>*]:border-qa-track/60">
                      <td className="whitespace-nowrap px-3 py-2">{r.college}</td>
                      {hasOwner && <td className="whitespace-nowrap px-3 py-2">{r.owner}</td>}
                      <td className="whitespace-nowrap px-3 py-2 tabular-nums">{r.section}</td>
                      <td className="whitespace-nowrap px-3 py-2">{r.subject}</td>
                      {hasTeacher && <td className="whitespace-nowrap px-3 py-2">{r.teacher}</td>}
                      {hasExam && <td className="whitespace-nowrap px-3 py-2">{r.exam}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          );
        })}
        {parseErrors.length > 0 && (
          <div>
            <p className="font-medium text-qa-ink">
              <span className="tabular-nums">{parseErrors.length}</span>{' '}
              {parseErrors.length === 1 ? 'row was' : 'rows were'} skipped (not valid MasterSoft rows)
            </p>
            <ul className="qa-scroll mt-2 max-h-40 space-y-0.5 overflow-auto overscroll-contain">
              {parseErrors.slice(0, 100).map((e) => (
                <li key={e.row}>
                  Row <span className="tabular-nums">{e.row}</span>: {e.message}
                </li>
              ))}
              {parseErrors.length > 100 && <li>…and {parseErrors.length - 100} more</li>}
            </ul>
          </div>
        )}
      </div>
    </details>
  );
}

export default function GradeReportPage() {
  const [rows, setRows] = useState<RawRow[]>([]);
  // "faculty" keeps MasterSoft's College Name (who to chase); "section" counts faculty under the college that
  // owns each section's program (who teaches that college's students). The choice is remembered per browser.
  const [grouping, setGrouping] = useState<Grouping>('faculty');
  useEffect(() => {
    try {
      if (window.localStorage.getItem('grade-report-grouping') === 'section') setGrouping('section');
    } catch {
      /* storage blocked: stay on the default */
    }
  }, []);
  const viewRows = useMemo(() => (grouping === 'section' ? rewriteRowsByOwningCollege(rows) : rows), [rows, grouping]);
  const report: Report | null = useMemo(() => (rows.length ? computeReport(viewRows) : null), [rows.length, viewRows]);
  const alignmentWarnings = useMemo(() => collegeAlignmentWarnings(rows, grouping), [rows, grouping]);
  const [drill, setDrill] = useState<DrillFilter | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const [showLetterhead, setShowLetterhead] = useState(false);
  const [showSignatories, setShowSignatories] = useState(false);
  const signatoriesOpenerRef = useRef<HTMLElement | null>(null);
  const letterheadOpenerRef = useRef<HTMLElement | null>(null);
  const [parseErrors, setParseErrors] = useState<ParseError[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ blob: Blob; fileName: string; title?: string } | null>(null);
  const previewOpenerRef = useRef<HTMLElement | null>(null);
  // Letterhead nudge: whether a custom letterhead is saved, and the preview scope to reopen after setting one.
  const [hasCustomLetterhead, setHasCustomLetterhead] = useState(true);
  const lastPreviewScope = useRef<{
    college?: string | null;
    program?: string | null;
    statusFilter?: FacultyStatus;
  }>({});
  const reopenPreviewAfterLetterhead = useRef(false);
  const [showLegend, setShowLegend] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const semester = useMemo(() => formatSemester(rows), [rows]);

  // Sticky export bar: shown once the file toolbar has scrolled up under the app header.
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [showStickyBar, setShowStickyBar] = useState(false);
  useEffect(() => {
    const el = toolbarRef.current;
    if (!el) {
      setShowStickyBar(false);
      return;
    }
    const HEADER = 44; // AppChrome IDE tab bar height (h-11)
    const io = new IntersectionObserver(
      ([entry]) => setShowStickyBar(!entry.isIntersecting && entry.boundingClientRect.top < HEADER),
      { rootMargin: `-${HEADER}px 0px 0px 0px` },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [rows.length]);

  // The PDF library is loaded on demand so it never weighs on the initial page load.
  // Everything is built in the browser from the rows already in memory; nothing is uploaded.
  const buildPdfBlob = useCallback(
    async (college?: string | null, program?: string | null, statusFilter?: FacultyStatus) => {
      await new Promise((resolve) => requestAnimationFrame(resolve)); // let the button repaint first
      const { renderVpaaPdfBlob } = await import('@/lib/vpaa-report/pdf');
      const model = buildVpaaModel(viewRows, new Date(), college ?? undefined, program ?? undefined, grouping, statusFilter);
      const letterhead = await getActiveLetterhead(); // saved custom one, else the bundled CICT default
      const blob = renderVpaaPdfBlob(model, { letterhead: letterhead ?? undefined, signatories: loadSignatories() });
      const statusLabel = statusFilter ? STATUS_STYLE[statusFilter].label : undefined;
      return {
        blob,
        fileName: reportFileName(model.semester, model.college, model.program, model.grouping, model.statusFilter),
        title:
          model.college || model.program || model.statusFilter || model.grouping === 'section'
            ? `Report Preview — ${[
                model.college ?? (model.statusFilter ? 'All Colleges' : undefined),
                model.program ? formatProgramLabel(model.program) : undefined,
                statusLabel,
                model.grouping === 'section' ? 'By teaching section' : undefined,
              ]
                .filter(Boolean)
                .join(' · ')}`
            : undefined,
      };
    },
    [viewRows, grouping],
  );

  const previewReport = useCallback(
    async (
      opener: HTMLElement | null,
      college?: string | null,
      program?: string | null,
      statusFilter?: FacultyStatus,
    ) => {
      previewOpenerRef.current = opener;
      lastPreviewScope.current = { college, program, statusFilter };
      setExporting(true);
      setExportError(null);
      try {
        const [built, stored] = await Promise.all([
          buildPdfBlob(college, program, statusFilter),
          loadStoredLetterhead().catch(() => null),
        ]);
        setHasCustomLetterhead(Boolean(stored));
        setPreview(built);
      } catch {
        setExportError('The PDF could not be generated. Choose the file again and retry.');
      } finally {
        setExporting(false);
      }
    },
    [buildPdfBlob],
  );

  const downloadReport = useCallback(
    async (college?: string | null, program?: string | null, statusFilter?: FacultyStatus) => {
      setExporting(true);
      setExportError(null);
      try {
        const { blob, fileName: outName } = await buildPdfBlob(college, program, statusFilter);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = outName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch {
        setExportError('The PDF could not be generated. Choose the file again and retry.');
      } finally {
        setExporting(false);
      }
    },
    [buildPdfBlob],
  );

  const openDrill = useCallback((filter: DrillFilter, opener: HTMLElement | null) => {
    openerRef.current = opener;
    setDrill(filter);
  }, []);

  // Restore focus to whatever opened the drawer once it has unmounted.
  const closeDrill = useCallback(() => {
    setDrill(null);
    requestAnimationFrame(() => {
      const el = openerRef.current;
      if (el && el.isConnected) el.focus();
    });
  }, []);

  // Keyboard shortcuts. The drawer owns "/" and its own "p"; here "p" previews the full report when no
  // drawer is open, and "?" toggles the legend. Off while any of the three modals is open.
  const modalOpen = Boolean(preview) || showLetterhead || showSignatories;
  useShortcuts(
    {
      p: () => {
        if (drill || !report || exporting) return false;
        void previewReport(document.activeElement as HTMLElement | null, null, null);
      },
      '?': () => setShowLegend((v) => !v),
    },
    !modalOpen,
  );

  const handleFile = useCallback((file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!/\.xlsx?$/i.test(file.name)) {
      setError('Unsupported file type. Please choose a MasterSoft export (.xlsx or .xls).');
      return;
    }
    try {
      assertWorkbookFileSize(file.size); // before reading, so an oversized file is never loaded
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That file is too large.');
      return;
    }
    setBusy(true);
    const reader = new FileReader();
    reader.onerror = () => {
      setBusy(false);
      setError('The file could not be read.');
    };
    reader.onload = () => {
      try {
        const raw = readFirstSheetJson(reader.result as ArrayBuffer);
        const { rows: parsed, errors } = parseRows(raw);
        if (parsed.length === 0) {
          throw new Error(
            'No valid rows found. Check that the first sheet has the 12 MasterSoft columns (Session, College Name, … Date (Dean)).',
          );
        }
        setRows(parsed);
        setParseErrors(errors);
        setFileName(file.name);
      } catch (e) {
        setRows([]);
        setError(e instanceof Error ? e.message : 'The file could not be parsed.');
      } finally {
        setBusy(false);
      }
    };
    reader.readAsArrayBuffer(file);
  }, []);

  const reset = () => {
    setRows([]);
    setDrill(null);
    setExportError(null);
    setParseErrors([]);
    setFileName(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const changeGrouping = (g: Grouping) => {
    if (g === grouping) return;
    setGrouping(g);
    setDrill(null); // college names change, so an open drill-down would point at the wrong list
    try {
      window.localStorage.setItem('grade-report-grouping', g);
    } catch {
      /* storage blocked: the choice just is not remembered */
    }
  };

  const u = report?.university;

  return (
    <>
    <div className="space-y-8">
      <div className="space-y-4">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-qa-ink3">
          <Link href="/" className={`rounded hover-fine:text-qa-ink ${RING}`}>
            Tools
          </Link>
          <ChevronRight className="h-4 w-4" aria-hidden />
          <span className="font-medium text-qa-ink2">Grade report</span>
        </nav>
        <div className="space-y-2">
          <h1 className="text-[28px] font-bold tracking-[-0.02em] text-qa-ink sm:text-[32px]">
            MasterSoft Grade Encoding Report
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-qa-ink3 sm:text-base">
            Choose a MasterSoft export to review faculty encoding progress by college and exam period, then export a
            VPAA-ready A4 PDF.
          </p>
        </div>

        {/* 3-step progress row */}
        <ol className="flex flex-wrap items-center gap-2 pt-1 text-sm">
          <li
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-md px-4 font-medium ${
              !report ? 'bg-qa-ink text-qa-bg' : 'bg-qa-green-b text-qa-green-t'
            }`}
          >
            <span>1. Choose file</span>
          </li>
          <ChevronRight className="h-4 w-4 text-qa-ink4" aria-hidden />
          <li
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-md px-4 font-medium ${
              report && !preview ? 'bg-qa-ink text-qa-bg' : preview ? 'bg-qa-green-b text-qa-green-t' : 'bg-qa-s3 text-qa-ink4'
            }`}
          >
            <span>2. Review progress</span>
          </li>
          <ChevronRight className="h-4 w-4 text-qa-ink4" aria-hidden />
          <li>
            <button
              type="button"
              disabled={!report || exporting}
              onClick={(e) => report && void previewReport(e.currentTarget)}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-md px-4 font-medium transition-colors ${RING} ${
                preview
                  ? 'bg-qa-ink text-qa-bg'
                  : report
                    ? 'bg-qa-s3 text-qa-ink hover-fine:bg-qa-hov'
                    : 'bg-qa-s3 text-qa-ink4 opacity-60 cursor-not-allowed'
              }`}
            >
              <span>3. Export VPAA PDF</span>
            </button>
          </li>
        </ol>
      </div>

      {!report && (
        <div className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFile(e.dataTransfer.files[0]);
            }}
            className={`flex flex-col items-center justify-center gap-4 rounded-xl px-6 py-14 text-center transition-[background-color,box-shadow] duration-150 ${
              dragging ? 'bg-qa-gold-soft ring-2 ring-qa-link' : 'bg-qa-s1'
            }`}
          >
            {busy ? (
              <Loader2 className="h-12 w-12 animate-spin motion-reduce:animate-none text-qa-link" aria-hidden />
            ) : (
              <UploadCloud className="h-12 w-12 text-qa-ink3" aria-hidden />
            )}
            <div className="space-y-1.5">
              <p className="text-base font-semibold text-qa-ink">
                {busy ? 'Reading workbook…' : 'Drop your MasterSoft Excel export here'}
              </p>
              <p className="text-sm text-qa-ink3">
                Excel .xlsx or .xls. It&apos;s read in your browser and never uploaded.
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              className={BTN_PRIMARY}
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden />
              Choose file
            </button>
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
              className="sr-only"
              aria-label="Choose MasterSoft Excel export"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </div>

          {error && (
            <p
              role="alert"
              className="flex items-start gap-2.5 rounded-lg bg-qa-red-b px-4 py-3 text-sm font-medium text-qa-red-t"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>{error}</span>
            </p>
          )}

          {/* Report settings row before a file is chosen */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hair bg-qa-s1 px-6 py-4 text-sm">
            <p className="text-qa-ink3">
              <strong className="font-semibold text-qa-ink">Report settings:</strong> Letterhead ready (CICT default or
              custom) · Signatories: 2 set
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  letterheadOpenerRef.current = e.currentTarget;
                  setShowLetterhead(true);
                }}
                className={BTN_GHOST}
              >
                <FileImage className="h-4 w-4" aria-hidden />
                Edit letterhead
              </button>
              <button
                type="button"
                onClick={(e) => {
                  signatoriesOpenerRef.current = e.currentTarget;
                  setShowSignatories(true);
                }}
                className={BTN_GHOST}
              >
                <PenLine className="h-4 w-4" aria-hidden />
                Edit signatories
              </button>
            </div>
          </div>
        </div>
      )}

      {report && u && (
        <div className="space-y-6">
          <div
            ref={toolbarRef}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hair bg-qa-s1 p-4 text-sm text-qa-ink3"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <FileSpreadsheet className="h-4 w-4 shrink-0 text-qa-ink4" aria-hidden />
              <span className="truncate font-medium text-qa-ink">{fileName}</span>
            </span>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={(e) => previewReport(e.currentTarget)}
                disabled={exporting}
                className={BTN_PRIMARY}
              >
                {exporting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
                ) : (
                  <Eye className="w-3.5 h-3.5" aria-hidden />
                )}
                {exporting ? 'Generating…' : 'Preview Report'}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  letterheadOpenerRef.current = e.currentTarget;
                  setShowLetterhead(true);
                }}
                className={BTN_GHOST}
              >
                <FileImage className="w-3.5 h-3.5" aria-hidden />
                Manage Letterhead
              </button>
              <button
                type="button"
                onClick={(e) => {
                  signatoriesOpenerRef.current = e.currentTarget;
                  setShowSignatories(true);
                }}
                className={BTN_GHOST}
              >
                <PenLine className="w-3.5 h-3.5" aria-hidden />
                Signatories
              </button>
              <button type="button" onClick={() => setShowLegend((v) => !v)} className={BTN_GHOST} aria-label="Keyboard shortcuts (?)">
                <Keyboard className="w-3.5 h-3.5" aria-hidden />
                Shortcuts
              </button>
              <button
                type="button"
                onClick={reset}
                className={BTN_GHOST}
              >
                <X className="w-3.5 h-3.5" aria-hidden />
                Choose another file
              </button>
            </div>
          </div>
          {exportError && (
            <p
              role="alert"
              className="flex items-start gap-2.5 rounded-lg bg-qa-red-b px-4 py-3 text-sm font-medium text-qa-red-t"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              {exportError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-hair bg-qa-s1 p-5 text-sm text-qa-ink3">
            <div className="min-w-0 max-w-xl space-y-0.5">
              <p className="font-semibold text-qa-ink">Group colleges by</p>
              <p>
                {grouping === 'faculty'
                  ? 'Faculty are listed under the college MasterSoft tags them to. Use this to follow up with deans.'
                  : 'Faculty are counted under the college that owns the sections they teach. Special Class and unmapped codes keep their MasterSoft college.'}
              </p>
            </div>
            <div role="group" aria-label="Group colleges by" className="inline-flex rounded-md bg-qa-s3 p-1">
              {([
                ['faculty', 'MasterSoft faculty college'],
                ['section', 'Teaching section college'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={grouping === key}
                  onClick={() => changeGrouping(key)}
                  className={`min-h-[40px] rounded-md px-4 text-sm font-medium transition-colors duration-150 ${RING} ${
                    grouping === key ? 'bg-qa-ink text-qa-bg' : 'text-qa-ink2 hover-fine:text-qa-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <Warnings warnings={[...report.warnings, ...alignmentWarnings]} parseErrors={parseErrors} />

          <section aria-label="Summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Unique Faculty"
              value={u.total}
              icon={Users}
              sub="Counted once even if they teach in several colleges"
              onOpen={(el) => openDrill({ status: 'ALL', college: null }, el)}
            />
            {STATUSES.map((s) => {
              const st = STATUS_STYLE[s];
              return (
                <StatCard
                  key={s}
                  label={st.label}
                  value={u.counts[s]}
                  icon={st.icon}
                  badge={{ text: `${pct(u.counts[s], u.total)}%`, cls: st.badge }}
                  sub={`of ${u.total.toLocaleString()} unique faculty`}
                  onOpen={(el) => openDrill({ status: s, college: null }, el)}
                />
              );
            })}
          </section>

          <PeriodBars periods={u.periods} />

          {/* Submission & Approval Pipeline */}
          {(() => {
            const a: ApprovalCounts = u.approvals;
            const submitted = a.completed + a.submittedToDean + a.submittedToProgramHead;
            const pctStr = (n: number) => (a.total === 0 ? '0%' : `${((n / a.total) * 100).toFixed(1)}%`);
            const widthPct = (n: number) => (a.total === 0 ? 0 : (n / a.total) * 100);
            const tiles = [
              {
                label: 'Completed',
                count: a.completed,
                share: pctStr(a.completed),
                sub: 'Approved by Dean',
                dot: '#00bb7f',
                tone: 'text-qa-green-t',
              },
              {
                label: 'Submitted to the Dean',
                count: a.submittedToDean,
                share: pctStr(a.submittedToDean),
                sub: 'Pending on Dean',
                dot: '#38bdf8',
                tone: 'text-qa-blue-t',
              },
              {
                label: 'Submitted to the Program Head',
                count: a.submittedToProgramHead,
                share: pctStr(a.submittedToProgramHead),
                sub: 'Pending on Academic Supervisor',
                dot: '#fcbb00',
                tone: 'text-qa-amber-t',
              },
            ];
            return (
              <section
                aria-label="Submission and approval pipeline"
                className="space-y-4 rounded-xl border border-hair bg-qa-s1 p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-base font-semibold text-qa-ink">Submission &amp; approval pipeline</h3>
                  <p className="font-mono text-xs text-qa-ink3 tabular-nums">
                    {submitted.toLocaleString()} submitted / {a.total.toLocaleString()} exam rows ·{' '}
                    {a.pending.toLocaleString()} not yet submitted
                  </p>
                </div>

                <div
                  className="flex h-2.5 w-full overflow-hidden rounded-full bg-qa-track"
                  role="img"
                  aria-label={`Completed ${pctStr(a.completed)}, Submitted to Dean ${pctStr(a.submittedToDean)}, Submitted to Program Head ${pctStr(a.submittedToProgramHead)}`}
                >
                  {a.completed > 0 && (
                    <div
                      className="h-full bg-[#00bb7f]"
                      style={{ width: `${widthPct(a.completed)}%` }}
                    />
                  )}
                  {a.submittedToDean > 0 && (
                    <div
                      className="h-full bg-[#38bdf8]"
                      style={{ width: `${widthPct(a.submittedToDean)}%` }}
                    />
                  )}
                  {a.submittedToProgramHead > 0 && (
                    <div
                      className="h-full bg-[#fcbb00]"
                      style={{ width: `${widthPct(a.submittedToProgramHead)}%` }}
                    />
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  {tiles.map((t) => (
                    <div
                      key={t.label}
                      className="space-y-1.5 rounded-lg border border-hair-soft bg-qa-s2 p-4"
                    >
                      <p className="flex items-center gap-2 text-xs font-medium text-qa-ink2">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: t.dot }}
                          aria-hidden
                        />
                        <span>{t.label}</span>
                      </p>
                      <p className="flex items-baseline gap-2 tabular-nums">
                        <span className={`font-mono text-2xl font-bold tracking-tight ${t.tone}`}>
                          {t.count.toLocaleString()}
                        </span>
                        <span className="font-mono text-xs text-qa-ink3">({t.share})</span>
                      </p>
                      <p className="text-xs text-qa-ink4">{t.sub}</p>
                    </div>
                  ))}
                </div>
              </section>
            );
          })()}

          <section
            aria-label="College breakdown"
            className="overflow-hidden rounded-xl border border-hair bg-qa-s1 p-2 sm:p-4"
          >
            <div className="px-4 py-4">
              <h3 className="text-base font-semibold text-qa-ink">College breakdown</h3>
              <p className="mt-0.5 text-sm text-qa-ink3">
                Click any college to inspect its faculty and preview or download a college-specific report.
              </p>
            </div>
            {/* Bounded scroll container so the sticky header has something to stick within. */}
            <div className="max-h-[32rem] overflow-auto">
              <table className="w-full min-w-[980px] border-separate border-spacing-0 text-left text-sm">
                <thead className="sticky top-0 z-10 bg-qa-s2 text-xs font-medium text-qa-ink3">
                  <tr>
                    <th scope="col" className="rounded-l-lg px-4 py-3 font-medium">College name</th>
                    <th scope="col" className="px-3 py-3 font-medium text-right">Faculty</th>
                    <th scope="col" className="px-3 py-3 font-medium text-right">Fully</th>
                    <th scope="col" className="px-3 py-3 font-medium text-right">Partial</th>
                    <th scope="col" className="px-3 py-3 font-medium text-right">Not yet</th>
                    <th scope="col" className="px-3 py-3 font-medium text-right">Prelim %</th>
                    <th scope="col" className="px-3 py-3 font-medium text-right">Mid Term %</th>
                    <th scope="col" className="px-3 py-3 font-medium text-right">Final %</th>
                    <th scope="col" className="px-3 py-3 font-medium text-right">Completed</th>
                    <th scope="col" className="px-3 py-3 font-medium text-right">@ Dean</th>
                    <th scope="col" className="rounded-r-lg px-3 py-3 font-medium text-right">@ Prog. Head</th>
                  </tr>
                </thead>
                <tbody>
                  {report.colleges.map((c) => (
                    <tr
                      key={c.college}
                      onClick={(e) =>
                        openDrill(
                          { status: 'ALL', college: c.college },
                          e.currentTarget.querySelector('button'),
                        )
                      }
                      className="cursor-pointer transition-colors hover-fine:bg-qa-rowh [&>*]:border-b [&>*]:border-qa-track/60"
                    >
                      <th scope="row" className="px-4 py-3.5 font-medium">
                        <button
                          type="button"
                          aria-label={`View faculty in ${c.college}`}
                          className={`rounded text-left text-qa-ink ${RING}`}
                        >
                          {c.college}
                        </button>
                      </th>
                      <td className="px-3 py-3.5 text-right tabular-nums font-medium text-qa-ink">{c.total}</td>
                      {STATUSES.map((s) => (
                        <td key={s} className="px-3 py-3.5 text-right">
                          <span
                            className={`inline-block min-w-9 rounded-md px-2 py-0.5 text-center tabular-nums font-medium ${
                              c.counts[s] > 0 ? STATUS_STYLE[s].cell : 'text-qa-ink4'
                            }`}
                          >
                            {c.counts[s]}
                          </span>
                        </td>
                      ))}
                      <PeriodCell label={`${c.college} Prelim`} period={c.periods.PRELIM} />
                      <PeriodCell label={`${c.college} Mid Term`} period={c.periods['MID TERM']} />
                      <PeriodCell label={`${c.college} Final`} period={c.periods.FINAL} />
                      <td className="px-3 py-3.5 text-right font-mono text-xs font-semibold tabular-nums text-qa-green-t">
                        {c.approvals.completed.toLocaleString()}
                      </td>
                      <td
                        className={`px-3 py-3.5 text-right font-mono text-xs font-semibold tabular-nums ${
                          c.approvals.submittedToDean > 0 ? 'text-qa-blue-t' : 'text-qa-ink4'
                        }`}
                      >
                        {c.approvals.submittedToDean.toLocaleString()}
                      </td>
                      <td
                        className={`px-3 py-3.5 text-right font-mono text-xs font-semibold tabular-nums ${
                          c.approvals.submittedToProgramHead > 0 ? 'text-qa-amber-t' : 'text-qa-ink4'
                        }`}
                      >
                        {c.approvals.submittedToProgramHead.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="px-4 py-3 text-sm text-qa-ink3">
              College rows sum to more than the university total when faculty teach in several colleges. Period figures
              under {LOW_COMPLETION}% are marked in gold.{' '}
              <strong className="font-medium text-qa-ink2">Completed</strong> = approved by Program Head &amp; Dean ·{' '}
              <strong className="font-medium text-qa-ink2">@ Dean</strong> = pending Dean approval ·{' '}
              <strong className="font-medium text-qa-ink2">@ Prog. Head</strong> = pending Program Head (Academic Supervisor) review.
            </p>
          </section>
        </div>
      )}

      <section className="rounded-xl border border-hair bg-qa-s1 p-7 sm:p-8 space-y-6">
        <h2 className="text-base font-semibold text-qa-ink">How classes are counted</h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <ul className="space-y-3 text-sm leading-relaxed text-qa-ink2">
            <li>
              <strong className="font-semibold text-qa-ink">Standard courses</strong> are complete when Prelim, Mid Term
              and Final are all <em>Submitted</em>.
            </li>
            <li>
              <strong className="font-semibold text-qa-ink">Graduate, thesis and capstone courses</strong> only have a
              Final period in MasterSoft. They are complete once Final is <em>Submitted</em>, and are not penalised for
              the missing periods.
            </li>
            <li>
              Rows listing &ldquo;TO BE ANNOUNCED&rdquo; as the instructor are flagged and left out of the counts.
            </li>
          </ul>
          <div className="space-y-3">
            {[
              {
                dot: '#10b981',
                title: 'Fully encoded',
                desc: 'Every assigned class has all required examination periods submitted.',
              },
              {
                dot: '#f59e0b',
                title: 'Partially encoded',
                desc: 'At least one examination period is submitted, with one or more still pending.',
              },
              {
                dot: '#f43f5e',
                title: 'Not yet encoded',
                desc: 'No examination periods have been submitted for any assigned class.',
              },
            ].map((item) => (
              <div key={item.title} className="flex items-start gap-3 rounded-lg bg-qa-s2 p-4 text-sm">
                <span
                  className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.dot }}
                  aria-hidden
                />
                <div>
                  <p className="font-semibold text-qa-ink">{item.title}</p>
                  <p className="text-qa-ink3">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
    {/* Sticky export bar: sits under the 44px IDE tab bar and right of the 232px explorer (AppChrome), no blur. */}
    {report && showStickyBar && (
      <div
        role="region"
        aria-label="Report actions"
        className="qa-sticky-bar fixed inset-x-0 top-11 z-30 border-b border-hair bg-qa-bar lg:left-[232px]"
      >
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <FileSpreadsheet className="hidden h-4 w-4 shrink-0 text-qa-ink4 sm:block" aria-hidden />
            <span className="truncate text-sm font-semibold text-qa-ink">{semester || fileName}</span>
            <span className="hidden shrink-0 rounded-md bg-qa-s3 px-2.5 py-0.5 text-xs font-semibold text-qa-ink2 md:inline-flex">
              {grouping === 'faculty' ? 'By MasterSoft faculty college' : 'By teaching section college'}
            </span>
            {exportError && (
              <span role="alert" className="hidden truncate text-xs font-medium text-qa-red-t lg:inline">
                {exportError}
              </span>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={(e) => previewReport(e.currentTarget)}
              disabled={exporting}
              className={BTN_PRIMARY}
            >
              {exporting ? (
                <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />
              ) : (
                <Eye className="h-4 w-4" aria-hidden />
              )}
              <span className="sm:hidden">Preview</span>
              <span className="hidden sm:inline">Preview VPAA PDF</span>
            </button>
            <button
              type="button"
              onClick={() => void downloadReport()}
              disabled={exporting}
              aria-label="Download PDF"
              className={BTN_GHOST}
            >
              <Download className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">Download PDF</span>
            </button>
          </div>
        </div>
      </div>
    )}
    {/* Outside the space-y container: its sibling margin would push this fixed dialog 32px down. */}
    {drill && (
      <DrillDownDrawer
        rows={viewRows}
        initial={drill}
        onClose={closeDrill}
        onPreviewReport={(college, program, opener, statusFilter) =>
          previewReport(opener, college, program, statusFilter)
        }
        onDownloadReport={(college, program, statusFilter) => downloadReport(college, program, statusFilter)}
        exporting={exporting}
        suspended={modalOpen || showLegend}
      />
    )}
    {showLegend && <ShortcutLegend onClose={() => setShowLegend(false)} />}
    {preview && (
      <PdfPreviewModal
        blob={preview.blob}
        fileName={preview.fileName}
        title={preview.title}
        letterheadNudge={!hasCustomLetterhead}
        onSetLetterhead={() => {
          reopenPreviewAfterLetterhead.current = true;
          letterheadOpenerRef.current = previewOpenerRef.current;
          setPreview(null);
          setShowLetterhead(true);
        }}
        onClose={() => {
          setPreview(null);
          requestAnimationFrame(() => previewOpenerRef.current?.focus());
        }}
      />
    )}
    {showSignatories && (
      <SignatoriesModal
        onClose={() => {
          setShowSignatories(false);
          requestAnimationFrame(() => signatoriesOpenerRef.current?.focus());
        }}
      />
    )}
    {showLetterhead && (
      <LetterheadModal
        onClose={() => {
          setShowLetterhead(false);
          if (reopenPreviewAfterLetterhead.current) {
            // Came from the preview nudge: rebuild the same preview so the new letterhead shows right away.
            reopenPreviewAfterLetterhead.current = false;
            const { college, program, statusFilter } = lastPreviewScope.current;
            void previewReport(previewOpenerRef.current, college, program, statusFilter);
            return;
          }
          requestAnimationFrame(() => letterheadOpenerRef.current?.focus());
        }}
      />
    )}
    </>
  );
}
