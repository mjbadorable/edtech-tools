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
    <html lang="en" className="dark">
      <body className="min-h-screen flex flex-col bg-slate-950 text-slate-300">
        <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur sticky top-0 z-40">
          <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-lg border border-amber-500/30 bg-amber-500/10 flex items-center justify-center text-amber-500 font-mono font-semibold text-sm tracking-wider">
                ET
              </div>
              <div>
                <h1 className="text-base font-semibold leading-none tracking-tight text-slate-50">EdTech Tools</h1>
                <p className="text-[11px] font-mono uppercase tracking-wider text-slate-500 mt-1">University Operations Suite</p>
              </div>
            </div>
            <div className="flex items-center space-x-2 text-[11px] font-mono uppercase tracking-wider text-emerald-400 bg-emerald-950/60 px-2.5 py-1 rounded-full border border-emerald-800/50">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
              <span>Local-First (Offline)</span>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8">
          {children}
        </main>

        <footer className="border-t border-slate-800/80 py-6 text-center text-[11px] font-mono uppercase tracking-wider text-slate-500">
          EdTech Tools &bull; Local University Academic Operations &bull; Zero External Telemetry
        </footer>
      </body>
    </html>
  );
}
