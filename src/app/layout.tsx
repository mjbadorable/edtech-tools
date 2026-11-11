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
      <body className="min-h-screen flex flex-col bg-canvas text-ink-2">
        <header className="border-b border-zinc-200 bg-white/80 dark:border-hair dark:bg-black/80 backdrop-blur sticky top-0 z-40">
          <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Image
                src="/logo.png"
                alt="EdTech Tools"
                width={36}
                height={36}
                priority
                className="w-9 h-9 rounded-lg object-contain shadow-sm"
              />
              <div>
                <h1 className="text-base font-medium leading-none tracking-tight text-ink">EdTech Tools</h1>
                <p className="text-[11px] font-mono uppercase tracking-wider text-ink-3 mt-1">University Operations Suite</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center space-x-2 text-[11px] font-mono uppercase tracking-wider text-ink-2 bg-surface px-2.5 py-1 rounded-full border border-hair">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden></span>
                <span>Local-First (Offline)</span>
              </div>
              <ThemeToggle />
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8">
          {children}
        </main>

        <footer className="border-t border-hair py-6 text-center text-[11px] font-mono uppercase tracking-wider text-ink-3">
          EdTech Tools &bull; Local University Academic Operations &bull; Zero External Telemetry
        </footer>
      </body>
    </html>
  );
}
