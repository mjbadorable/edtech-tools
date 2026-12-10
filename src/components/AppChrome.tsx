'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import ThemeToggle from './ThemeToggle';
import { QA_BTN_ICON } from './qa/styles';

const NAV = [
  { href: '/grade-report', label: 'Grade report' },
  { href: '/qa-tracker', label: 'QA tracker' },
];

export function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '/';
  const isQa = pathname.startsWith('/qa-tracker');

  return (
    <div
      className="flex min-h-screen flex-col bg-qa-bg text-qa-ink transition-colors duration-200"
      style={{ fontFamily: 'var(--font-inter), Inter, -apple-system, BlinkMacSystemFont, sans-serif' }}
    >
      <header className="sticky top-0 z-40 w-full bg-qa-bar transition-colors duration-200">
        <div className="mx-auto flex h-[60px] max-w-[1240px] items-center justify-between gap-3 px-4 sm:gap-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3 sm:gap-6">
            <Link
              href="/"
              className="shrink-0 whitespace-nowrap font-display text-base font-extrabold tracking-tight text-qa-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link"
            >
              EdTech Tools
            </Link>
            <nav aria-label="Primary" className="flex items-center gap-0.5 sm:gap-1">
              {NAV.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={`inline-flex min-h-[40px] items-center whitespace-nowrap rounded-full px-2.5 text-sm font-medium sm:px-3.5 transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link ${
                      active
                        ? 'bg-qa-s3b text-qa-ink'
                        : 'text-qa-ink3 hover-fine:bg-qa-s3 hover-fine:text-qa-ink'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {isQa && (
              <div className="hidden items-center gap-2 text-sm text-qa-ink3 sm:inline-flex">
                <span className="h-2 w-2 rounded-full bg-[#10b981]" aria-hidden />
                <span>Saved to Convex</span>
              </div>
            )}
            <ThemeToggle className={`relative ${QA_BTN_ICON}`} />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1240px] flex-1 px-6 py-10">{children}</main>

      <footer className="mt-12 w-full bg-qa-bar transition-colors duration-200">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-4 px-6 py-8 text-sm text-qa-ink3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="font-semibold text-qa-ink">EdTech Tools</p>
            <p>Built for university academic operations. Grade files are read in your browser and never uploaded.</p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link
              href="/"
              className="font-medium text-qa-ink2 transition-colors hover-fine:text-qa-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link"
            >
              Operations hub
            </Link>
            <span className="text-qa-ink4">Version 1.0</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
