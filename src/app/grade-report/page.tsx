'use client';

import Link from 'next/link';
import { useCallback, useRef, useState } from 'react';
import { read, utils } from 'xlsx';
import {
  AlertTriangle,
  ChevronDown,
  Download,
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
} from '@/lib/grade-engine';
import { buildVpaaModel, reportFileName } from '@/lib/vpaa-report/model';
import DrillDownDrawer, { type DrillFilter } from './DrillDownDrawer';
import { STATUS_STYLE, STATUSES } from './status-style';

const pct = (n: number, d: number) => (d === 0 ? 0 : Math.round((n / d) * 100));

const LABEL = 'text-[11px] font-mono uppercase tracking-wider text-[#7c818c]';
const RING = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/50';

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
      className={`cursor-pointer rounded-lg border border-white/[0.08] bg-[#0f1011] p-5 text-left transition duration-150 hover:border-white/20 hover:bg-[#131416] active:scale-[0.98] ${RING}`}
    >
      <div className="flex items-center justify-between">
        <span className={LABEL}>{label}</span>
        <Icon className="w-4 h-4 text-[#7c818c]" aria-hidden />
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="font-mono tabular-nums text-3xl font-semibold tracking-tight text-[#f7f8f8]">
          {value.toLocaleString()}
        </span>
        {badge && (
          <span className={`font-mono tabular-nums text-[11px] font-medium px-2 py-0.5 rounded-full ${badge.cls}`}>
            {badge.text}
          </span>
        )}
      </div>
      <p className="mt-1.5 text-xs font-mono tabular-nums text-[#8a8f98]">{sub}</p>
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
    <div className="rounded-lg border border-white/[0.08] bg-[#0f1011] p-5">
      <h3 className="text-base font-medium tracking-tight text-[#f7f8f8]">Exam Period Progress</h3>
      <p className="text-xs text-[#8a8f98] mt-0.5">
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
                <span className="font-mono tabular-nums text-xs text-[#f7f8f8]">
                  {p}% <span className="text-[#7c818c]">· {submitted}/{total}</span>
                </span>
              </div>
              <div
                className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.08]"
                role="progressbar"
                aria-label={`${label} completion`}
                aria-valuenow={p}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                {/* GPU-composited: scales a full-width bar from the left instead of animating width. */}
                <div
                  className="h-full w-full origin-left bg-[#f7f8f8] transition-transform duration-200 ease-out"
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

