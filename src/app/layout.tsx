import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'EdTech Tools — Operations Suite',
  description: 'Local-first academic workflow utilities for Educational Technology operations',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        <header className="border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur sticky top-0 z-50">
          <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-sm tracking-wider shadow-sm">
                ET
              </div>
              <div>
                <h1 className="text-base font-semibold leading-none tracking-tight">EdTech Tools</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">University Operations Suite</p>
              </div>
            </div>
            <div className="flex items-center space-x-2 text-xs font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-full border border-emerald-200 dark:border-emerald-800/50">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>Local-First (Offline)</span>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8">
          {children}
        </main>

        <footer className="border-t border-slate-200 dark:border-slate-800 py-6 text-center text-xs text-slate-400">
          EdTech Tools &bull; Local University Academic Operations &bull; Zero External Telemetry
        </footer>
      </body>
    </html>
  );
}
