import Link from 'next/link';
import {
  ArrowRight,
  Ban,
  Check,
  ClipboardCheck,
  FileSpreadsheet,
  Laptop,
  Lock,
  ShieldCheck,
  UsersRound,
} from 'lucide-react';
import { HeroKnot } from '@/components/hero/HeroKnot';

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link';
const FOCUS_ON_CRIMSON =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f7c64f]';
const PRESS =
  'transition-[transform,background-color,color,box-shadow] duration-150 ease-[cubic-bezier(.23,1,.32,1)] active:scale-[0.97]';

const TRUST = ['No uploads', 'No accounts', 'Zero telemetry'];

const TOOLS = [
  {
    href: '/grade-report',
    icon: FileSpreadsheet,
    status: 'live' as const,
    title: 'MasterSoft Grade Encoding Report',
    body: 'Read raw MasterSoft gradebook exports and generate executive A4 PDF reports for the VPAA.',
    points: [
      'Track faculty and college completion',
      'Preview the PDF before you download it',
      'Institutional letterhead and custom signatories',
    ],
    meta: 'Runs in your browser',
  },
  {
    href: '/qa-tracker',
    icon: ClipboardCheck,
    status: 'live' as const,
    title: 'QA System Tracker & Timeline',
    body: 'Track milestones, manual QA test matrices, defects, and meeting minutes across every system you test.',
    points: ['Timeline with phases and target dates', 'Test cases linked to the defects they found'],
    meta: 'Shared with your team · passcode protected',
  },
  {
    href: null,
    icon: UsersRound,
    status: 'planned' as const,
    title: 'NEO LMS Account Migration',
    body: 'Prepare and validate student roster CSV migration files directly from OTR master records.',
    points: [],
    meta: null,
  },
];

const GUARANTEES = [
  {
    icon: Laptop,
    title: 'Parsed in your browser',
    body: 'Excel and CSV files are read in memory by your browser. No student records, grades or faculty identifiers are sent to a server.',
  },
  {
    icon: Lock,
    title: 'Stored on this device only',
    body: "Your letterhead lives in this browser's IndexedDB, and signatories and theme in localStorage. Clearing site data removes them.",
  },
  {
    icon: Ban,
    title: 'No telemetry',
    body: 'No analytics, no tracking and no accounts. Reports are built into PDFs right here in the browser.',
  },
];

