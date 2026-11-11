import type { Metadata } from 'next';
import Image from 'next/image';
import './globals.css';
import ThemeToggle from '@/components/ThemeToggle';

export const metadata: Metadata = {
  title: 'EdTech Tools — Operations Suite',
  description: 'Local-first academic workflow utilities for Educational Technology operations',
  icons: {
    icon: '/logo.png',
    apple: '/logo.png',
  },
};

/**
 * Runs before first paint (inline, synchronous) so the page never flashes the wrong theme.
 * Saved choice wins; otherwise follow the OS; if storage is unavailable fall back to the OS, then dark.
 */
const THEME_SCRIPT = `(function(){var d;try{var t=localStorage.getItem('edtech-tools-theme');d=t?t==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches}catch(e){d=true}document.documentElement.classList.toggle('dark',d)})()`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // suppressHydrationWarning: the script above changes <html class> before React hydrates.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="relative min-h-screen flex flex-col bg-canvas text-ink-2">
        {/* Ambient dotted grid: static, behind everything, never intercepts input. */}
        <div aria-hidden className="bg-grid-dots pointer-events-none fixed inset-0 -z-10" />

        <header className="sticky top-4 z-50 mx-auto w-full max-w-4xl px-4">
          <div className="flex items-center justify-between gap-3 rounded-full border border-zinc-200 bg-white/90 px-4 py-2 shadow-sm backdrop-blur-md dark:border-white/[0.08] dark:bg-[#0c0d0e]/85 dark:shadow-xl sm:px-5 sm:py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <Image
                src="/logo.png"
                alt="EdTech Tools"
                width={28}
                height={28}
                priority
                className="h-7 w-7 shrink-0 rounded-lg object-contain"
              />
              <h1 className="truncate text-sm font-medium leading-none tracking-tight text-ink">EdTech Tools</h1>
              <span className="shrink-0 rounded-full border border-hair px-1.5 py-0.5 font-mono text-[10px] leading-none text-ink-3">
                v1.0
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              <div
                className="flex items-center gap-2 rounded-full border border-hair bg-surface px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider text-ink-2"
                title="Local-First (Offline)"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden></span>
                <span className="hidden sm:inline">Local-First (Offline)</span>
                <span className="sr-only sm:hidden">Local-First (Offline)</span>
              </div>
              <ThemeToggle />
            </div>
          </div>
        </header>

        <main className="mx-auto mt-6 w-full max-w-6xl flex-1 px-6 pb-10 pt-4">
          {children}
        </main>

        <footer className="border-t border-hair py-6 text-center text-[11px] font-mono uppercase tracking-wider text-ink-3">
          EdTech Tools &bull; Local University Academic Operations &bull; Zero External Telemetry
        </footer>
      </body>
    </html>
  );
}
