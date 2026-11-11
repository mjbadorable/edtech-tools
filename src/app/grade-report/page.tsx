'use client';

import Link from 'next/link';
import { useCallback, useRef, useState } from 'react';
import { read, utils } from 'xlsx';
import {
  AlertTriangle,
  ChevronDown,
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
import DrillDownDrawer, { type DrillFilter } from './DrillDownDrawer';
import { STATUS_STYLE, STATUSES } from './status-style';

const pct = (n: number, d: number) => (d === 0 ? 0 : Math.round((n / d) * 100));

const LABEL = 'text-[11px] font-mono uppercase tracking-wider text-slate-500';

function StatCard({
  label,
  value,
  sub,
  badge,
  icon: Icon,
  onClick,
  accent,
}: {
  label: string;
  value: number;
  sub: string;
  badge?: { text: string; cls: string };
  icon: typeof Users;
  onClick: () => void;
  accent?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label}: ${value}. View details`}
      className={`cursor-pointer rounded-xl border bg-surface p-5 text-left transition-colors hover:border-amber-500/50 active:bg-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500 ${
        accent ? 'border-amber-500/30' : 'border-slate-800/80'
      }`}
    >
      <div className="flex items-center justify-between">
        <span className={LABEL}>{label}</span>
        <Icon className={`w-4 h-4 ${accent ? 'text-amber-500' : 'text-slate-500'}`} aria-hidden />
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="font-mono tabular-nums text-3xl font-semibold tracking-tight text-slate-50">
          {value.toLocaleString()}
        </span>
        {badge && (
          <span className={`font-mono tabular-nums text-[11px] font-semibold px-2 py-0.5 rounded-full ${badge.cls}`}>
            {badge.text}
          </span>
        )}
      </div>
      <p className="mt-1.5 text-xs text-slate-400">{sub}</p>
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
    <div className="rounded-xl border border-slate-800/80 bg-surface p-5">
      <h3 className="text-sm font-semibold tracking-tight text-slate-50">Exam Period Progress</h3>
      <p className="text-xs text-slate-400 mt-0.5">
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
                <span className="font-mono tabular-nums text-xs text-slate-300">
                  {p}% <span className="text-slate-500">· {submitted}/{total}</span>
                </span>
              </div>
              <div
                className="mt-2 h-1.5 rounded-full bg-slate-800 overflow-hidden"
                role="progressbar"
                aria-label={`${label} completion`}
                aria-valuenow={p}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div className="h-full rounded-full bg-amber-500 transition-all" style={{ width: `${p}%` }} />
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
    <details className="group rounded-xl border border-amber-800/50 bg-amber-950/20 text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 font-medium text-amber-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500">
        <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden />
        <span>
          {count} validation {count === 1 ? 'warning' : 'warnings'} — the report was still generated
        </span>
        <ChevronDown className="ml-auto w-4 h-4 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="space-y-4 border-t border-amber-800/40 px-4 py-3 text-xs text-slate-300">
        {report.warnings.map((w) => (
          <div key={w.code}>
            <p className="font-semibold text-slate-200">
              {w.message} (<span className="font-mono tabular-nums">{w.rowCount}</span> {w.rowCount === 1 ? 'row' : 'rows'})
            </p>
            <div className="mt-2 max-h-56 overflow-auto rounded-lg border border-slate-800/80 bg-slate-950/60">
              <table className="w-full text-left">
                <thead className="sticky top-0 bg-slate-950 text-[11px] font-mono uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3 py-2 font-medium">College</th>
                    <th className="px-3 py-2 font-medium">Section</th>
                    <th className="px-3 py-2 font-medium">Subject</th>
                    <th className="px-3 py-2 font-medium">Exam</th>
                  </tr>
                </thead>
                <tbody>
                  {w.rows.map((r, i) => (
                    <tr key={i} className="border-t border-slate-800/60">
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
            <p className="font-semibold text-slate-200">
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
  const closeDrill = useCallback(() => setDrill(null), []);
  const [parseErrors, setParseErrors] = useState<ParseError[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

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
    setParseErrors([]);
    setFileName(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const u = report?.university;
  const pctCell = (p: { submitted: number; total: number }) => (p.total ? `${pct(p.submitted, p.total)}%` : '—');

  return (
    <div className="space-y-8">
      <div className="space-y-4 border-b border-slate-800/80 pb-6">
        <Link
          href="/"
          className="inline-block text-[11px] font-mono uppercase tracking-wider text-amber-500 hover:text-amber-400 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500"
        >
          &larr; Back to Operations Hub
        </Link>
        <div className="space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-50">MasterSoft Grade Encoding Report</h2>
          <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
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
            className={`flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-6 py-14 text-center transition-colors ${
              dragging ? 'border-amber-500 bg-amber-500/5' : 'border-slate-700 bg-surface'
            }`}
          >
            {busy ? (
              <Loader2 className="w-8 h-8 animate-spin text-amber-500" aria-hidden />
            ) : (
              <UploadCloud className="w-8 h-8 text-slate-500" aria-hidden />
            )}
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-200">
                {busy ? 'Reading workbook…' : 'Drag and drop your MasterSoft Excel export here'}
              </p>
              <p className="text-[11px] font-mono uppercase tracking-wider text-slate-500">
                .xlsx or .xls · parsed in your browser, never uploaded
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 disabled:opacity-50"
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
              className="flex items-start gap-2 rounded-lg border border-rose-800/50 bg-rose-950/40 px-3 py-2 text-xs text-rose-300"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden />
              {error}
            </p>
          )}
        </div>
      )}

      {report && u && (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-2 min-w-0">
              <FileSpreadsheet className="w-4 h-4 shrink-0 text-amber-500" aria-hidden />
              <span className="truncate font-mono">{fileName}</span>
            </span>
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-1 rounded-md border border-slate-800 px-2.5 py-1 font-medium text-slate-300 transition-colors hover:border-slate-700 hover:bg-slate-800/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500"
            >
              <X className="w-3.5 h-3.5" aria-hidden />
              Upload another
            </button>
          </div>

          <Warnings report={report} parseErrors={parseErrors} />

          <section aria-label="Summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Unique Faculty"
              value={u.total}
              icon={Users}
              accent
              sub="Counted once even if they teach in several colleges"
              onClick={() => setDrill({ status: 'ALL', college: null })}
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
                  onClick={() => setDrill({ status: s, college: null })}
                />
              );
            })}
          </section>

          <PeriodBars periods={u.periods} />

          <section
            aria-label="College breakdown"
            className="rounded-xl border border-slate-800/80 bg-surface overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-800/80">
              <h3 className="text-sm font-semibold tracking-tight text-slate-50">College Breakdown</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className={`${LABEL} border-b border-slate-800/80`}>
                  <tr>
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
                      onClick={() => setDrill({ status: 'ALL', college: c.college })}
                      className="cursor-pointer border-b border-slate-800/60 transition-colors hover:bg-slate-800/40"
                    >
                      <th scope="row" className="px-4 py-3.5 font-medium">
                        <button
                          type="button"
                          aria-label={`View faculty in ${c.college}`}
                          className="text-left text-slate-50 transition-colors hover:text-amber-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500"
                        >
                          {c.college}
                        </button>
                      </th>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-50">{c.total}</td>
                      {STATUSES.map((s) => (
                        <td key={s} className="px-4 py-3.5 text-right">
                          <span
                            className={`inline-block min-w-9 rounded-md px-2 py-0.5 text-center font-mono tabular-nums ${
                              c.counts[s] > 0 ? STATUS_STYLE[s].cell : 'text-slate-600'
                            }`}
                          >
                            {c.counts[s]}
                          </span>
                        </td>
                      ))}
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-300">
                        {pctCell(c.periods.PRELIM)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-300">
                        {pctCell(c.periods['MID TERM'])}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={7} className="px-4 py-3 text-[11px] font-mono uppercase tracking-wider text-slate-500">
                      College rows sum to more than the university total when faculty teach in several colleges.
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </div>
      )}

      {drill && <DrillDownDrawer rows={rows} initial={drill} onClose={closeDrill} />}

      <div className="typeset typeset-docs rounded-xl border border-slate-800/80 bg-surface p-5 text-slate-300">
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
