import Link from 'next/link';
import {
  ArrowRight,
  Bug,
  Calendar,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  ListChecks,
  Lock,
  UsersRound,
} from 'lucide-react';

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link';
const PRESS =
  'transition-[transform,background-color,color,border-color] duration-150 ease-[cubic-bezier(.23,1,.32,1)] active:scale-[0.98]';

const TOOLS = [
  {
    href: '/grade-report',
    icon: FileSpreadsheet,
    status: 'live' as const,
    title: 'MasterSoft Grade Encoding Report',
    specs: 'LOCAL-FIRST · A4 VPAA PDF · 0 UPLOADS',
    body: 'Read raw MasterSoft gradebook exports in your browser and generate executive A4 PDF reports with per-program KPIs and college alignment audits.',
  },
  {
    href: '/qa-tracker',
    icon: ClipboardCheck,
    status: 'live' as const,
    title: 'QA System Tracker & Timeline',
    specs: 'PHASES · TEST CASES · KANBAN · MINUTES',
    body: 'Track phased milestones, manual QA test matrices, Kanban defect boards, and date-stamped meeting minutes across every system you test.',
  },
  {
    href: null,
    icon: UsersRound,
    status: 'planned' as const,
    title: 'NEO LMS Account Migration',
    specs: 'OTR MASTER RECORDS · CSV VALIDATOR',
    body: 'Prepare and validate student roster CSV migration files directly from OTR master records.',
  },
];

const QA_SHORTCUTS = [
  { href: '/qa-tracker?tab=timeline', label: 'Timeline', meta: 'Phase 1 / 2 / 3', icon: Calendar },
  { href: '/qa-tracker?tab=cases', label: 'Test Cases', meta: 'Manual QA Matrix', icon: ListChecks },
  { href: '/qa-tracker?tab=bugs', label: 'Bug Log', meta: 'List & Kanban Board', icon: Bug },
  { href: '/qa-tracker?tab=meetings', label: 'Minutes', meta: 'MOM PDFs & Notes', icon: FileText },
];