function Warnings({ report, parseErrors }: { report: Report; parseErrors: ParseError[] }) {
  if (report.warnings.length === 0 && parseErrors.length === 0) return null;
  const count = report.warnings.length + (parseErrors.length ? 1 : 0);
  return (
    <details className="group rounded-lg border border-white/[0.08] bg-[#0f1011] text-sm">
      <summary
        className={`flex cursor-pointer list-none items-center gap-2 px-4 py-3 font-medium text-[#f7f8f8] ${RING}`}
      >
        <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500" aria-hidden />
        <span>
          {count} validation {count === 1 ? 'warning' : 'warnings'} — the report was still generated
        </span>
        <ChevronDown
          className="ml-auto w-4 h-4 text-[#8a8f98] transition-transform duration-150 group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="space-y-4 border-t border-white/[0.08] px-4 py-3 text-xs text-[#8a8f98]">
        {report.warnings.map((w) => (
          <div key={w.code}>
            <p className="font-medium text-[#f7f8f8]">
              {w.message} (<span className="font-mono tabular-nums">{w.rowCount}</span> {w.rowCount === 1 ? 'row' : 'rows'})
            </p>
            <div className="mt-2 max-h-56 overflow-auto rounded-md border border-white/[0.08] bg-[#08090a]">
              <table className="w-full border-separate border-spacing-0 text-left">
                <thead className="sticky top-0 bg-[#0c0d0e] text-[11px] font-mono uppercase tracking-wider text-[#7c818c]">
                  <tr className="[&>*]:border-b [&>*]:border-white/[0.08]">
                    <th className="px-3 py-2 font-medium">College</th>
                    <th className="px-3 py-2 font-medium">Section</th>
                    <th className="px-3 py-2 font-medium">Subject</th>
                    <th className="px-3 py-2 font-medium">Exam</th>
                  </tr>
                </thead>
                <tbody>
                  {w.rows.map((r, i) => (
                    <tr key={i} className="[&>*]:border-b [&>*]:border-white/[0.04]">
                      <td className="px-3 py-2">{r.college}</td>
                      <td className="px-3 py-2 font-mono">{r.section}</td>
                      <td className="px-3 py-2">{r.subject}</td>
                      <td className="px-3 py-2">{r.exam}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
        {parseErrors.length > 0 && (
          <div>
            <p className="font-medium text-[#f7f8f8]">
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
  const [report, setReport] = useState<Report | null>(null);
  const [rows, setRows] = useState<RawRow[]>([]);
  const [drill, setDrill] = useState<DrillFilter | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const [parseErrors, setParseErrors] = useState<ParseError[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // The PDF library is loaded on demand so it never weighs on the initial page load.
  // Everything is built in the browser from the rows already in memory; nothing is uploaded.
  const exportPdf = useCallback(async () => {
    setExporting(true);
    setExportError(null);
    try {
      await new Promise((resolve) => requestAnimationFrame(resolve)); // let the button repaint first
      const { renderVpaaPdf } = await import('@/lib/vpaa-report/pdf');
      const model = buildVpaaModel(rows, new Date());
      renderVpaaPdf(model).save(reportFileName(model.semester));
    } catch {
      setExportError('The PDF could not be generated. Re-upload the file and try again.');
    } finally {
      setExporting(false);
    }
  }, [rows]);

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
        setReport(computeReport(parsed));
        setParseErrors(errors);
        setFileName(file.name);
      } catch (e) {
        setReport(null);
        setError(e instanceof Error ? e.message : 'The file could not be parsed.');
      } finally {
        setBusy(false);
      }
    };
    reader.readAsArrayBuffer(file);
  }, []);

  const reset = () => {
    setReport(null);
    setRows([]);
    setDrill(null);
    setExportError(null);
    setParseErrors([]);
    setFileName(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const u = report?.university;
  const pctCell = (p: { submitted: number; total: number }) => (p.total ? `${pct(p.submitted, p.total)}%` : '—');

  return (
    <div className="space-y-8">
      <div className="space-y-4 border-b border-white/[0.08] pb-6">
        <Link
          href="/"
          className={`inline-block rounded text-[11px] font-mono uppercase tracking-wider text-[#8a8f98] transition-colors hover:text-[#f7f8f8] ${RING}`}
        >
          &larr; Back to Operations Hub
        </Link>
        <div className="space-y-2">
          <h2 className="text-xl font-medium tracking-tight text-[#f7f8f8]">MasterSoft Grade Encoding Report</h2>
          <p className="text-sm text-[#8a8f98] max-w-2xl leading-relaxed">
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
            className={`flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-6 py-14 text-center transition-colors duration-150 ${
              dragging ? 'border-white/30 bg-white/[0.04]' : 'border-white/[0.15] bg-[#0f1011]'
            }`}
          >
            {busy ? (
              <Loader2 className="w-8 h-8 animate-spin motion-reduce:animate-none text-[#8a8f98]" aria-hidden />
            ) : (
              <UploadCloud className="w-8 h-8 text-[#7c818c]" aria-hidden />
            )}
            <div className="space-y-1">
              <p className="text-sm font-medium text-[#f7f8f8]">
                {busy ? 'Reading workbook…' : 'Drag and drop your MasterSoft Excel export here'}
              </p>
              <p className={LABEL}>.xlsx or .xls · parsed in your browser, never uploaded</p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              className={`inline-flex items-center gap-2 rounded-md bg-white px-4 py-2 text-xs font-medium text-black shadow-none transition duration-100 hover:bg-zinc-200 active:scale-[0.98] disabled:opacity-50 ${RING}`}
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
              className="flex items-start gap-2 rounded-lg border border-white/[0.08] bg-[#0f1011] px-3 py-2 text-xs text-[#f7f8f8]"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" aria-hidden />
              {error}
            </p>
          )}
        </div>
      )}

      {report && u && (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-3 text-xs text-[#8a8f98]">
            <span className="inline-flex items-center gap-2 min-w-0">
              <FileSpreadsheet className="w-4 h-4 shrink-0 text-[#7c818c]" aria-hidden />
              <span className="truncate font-mono">{fileName}</span>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={exportPdf}
                disabled={exporting}
                className={`inline-flex items-center gap-2 rounded-md border border-white/20 bg-white px-4 py-2 font-medium text-black transition duration-100 hover:bg-zinc-200 active:scale-[0.98] disabled:opacity-60 focus-visible:outline-offset-2 ${RING}`}
              >
                {exporting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
                ) : (
                  <Download className="w-3.5 h-3.5" aria-hidden />
                )}
                {exporting ? 'Generating…' : 'Export VPAA PDF Report'}
              </button>
              <button
                type="button"
                onClick={reset}
                className={`inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-transparent px-3 py-2 font-medium text-[#f7f8f8] transition duration-100 hover:bg-white/[0.04] active:scale-[0.98] ${RING}`}
              >
                <X className="w-3.5 h-3.5" aria-hidden />
                Upload another
              </button>
            </div>
          </div>
          {exportError && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-white/[0.08] bg-[#0f1011] px-3 py-2 text-xs text-[#f7f8f8]"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" aria-hidden />
              {exportError}
            </p>
          )}

          <Warnings report={report} parseErrors={parseErrors} />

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
            className="overflow-hidden rounded-lg border border-white/[0.08] bg-[#08090a]"
          >
            <div className="px-5 py-4 border-b border-white/[0.08]">
              <h3 className="text-base font-medium tracking-tight text-[#f7f8f8]">College Breakdown</h3>
            </div>
            {/* Bounded scroll container so the sticky header has something to stick within. */}
            <div className="max-h-[32rem] overflow-auto">
              <table className="w-full border-separate border-spacing-0 text-left text-sm">
                <thead className={`sticky top-0 z-10 bg-[#0c0d0e] ${LABEL}`}>
                  <tr className="[&>*]:border-b [&>*]:border-white/[0.08]">
                    <th scope="col" className="px-4 py-3 font-medium">College Name</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Unique Faculty</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Fully Encoded</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Partially Encoded</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Not Yet Encoded</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Prelim %</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Mid Term %</th>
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
                      className="cursor-pointer transition-colors hover:bg-[#16181a] [&>*]:border-b [&>*]:border-white/[0.04]"
                    >
                      <th scope="row" className="px-4 py-3.5 font-medium">
                        <button
                          type="button"
                          aria-label={`View faculty in ${c.college}`}
                          className={`rounded text-left text-[#f7f8f8] ${RING}`}
                        >
                          {c.college}
                        </button>
                      </th>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#f7f8f8]">{c.total}</td>
                      {STATUSES.map((s) => (
                        <td key={s} className="px-4 py-3.5 text-right">
                          <span
                            className={`inline-block min-w-9 rounded-md px-2 py-0.5 text-center font-mono tabular-nums ${
                              c.counts[s] > 0 ? STATUS_STYLE[s].cell : 'text-[#7c818c]'
                            }`}
                          >
                            {c.counts[s]}
                          </span>
                        </td>
                      ))}
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#8a8f98]">
                        {pctCell(c.periods.PRELIM)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#8a8f98]">
                        {pctCell(c.periods['MID TERM'])}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className={`border-t border-white/[0.08] px-4 py-3 ${LABEL}`}>
              College rows sum to more than the university total when faculty teach in several colleges.
            </p>
          </section>
        </div>
      )}

      {drill && <DrillDownDrawer rows={rows} initial={drill} onClose={closeDrill} />}

      <div className="typeset typeset-docs rounded-lg border border-white/[0.08] bg-[#0f1011] p-5 text-[#8a8f98]">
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
  );
}
