import Link from 'next/link';
import { ArrowRight, Calendar, Cpu, FileSpreadsheet, HardDrive, ShieldCheck, Users, type LucideIcon } from 'lucide-react';
import { BTN_GHOST, BTN_PRIMARY_LG, PILL_ACTIVE, PILL_PLANNED } from '@/components/buttonStyles';

const RING = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-focusring';

const FLAGSHIP = {
  title: 'MasterSoft Grade Encoding Report',
  description:
    'Ingest raw MasterSoft gradebook Excel exports and generate executive statistical PDF reports for the VPAA.',
  status: 'Live',
  href: '/grade-report',
  bullets: [
    'Ingest raw MasterSoft gradebook Excel files directly in memory (zero data uploaded)',
    'Real-time faculty & college progress calculation with interactive drill-down drawer',
    'Executive VPAA PDF generation with institutional letterhead & customizable signatories',
    'Instant in-browser PDF preview modal with zero-cloud blob lifecycle',
  ],
};

const SPECS = ['3 Exam Periods', 'Client-Side PDF', 'Zero Cloud Storage'];

const UPCOMING: { id: string; title: string; description: string; status: string; icon: LucideIcon }[] = [
  {
    id: 'tool-03',
    title: 'NEO LMS Account Migration',
    description:
      'Prepare and validate student roster CSV migration files directly from OTR master records with strict schema conformity.',
    status: 'Coming Next',
    icon: Users,
  },
  {
    id: 'tool-01',
    title: 'WFDMS Project Timeline Tracker',
    description:
      'Interactive milestone tracker and status visualizer for the Work Flow Deliverable Management System.',
    status: 'Coming Soon',
    icon: Calendar,
  },
];

const GUARANTEES: { title: string; body: string; icon: LucideIcon }[] = [
  {
    title: 'Parsed in your browser',
    body: 'Excel and CSV files are read in memory by your browser. No student records, grades or faculty identifiers are sent to a server.',
    icon: Cpu,
  },
  {
    title: 'Stored on this device only',
    body: "Your letterhead is saved in this browser's IndexedDB, and signatories and theme in localStorage. Clearing site data removes them.",
    icon: HardDrive,
  },
  {
    title: 'No telemetry',
    body: 'No analytics, no tracking and no accounts. Reports are built into PDFs right here in the browser.',
    icon: ShieldCheck,
  },
];

function IconBadge({ icon: Icon, tone = 'default' }: { icon: LucideIcon; tone?: 'default' | 'brand' }) {
  return (
    <span
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${
        tone === 'brand' ? 'border-accent-line bg-accent-soft text-brand' : 'border-hair bg-panel text-ink-2'
      }`}
    >
      <Icon className="h-5 w-5" aria-hidden />
    </span>
  );
}

export default function HomePage() {
  return (
    <div className="space-y-16 sm:space-y-20">
      {/* Centered hero */}
      <section aria-labelledby="hero-title" className="relative px-2 pt-6 text-center sm:pt-12">
        <div aria-hidden className="hero-glow pointer-events-none absolute inset-x-0 -top-24 -z-10 h-96" />
        <span className="inline-flex items-center gap-2 rounded-full border border-hair bg-surface px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-ink-2">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />
          Local-first<span className="hidden sm:inline"> · University academic operations</span>
        </span>
        <h1
          id="hero-title"
          className="mx-auto mt-6 max-w-3xl text-balance text-4xl font-semibold leading-[1.1] tracking-tight text-ink sm:text-5xl lg:text-[3.5rem]"
        >
          Academic reporting tools that <span className="text-brand">never leave your browser.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-ink-2 sm:text-lg">
          A dedicated suite of deterministic, local-first tools designed to eliminate manual spreadsheet errors,
          automate executive academic reporting, and protect student privacy.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href={FLAGSHIP.href} className={BTN_PRIMARY_LG}>
            Open Grade Encoding Report
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <a href="#architecture" className={`${BTN_GHOST} !px-5 !py-2.5 !text-sm`}>
            How it stays private
          </a>
        </div>
        <p className="mt-6 font-mono text-[11px] uppercase tracking-wider text-ink-3">
          No uploads · No accounts · Zero telemetry
        </p>
      </section>

      {/* Tools: one flagship (2 columns) beside two planned modules */}
      <section aria-labelledby="tools-title" className="space-y-6">
        <h2 id="tools-title" className="text-2xl font-semibold tracking-tight text-ink">
          Tools
        </h2>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Link
            href={FLAGSHIP.href}
            className={`group flex flex-col justify-between rounded-xl border border-accent-line bg-surface p-6 transition-colors duration-150 hover:border-blue-500/50 hover:bg-surface-hover active:scale-[0.99] sm:p-8 lg:col-span-2 lg:row-span-2 ${RING}`}
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <IconBadge icon={FileSpreadsheet} tone="brand" />
                <span className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wider ${PILL_ACTIVE}`}>
                  {FLAGSHIP.status}
                </span>
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">{FLAGSHIP.title}</h3>
                <p className="max-w-xl text-sm leading-relaxed text-ink-2">{FLAGSHIP.description}</p>
              </div>
              <ul className="space-y-2.5">
                {FLAGSHIP.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2.5 text-sm text-ink-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
                    {b}
                  </li>
                ))}
              </ul>
            </div>
            <div className="mt-8 space-y-5">
              <ul className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border border-hair bg-panel px-4 py-3 font-mono text-[11px] uppercase tracking-wider text-ink-2">
                {SPECS.map((s, i) => (
                  <li key={s} className="flex items-center gap-3">
                    {i > 0 && <span className="h-1 w-1 rounded-full bg-ink-3" aria-hidden />}
                    {s}
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-between border-t border-hair-soft pt-5 text-sm">
                <span className="font-mono text-[11px] uppercase tracking-wider text-ink-3">Tool 02</span>
                <span className="inline-flex items-center gap-1 font-medium text-brand transition-transform duration-150 group-hover:translate-x-0.5">
                  Launch
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </span>
              </div>
            </div>
          </Link>

          {UPCOMING.map((t) => (
            <div
              key={t.id}
              aria-disabled="true"
              className="flex flex-col justify-between rounded-xl border border-hair bg-surface p-6"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <IconBadge icon={t.icon} />
                  <span className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wider ${PILL_PLANNED}`}>
                    Planned
                  </span>
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-base font-semibold tracking-tight text-ink">{t.title}</h3>
                  <p className="text-sm leading-relaxed text-ink-2">{t.description}</p>
                </div>
              </div>
              <p className="mt-6 border-t border-hair-soft pt-4 font-mono text-[11px] uppercase tracking-wider text-ink-3">
                {t.status}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Architectural guarantees */}
      <section id="architecture" aria-labelledby="arch-title" className="scroll-mt-24 space-y-6">
        <div className="space-y-2">
          <h2 id="arch-title" className="text-2xl font-semibold tracking-tight text-ink">
            Built so student data stays put
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-ink-2">
            Local-first is the architecture, not a setting. These are the guarantees the tools are built around.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {GUARANTEES.map((g) => (
            <div key={g.title} className="rounded-xl border border-hair bg-surface p-6">
              <IconBadge icon={g.icon} />
              <h3 className="mt-5 text-base font-semibold tracking-tight text-ink">{g.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-2">{g.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