export default function HomePage() {
  return (
    <div className="space-y-6">
      {/* Compact IDE Command Header with subtle architectural grid */}
      <section
        aria-labelledby="hero-title"
        className="ide-grid-bg overflow-hidden rounded-xl border border-hair bg-qa-s1 px-6 py-7 sm:px-8 sm:py-9"
      >
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-2.5">
            <div className="inline-flex items-center gap-2 font-mono text-xs text-qa-ink3">
              <span className="h-2 w-2 rounded-full bg-qa-brand" aria-hidden />
              <span>edtech-tools / overview.hub</span>
            </div>
            <h1
              id="hero-title"
              className="text-2xl font-bold tracking-[-0.03em] text-qa-ink sm:text-3xl lg:text-[2.15rem]"
            >
              Academic Operations Command Center
            </h1>
            <p className="text-sm leading-relaxed text-qa-ink3 sm:text-base">
              Local-first MasterSoft grade reporting and Convex-backed QA tracking in one workspace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/grade-report"
              className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-md bg-qa-accent px-4 text-sm font-semibold text-qa-primary-fg hover-fine:bg-qa-accent-h ${PRESS} ${FOCUS}`}
            >
              <span>Open Grade Report</span>
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/qa-tracker"
              className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-md border border-hair bg-qa-bg px-4 text-sm font-medium text-qa-ink hover-fine:border-hair-strong hover-fine:bg-qa-s3 ${PRESS} ${FOCUS}`}
            >
              <span>Open QA Tracker</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 2-Pane IDE Split View */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Pane: Active Tools */}
        <section aria-labelledby="tools-title" className="space-y-3 lg:col-span-7">
          <div className="flex items-center justify-between px-0.5">
            <h2 id="tools-title" className="text-sm font-semibold text-qa-ink">
              Active Tools
            </h2>
            <span className="font-mono text-xs text-qa-ink4">2 live · 1 planned</span>
          </div>

          <div className="space-y-3">
            {TOOLS.map((tool) => {
              const Icon = tool.icon;
              const live = tool.status === 'live';

              if (!tool.href) {
                return (
                  <div
                    key={tool.title}
                    aria-disabled="true"
                    className="flex items-center justify-between gap-4 rounded-xl border border-dashed border-hair bg-qa-bg px-5 py-4 text-qa-ink4"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Icon className="h-4 w-4 shrink-0 opacity-60" aria-hidden />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-qa-ink3">{tool.title}</p>
                        <p className="font-mono text-xs text-qa-ink4">{tool.specs}</p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded border border-hair px-2 py-0.5 font-mono text-xs text-qa-ink4">
                      Planned
                    </span>
                  </div>
                );
              }

              return (
                <Link
                  key={tool.title}
                  href={tool.href}
                  className={`group block rounded-xl border border-hair bg-qa-s1 p-5 hover-fine:border-hair-strong hover-fine:bg-qa-rowh ${PRESS} ${FOCUS}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-hair bg-qa-s2 text-qa-ink">
                        <Icon className="h-4 w-4" aria-hidden />
                      </span>
                      <div className="min-w-0 space-y-1">
                        <h3 className="text-base font-semibold tracking-tight text-qa-ink">
                          {tool.title}
                        </h3>
                        <p className="font-mono text-xs tracking-wide text-qa-ink4">
                          {tool.specs}
                        </p>
                      </div>
                    </div>
                    {live && (
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded bg-qa-green-b px-2 py-0.5 font-mono text-xs font-medium text-qa-green-t">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#00bb7f]" aria-hidden />
                        Live
                      </span>
                    )}
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-qa-ink3">{tool.body}</p>

                  <div className="mt-4 flex items-center justify-between border-t border-hair-soft pt-3 text-xs">
                    <span className="font-mono text-qa-ink4">
                      {tool.href === '/grade-report' ? 'Runs locally in browser' : 'Passcode protected · Convex'}
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-qa-ink group-hover:text-qa-link">
                      <span>Open</span>
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                        aria-hidden
                      />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Right Pane: Quick Workspace Inspector */}
        <section aria-labelledby="inspector-title" className="space-y-3 lg:col-span-5">
          <div className="flex items-center justify-between px-0.5">
            <h2 id="inspector-title" className="text-sm font-semibold text-qa-ink">
              Workspace Quick Jump
            </h2>
            <span className="font-mono text-xs text-qa-ink4">Ctrl+K</span>
          </div>

          <div className="space-y-3 rounded-xl border border-hair bg-qa-s1 p-5">
            <div className="flex items-center justify-between gap-2 border-b border-hair-soft pb-3">
              <div className="flex items-center gap-2">
                <Lock className="h-3.5 w-3.5 text-qa-ink4" aria-hidden />
                <span className="text-sm font-semibold text-qa-ink">QA System Tracker</span>
              </div>
              <span className="font-mono text-xs text-qa-ink4">Passcode gated</span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {QA_SHORTCUTS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-start gap-2.5 rounded-lg border border-hair-soft bg-qa-s2 p-3 hover-fine:border-hair-strong hover-fine:bg-qa-s3 ${PRESS} ${FOCUS}`}
                  >
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-qa-ink3" aria-hidden />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-qa-ink">{item.label}</p>
                      <p className="truncate font-mono text-xs text-qa-ink4">{item.meta}</p>
                    </div>
                  </Link>
                );
              })}
            </div>

            <div className="rounded-lg border border-hair-soft bg-qa-bg p-3.5">
              <p className="font-mono text-xs font-medium text-qa-ink3">GRADE REPORT PIPELINE</p>
              <ol className="mt-2 space-y-1.5 font-mono text-xs text-qa-ink2">
                <li className="flex items-center justify-between">
                  <span>01. Choose MasterSoft .xlsx</span>
                  <span className="text-qa-green-t">In-memory</span>
                </li>
                <li className="flex items-center justify-between">
                  <span>02. Audit college alignment</span>
                  <span className="text-qa-ink4">2 modes</span>
                </li>
                <li className="flex items-center justify-between">
                  <span>03. Export VPAA A4 PDF</span>
                  <span className="text-qa-ink4">Client-side</span>
                </li>
              </ol>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
