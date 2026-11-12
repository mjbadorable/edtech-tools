'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { read, utils } from 'xlsx';
import {
  AlertTriangle,
  ChevronDown,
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
  parseRows,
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
import { BTN_GHOST, BTN_PRIMARY, PILL_ACTIVE } from '@/components/buttonStyles';
import LetterheadModal from '@/components/LetterheadModal';
import SignatoriesModal from '@/components/SignatoriesModal';
import PdfPreviewModal from '@/components/PdfPreviewModal';
import ShortcutLegend from '@/components/ShortcutLegend';
import { useShortcuts } from '@/components/useShortcuts';
import { loadSignatories } from '@/lib/vpaa-report/signatories';
import { getActiveLetterhead } from '@/lib/letterhead';
import { buildVpaaModel, reportFileName } from '@/lib/vpaa-report/model';
import DrillDownDrawer, { type DrillFilter } from './DrillDownDrawer';
import { STATUS_STYLE, STATUSES } from './status-style';

const pct = (n: number, d: number) => (d === 0 ? 0 : Math.round((n / d) * 100));

const LABEL = 'text-[11px] font-mono uppercase tracking-wider text-ink-3';
const RING = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-focusring';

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
      className={`cursor-pointer rounded-xl border border-hair bg-surface p-5 text-left transition duration-150 hover:border-hair-strong hover:bg-surface-hover active:scale-[0.98] ${RING}`}
    >
      <div className="flex items-center justify-between">
        <span className={LABEL}>{label}</span>
        <Icon className="w-4 h-4 text-ink-3" aria-hidden />
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="font-mono tabular-nums text-3xl font-semibold tracking-tight text-ink">
          {value.toLocaleString()}
        </span>
        {badge && (
          <span className={`font-mono tabular-nums text-[11px] font-medium px-2 py-0.5 rounded-full ${badge.cls}`}>
            {badge.text}
          </span>
        )}
      </div>
      <p className="mt-1.5 text-xs font-mono tabular-nums text-ink-2">{sub}</p>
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
    <div className="rounded-xl border border-hair bg-surface p-5">
      <h3 className="text-base font-medium tracking-tight text-ink">Exam Period Progress</h3>
      <p className="text-xs text-ink-2 mt-0.5">
        Classes with grades submitted, out of classes that have the period.
      </p>
      <div className="mt-4 grid gap-5 sm:grid-cols-3">
        {items.map(({ key, label }) => {
          const { submitted, total } = periods[key];
          const p = pct(submitted, total);
          return (
            <div key={key}>
              <div className="flex items-baseline justify-between">
                <span className={LABEL}>{label}</span>
                <span className="font-mono tabular-nums text-xs text-ink">
                  {p}% <span className="text-ink-3">· {submitted}/{total}</span>
                </span>
              </div>
              <div
                className="mt-2 h-1.5 overflow-hidden rounded-full bg-hair"
                role="progressbar"
                aria-label={`${label} completion`}
                aria-valuenow={p}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                {/* GPU-composited: scales a full-width bar from the left instead of animating width. */}
                <div
                  className="h-full w-full origin-left bg-accent transition-transform duration-200 ease-out"
                  style={{ transform: `scaleX(${p / 100})` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Warnings({ warnings, parseErrors }: { warnings: Warning[]; parseErrors: ParseError[] }) {
  if (warnings.length === 0 && parseErrors.length === 0) return null;
  const count = warnings.length + (parseErrors.length ? 1 : 0);
  return (
    <details className="group rounded-xl border border-hair bg-surface text-sm">
      <summary
        className={`flex cursor-pointer list-none items-center gap-2 px-4 py-3 font-medium text-ink ${RING}`}
      >
        <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500" aria-hidden />
        <span>
          {count} validation {count === 1 ? 'warning' : 'warnings'} — the report was still generated
        </span>
        <ChevronDown
          className="ml-auto w-4 h-4 text-ink-2 transition-transform duration-150 group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="space-y-4 border-t border-hair px-4 py-3 text-xs text-ink-2">
        {warnings.map((w) => {
          const hasOwner = w.rows.some((r) => r.owner);
          const hasExam = w.rows.some((r) => r.exam);
          const hasTeacher = w.rows.some((r) => r.teacher);
          const unit = w.code === 'PLACEHOLDER_TEACHER' ? 'row' : 'class';
          return (
          <div key={w.code}>
            <p className="font-medium text-ink">
              {w.message} (<span className="font-mono tabular-nums">{w.rowCount}</span> {w.rowCount === 1 ? unit : unit === 'row' ? 'rows' : 'classes'})
            </p>
            <div className="mt-2 max-h-56 overflow-auto rounded-md border border-hair bg-panel">
              <table className="w-full border-separate border-spacing-0 text-left">
                <thead className="sticky top-0 bg-thead text-[11px] font-mono uppercase tracking-wider text-ink-3">
                  <tr className="[&>*]:border-b [&>*]:border-hair">
                    <th className="px-3 py-2 font-medium">{hasOwner ? 'MasterSoft college' : 'College'}</th>
                    {hasOwner && <th className="px-3 py-2 font-medium">Owning college</th>}
                    <th className="px-3 py-2 font-medium">Section</th>
                    <th className="px-3 py-2 font-medium">Subject</th>
                    {hasTeacher && <th className="px-3 py-2 font-medium">Instructor</th>}
                    {hasExam && <th className="px-3 py-2 font-medium">Exam</th>}
                  </tr>
                </thead>
                <tbody>
                  {w.rows.map((r, i) => (
                    <tr key={i} className="[&>*]:border-b [&>*]:border-hair-soft">
                      <td className="px-3 py-2">{r.college}</td>
                      {hasOwner && <td className="px-3 py-2">{r.owner}</td>}
                      <td className="px-3 py-2 font-mono">{r.section}</td>
                      <td className="px-3 py-2">{r.subject}</td>
                      {hasTeacher && <td className="px-3 py-2">{r.teacher}</td>}
                      {hasExam && <td className="px-3 py-2">{r.exam}</td>}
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
            <p className="font-medium text-ink">
              <span className="font-mono tabular-nums">{parseErrors.length}</span>{' '}
              {parseErrors.length === 1 ? 'row was' : 'rows were'} skipped (not valid MasterSoft rows)
            </p>
            <ul className="mt-2 max-h-40 space-y-0.5 overflow-auto">
              {parseErrors.slice(0, 100).map((e) => (
                <li key={e.row}>
                  Row <span className="font-mono tabular-nums">{e.row}</span>: {e.message}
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
  const [showLegend, setShowLegend] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // The PDF library is loaded on demand so it never weighs on the initial page load.
  // Everything is built in the browser from the rows already in memory; nothing is uploaded.
  const buildPdfBlob = useCallback(async (college?: string | null, program?: string | null) => {
    await new Promise((resolve) => requestAnimationFrame(resolve)); // let the button repaint first
    const { renderVpaaPdfBlob } = await import('@/lib/vpaa-report/pdf');
    const model = buildVpaaModel(viewRows, new Date(), college ?? undefined, program ?? undefined, grouping);
    const letterhead = await getActiveLetterhead(); // saved custom one, else the bundled CICT default
    const blob = renderVpaaPdfBlob(model, { letterhead: letterhead ?? undefined, signatories: loadSignatories() });
    return {
      blob,
      fileName: reportFileName(model.semester, model.college, model.program, model.grouping),
      title:
        model.college || model.program || model.grouping === 'section'
          ? `Report Preview — ${[
              model.college,
              model.program ? formatProgramLabel(model.program) : undefined,
              model.grouping === 'section' ? 'By teaching section' : undefined,
            ]
              .filter(Boolean)
              .join(' · ')}`
          : undefined,
    };
  }, [viewRows, grouping]);

  const previewReport = useCallback(async (opener: HTMLElement | null, college?: string | null, program?: string | null) => {
    previewOpenerRef.current = opener;
    setExporting(true);
    setExportError(null);
    try {
      setPreview(await buildPdfBlob(college, program));
    } catch {
      setExportError('The PDF could not be generated. Re-upload the file and try again.');
    } finally {
      setExporting(false);
    }
  }, [buildPdfBlob]);

  const downloadReport = useCallback(async (college?: string | null, program?: string | null) => {
    setExporting(true);
    setExportError(null);
    try {
      const { blob, fileName: outName } = await buildPdfBlob(college, program);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = outName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setExportError('The PDF could not be generated. Re-upload the file and try again.');
    } finally {
      setExporting(false);
    }
  }, [buildPdfBlob]);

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
      setError('Unsupported file type. Please upload a MasterSoft export (.xlsx or .xls).');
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
        const wb = read(reader.result as ArrayBuffer, { type: 'array' });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        if (!sheet) throw new Error('The workbook has no sheets.');
        const raw = utils.sheet_to_json<unknown>(sheet, { defval: null, raw: false });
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
  const pctCell = (p: { submitted: number; total: number }) => (p.total ? `${pct(p.submitted, p.total)}%` : '—');

  return (
    <>
    <div className="space-y-8">
      <div className="space-y-4 border-b border-hair pb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className={`inline-block rounded text-[11px] font-mono uppercase tracking-wider text-ink-2 transition-colors hover:text-ink ${RING}`}
          >
            &larr; Back to Operations Hub
          </Link>
          <span className="rounded border border-hair px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider text-ink-3">
            [ ACADEMIC REPORTING ]
          </span>
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-medium tracking-tight text-ink">MasterSoft Grade Encoding Report</h2>
          <p className="text-sm text-ink-2 max-w-2xl leading-relaxed">
            Upload the raw MasterSoft export to see how many faculty have encoded their grades, by college and
            exam period.
          </p>
        </div>
      </div>

      {!report && (
        <div className="space-y-3">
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
            className={`flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-6 py-14 text-center transition-colors duration-150 ${
              dragging ? 'border-blue-500/50 bg-accent-soft' : 'border-hair bg-surface hover:border-blue-500/50'
            }`}
          >
            {busy ? (
              <Loader2 className="w-8 h-8 animate-spin motion-reduce:animate-none text-ink-2" aria-hidden />
            ) : (
              <UploadCloud className="w-8 h-8 text-ink-3" aria-hidden />
            )}
            <div className="space-y-1">
              <p className="text-sm font-medium text-ink">
                {busy ? 'Reading workbook…' : 'Drag and drop your MasterSoft Excel export here'}
              </p>
              <p className={LABEL}>.xlsx or .xls · parsed in your browser, never uploaded</p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              className={BTN_PRIMARY}
            >
              <FileSpreadsheet className="w-4 h-4" aria-hidden />
              Choose file
            </button>
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
              className="sr-only"
              aria-label="Upload MasterSoft Excel export"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </div>
          {error && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-hair bg-surface px-3 py-2 text-xs text-ink"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" aria-hidden />
              {error}
            </p>
          )}
        </div>
      )}

      {report && u && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hair bg-surface p-3 text-xs text-ink-2">
            <span className="inline-flex items-center gap-2 min-w-0">
              <FileSpreadsheet className="w-4 h-4 shrink-0 text-ink-3" aria-hidden />
              <span className="truncate font-mono">{fileName}</span>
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
                Upload another
              </button>
            </div>
          </div>
          {exportError && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-hair bg-surface px-3 py-2 text-xs text-ink"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" aria-hidden />
              {exportError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hair bg-surface p-3 text-xs text-ink-2">
            <div className="min-w-0 max-w-xl space-y-0.5">
              <p className="font-medium text-ink">Group colleges by</p>
              <p>
                {grouping === 'faculty'
                  ? "Faculty are listed under the college MasterSoft tags them to. Use this to follow up with deans."
                  : "Faculty are counted under the college that owns the sections they teach. Special Class and unmapped codes keep their MasterSoft college."}
              </p>
            </div>
            <div role="group" aria-label="Group colleges by" className="inline-flex rounded-lg border border-hair bg-panel p-0.5">
              {([
                ['faculty', 'MasterSoft faculty college'],
                ['section', 'Teaching section college'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={grouping === key}
                  onClick={() => changeGrouping(key)}
                  className={`rounded-md border px-3 py-1.5 font-medium transition duration-100 ${RING} ${
                    grouping === key ? PILL_ACTIVE : 'border-transparent text-ink-2 hover:text-ink'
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

          <section
            aria-label="College breakdown"
            className="overflow-hidden rounded-xl border border-hair bg-panel"
          >
            <div className="px-5 py-4 border-b border-hair">
              <h3 className="text-base font-medium tracking-tight text-ink">College Breakdown</h3>
              <p className="text-xs text-ink-2 mt-0.5">
                Click any college to inspect its faculty and preview or download a college-specific report.
              </p>
            </div>
            {/* Bounded scroll container so the sticky header has something to stick within. */}
            <div className="max-h-[32rem] overflow-auto">
              <table className="w-full border-separate border-spacing-0 text-left text-sm">
                <thead className={`sticky top-0 z-10 bg-thead ${LABEL}`}>
                  <tr className="[&>*]:border-b [&>*]:border-hair">
                    <th scope="col" className="px-4 py-3 font-medium">College Name</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Unique Faculty</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Fully Encoded</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Partially Encoded</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Not Yet Encoded</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Prelim %</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Mid Term %</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Final %</th>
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
                      className="cursor-pointer transition-colors hover:bg-rowhover [&>*]:border-b [&>*]:border-hair-soft"
                    >
                      <th scope="row" className="px-4 py-3.5 font-medium">
                        <button
                          type="button"
                          aria-label={`View faculty in ${c.college}`}
                          className={`rounded text-left text-ink ${RING}`}
                        >
                          {c.college}
                        </button>
                      </th>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-ink">{c.total}</td>
                      {STATUSES.map((s) => (
                        <td key={s} className="px-4 py-3.5 text-right">
                          <span
                            className={`inline-block min-w-9 rounded-md px-2 py-0.5 text-center font-mono tabular-nums ${
                              c.counts[s] > 0 ? STATUS_STYLE[s].cell : 'text-ink-3'
                            }`}
                          >
                            {c.counts[s]}
                          </span>
                        </td>
                      ))}
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-ink-2">
                        {pctCell(c.periods.PRELIM)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-ink-2">
                        {pctCell(c.periods['MID TERM'])}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-ink-2">
                        {pctCell(c.periods.FINAL)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className={`border-t border-hair px-4 py-3 ${LABEL}`}>
              College rows sum to more than the university total when faculty teach in several colleges.
            </p>
          </section>
        </div>
      )}

      <div className="typeset typeset-docs rounded-xl border border-hair bg-surface p-5 text-ink-2">
        <h3>How classes are counted</h3>
        <ul>
          <li>
            <strong>Standard courses</strong> are complete when Prelim, Mid Term and Final are all{' '}
            <em>Submitted</em>.
          </li>
          <li>
            <strong>Graduate, thesis and capstone courses</strong> only have a Final period in MasterSoft. They are
            complete once Final is <em>Submitted</em>, and are not penalised for the missing periods.
          </li>
          <li>
            A faculty member is <strong>Fully Encoded</strong> when every class is complete,{' '}
            <strong>Partially Encoded</strong> when at least one period is submitted, and{' '}
            <strong>Not Yet Encoded</strong> when none are.
          </li>
          <li>Rows listing &ldquo;TO BE ANNOUNCED&rdquo; as the instructor are flagged and left out of the counts.</li>
        </ul>
      </div>
    </div>
    {/* Outside the space-y container: its sibling margin would push this fixed dialog 32px down. */}
    {drill && (
      <DrillDownDrawer
        rows={viewRows}
        initial={drill}
        onClose={closeDrill}
        onPreviewReport={(college, program, opener) => previewReport(opener, college, program)}
        onDownloadReport={(college, program) => downloadReport(college, program)}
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
          requestAnimationFrame(() => letterheadOpenerRef.current?.focus());
        }}
      />
    )}
    </>
  );
}