export default function HomePage() {
  return (
    <div className="space-y-14 sm:space-y-16">
      {/* Hero: one crimson field; the privacy promise is the headline. */}
      <section
        aria-labelledby="hero-title"
        className="relative isolate overflow-hidden rounded-[28px] px-7 py-10 text-[#fff7f2] sm:px-12 sm:py-14 lg:px-14"
        style={{
          background:
            'radial-gradient(120% 90% at 85% 15%, var(--hero-from) 0%, var(--hero-to) 70%)',
          boxShadow: 'inset 0 1px 0 rgb(255 255 255 / 0.08), inset 0 0 0 1px rgb(255 255 255 / 0.04)',
        }}
      >
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-6">
          <div className="space-y-7 text-center lg:text-left">
            <h1
              id="hero-title"
              className="text-balance font-display text-[2.5rem] font-extrabold leading-[1.04] tracking-[-0.03em] sm:text-5xl lg:text-[3.5rem]"
            >
              Academic reporting tools that <span className="text-[#f7c64f]">never</span> leave your browser.
            </h1>
            <p className="mx-auto max-w-xl text-base leading-relaxed text-[#f5d9d4] sm:text-lg lg:mx-0">
              Turn MasterSoft exports into VPAA-ready reports. Files are read in your browser and never uploaded.
            </p>
            <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start">
              <Link
                href="/grade-report"
                className={`inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#fff4e6] px-6 text-sm font-semibold text-[#8f1026] shadow-[0_8px_24px_-12px_rgb(0_0_0/0.5)] hover-fine:bg-white sm:w-auto ${PRESS} ${FOCUS_ON_CRIMSON}`}
              >
                Open Grade report
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <a
                href="#privacy"
                className={`inline-flex min-h-[48px] w-full items-center justify-center rounded-full px-6 text-sm font-semibold text-[#fff7f2] ring-1 ring-inset ring-white/35 hover-fine:bg-white/10 sm:w-auto ${PRESS} ${FOCUS_ON_CRIMSON}`}
              >
                How it stays private
              </a>
            </div>
            <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-medium text-[#f5d9d4] lg:justify-start">
              {TRUST.map((item) => (
                <li key={item} className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-[#f7c64f]" strokeWidth={2.5} aria-hidden />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <HeroKnot />
        </div>
      </section>

      {/* Tools */}
      <section aria-labelledby="tools-title" className="space-y-6">
        <h2 id="tools-title" className="font-display text-2xl font-bold tracking-tight text-qa-ink sm:text-[1.75rem]">
          Tools
        </h2>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {TOOLS.map((tool) => {
            const Icon = tool.icon;
            const live = tool.status === 'live';
            const inner = (
              <>
                <div className="space-y-5">
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={`inline-flex h-12 w-12 items-center justify-center rounded-full ${
                        live ? 'bg-qa-accent text-white' : 'bg-qa-s3 text-qa-ink3'
                      }`}
                    >
                      <Icon className="h-5 w-5" aria-hidden />
                    </span>
                    {live ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-qa-s2 px-3 py-1 text-xs font-semibold text-qa-ink2">
                        <span className="h-2 w-2 rounded-full bg-[#10b981]" aria-hidden />
                        Live
                      </span>
                    ) : (
                      <span className="rounded-full bg-qa-gold-soft px-3 py-1 text-xs font-semibold text-qa-gold-ink">
                        Coming next
                      </span>
                    )}
                  </div>
                  <div className="space-y-2">
                    <h3
                      className={`font-display text-xl font-bold leading-snug tracking-tight ${
                        live ? 'text-qa-ink' : 'text-qa-ink2'
                      }`}
                    >
                      {tool.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-qa-ink3">{tool.body}</p>
                  </div>
                  {tool.points.length > 0 && (
                    <ul className="space-y-2">
                      {tool.points.map((pt) => (
                        <li key={pt} className="flex items-start gap-2.5 text-sm text-qa-ink2">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-qa-gold-ink" strokeWidth={2.5} aria-hidden />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                {live ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="text-xs text-qa-ink4">{tool.meta}</span>
                    <span className="ml-auto inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-qa-s2 px-4 text-sm font-semibold text-qa-ink transition-colors duration-150 group-hover:bg-qa-accent group-hover:text-white">
                      Open tool
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                        aria-hidden
                      />
                    </span>
                  </div>
                ) : (
                  <p className="pt-1 text-sm text-qa-ink4">Not available yet.</p>
                )}
              </>
            );
            const card =
              'flex h-full flex-col justify-between gap-6 rounded-[20px] p-7 ring-1 ring-inset ring-[var(--hair)]';
            return tool.href ? (
              <Link
                key={tool.title}
                href={tool.href}
                className={`group bg-qa-s1 hover-fine:bg-qa-rowh ${card} ${PRESS} active:scale-[0.99] ${FOCUS}`}
              >
                {inner}
              </Link>
            ) : (
              <div key={tool.title} aria-disabled="true" className={`bg-qa-s2 ${card}`}>
                {inner}
              </div>
            );
          })}
        </div>
      </section>

      {/* About your data */}
      <section id="privacy" aria-labelledby="privacy-title" className="scroll-mt-24">
        <div className="grid gap-8 rounded-[20px] bg-qa-s1 p-7 ring-1 ring-inset ring-[var(--hair)] sm:p-9 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,2fr)] lg:gap-10">
          <div className="flex items-start gap-4">
            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-qa-gold-soft text-qa-gold-ink">
              <ShieldCheck className="h-6 w-6" aria-hidden />
            </span>
            <div className="space-y-1.5">
              <h2 id="privacy-title" className="font-display text-xl font-bold tracking-tight text-qa-ink">
                About your data
              </h2>
              <p className="text-sm leading-relaxed text-qa-ink3">
                Local-first is the architecture, not a setting. Built so student data stays put.
              </p>
            </div>
          </div>
          <ul className="grid gap-6 md:grid-cols-3 md:gap-0 md:divide-x md:divide-[var(--hair)]">
            {GUARANTEES.map((g) => {
              const Icon = g.icon;
              return (
                <li key={g.title} className="space-y-2 md:px-6 md:first:pl-0 md:last:pr-0">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-qa-ink">
                    <Icon className="h-4 w-4 text-qa-link" aria-hidden />
                    {g.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-qa-ink3">{g.body}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </div>
  );
}
