import Link from 'next/link';
import { ArrowRight, Check, ClipboardCheck, FileSpreadsheet } from 'lucide-react';
import { BTN_PRIMARY_LG, BTN_SECONDARY, PILL_ACTIVE } from '@/components/buttonStyles';
import { HeroKnot } from '@/components/hero/HeroKnot';

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link';

const GRADE_BULLETS = [
  'Read raw MasterSoft gradebook Excel exports directly in your browser',
  'Track faculty and college completion with an interactive drill-down drawer',
  'Generate A4 VPAA PDFs with institutional letterhead and custom signatories',
  'Preview the PDF before you download it',
];

const GUARANTEES = [
  {
    title: 'Parsed in your browser',
    body: 'Excel and CSV files are read in memory by your browser. No student records, grades or faculty identifiers are sent to a server.',
  },
  {
    title: 'Stored on this device only',
    body: "Your letterhead is saved in this browser's IndexedDB, and signatories and theme in localStorage. Clearing site data removes them.",
  },
  {
    title: 'No telemetry',
    body: 'No analytics, no tracking and no accounts. Reports are built into PDFs right here in the browser.',
  },
];

export default function HomePage() {
  return (
    <div className="space-y-16 py-4 sm:space-y-20">
      {/* Hero */}
      <section
        aria-labelledby="hero-title"
        className="mx-auto grid max-w-3xl items-center gap-10 lg:max-w-none lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:gap-6"
      >
        <div className="space-y-6 text-center lg:text-left">
        <h1
          id="hero-title"
          className="text-balance text-4xl font-bold leading-[1.08] tracking-[-0.03em] text-qa-ink sm:text-5xl lg:text-[3.25rem]"
        >
          Academic reporting tools that never leave your browser.
        </h1>
        <p className="mx-auto max-w-2xl text-base leading-relaxed text-qa-ink3 sm:text-lg lg:mx-0 lg:max-w-xl">
          Turn MasterSoft exports into VPAA-ready reports. Files are read in your browser and never uploaded.
        </p>
        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row lg:justify-start">
          <Link href="/grade-report" className={`${BTN_PRIMARY_LG} w-full sm:w-auto`}>
            Open Grade report
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <a href="#privacy" className={`${BTN_SECONDARY} min-h-[48px] w-full px-6 sm:w-auto`}>
            How it stays private
          </a>
        </div>
        <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-2 text-sm text-qa-ink3 lg:justify-start">
          {['No uploads', 'No accounts', 'Zero telemetry'].map((item) => (
            <li key={item} className="inline-flex items-center gap-1.5">
              <Check className="h-4 w-4 text-[#10b981]" aria-hidden />
              <span>{item}</span>
            </li>
          ))}
        </ul>
        </div>
        <HeroKnot />
      </section>

      {/* Tools */}
      <section aria-labelledby="tools-title" className="space-y-6">
        <h2 id="tools-title" className="text-2xl font-bold tracking-tight text-qa-ink">
          Tools
        </h2>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Live flagship: Grade Encoding Report */}
          <Link
            href="/grade-report"
            className={`group flex flex-col justify-between gap-6 rounded-[20px] bg-qa-s1 p-7 transition-[transform,background-color] duration-150 ease-[cubic-bezier(.23,1,.32,1)] hover-fine:bg-qa-rowh active:scale-[0.99] sm:p-8 lg:col-span-2 lg:row-span-2 ${FOCUS}`}
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-qa-blue-b text-qa-blue-t">
                  <FileSpreadsheet className="h-5 w-5" aria-hidden />
                </span>
                <span className={PILL_ACTIVE}>Live</span>
              </div>
              <div className="space-y-2">
                <h3 className="text-2xl font-bold tracking-tight text-qa-ink">MasterSoft Grade Encoding Report</h3>
                <p className="max-w-xl text-sm leading-relaxed text-qa-ink3">
                  Upload raw MasterSoft gradebook Excel exports and generate executive A4 PDF reports for the VPAA.
                </p>
              </div>
              <ul className="space-y-2.5">
                {GRADE_BULLETS.map((b) => (
                  <li key={b} className="flex items-start gap-2.5 text-sm text-qa-ink2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#10b981]" aria-hidden />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 text-sm">
              <span className="text-qa-ink3">3 exam periods · Client-side PDF · Zero cloud storage</span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-qa-link transition-transform duration-150 group-hover:translate-x-0.5">
                Open tool
                <ArrowRight className="h-4 w-4" aria-hidden />
              </span>
            </div>
          </Link>

          {/* Live: QA System Tracker */}
          <Link
            href="/qa-tracker"
            className={`group flex flex-col justify-between gap-5 rounded-[20px] bg-qa-s1 p-7 transition-[transform,background-color] duration-150 ease-[cubic-bezier(.23,1,.32,1)] hover-fine:bg-qa-rowh active:scale-[0.99] ${FOCUS}`}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-qa-blue-b text-qa-blue-t">
                  <ClipboardCheck className="h-5 w-5" aria-hidden />
                </span>
                <span className={PILL_ACTIVE}>Live</span>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-bold tracking-tight text-qa-ink">QA System Tracker &amp; Timeline</h3>
                <p className="text-sm leading-relaxed text-qa-ink3">
                  Track milestones, manual QA test matrices, defects, and meeting minutes across every system you test.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-qa-link transition-transform duration-150 group-hover:translate-x-0.5">
              Open tool
              <ArrowRight className="h-4 w-4" aria-hidden />
            </span>
          </Link>

          {/* Quiet planned tool: NEO LMS Account Migration */}
          <div
            aria-disabled="true"
            className="flex flex-col justify-between gap-4 rounded-[20px] bg-qa-s2 p-7"
          >
            <div className="space-y-2">
              <h3 className="text-lg font-semibold tracking-tight text-qa-ink2">NEO LMS Account Migration</h3>
              <p className="text-sm leading-relaxed text-qa-ink3">
                Prepare and validate student roster CSV migration files directly from OTR master records.
              </p>
            </div>
            <p className="text-sm font-medium text-qa-ink4">Coming next</p>
          </div>
        </div>
      </section>

      {/* Single privacy panel */}
      <section id="privacy" aria-labelledby="privacy-title" className="scroll-mt-24">
        <div className="rounded-[20px] bg-qa-s1 p-8 sm:p-10 space-y-8">
          <div className="max-w-2xl space-y-2">
            <h2 id="privacy-title" className="text-2xl font-bold tracking-tight text-qa-ink">
              Built so student data stays put
            </h2>
            <p className="text-sm leading-relaxed text-qa-ink3">
              Local-first is the architecture, not a setting. These are the guarantees the grade reporting tools are
              built around.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {GUARANTEES.map((g) => (
              <div key={g.title} className="space-y-2 rounded-[14px] bg-qa-s2 p-5">
                <h3 className="text-base font-semibold text-qa-ink">{g.title}</h3>
                <p className="text-sm leading-relaxed text-qa-ink3">{g.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
