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
      <body className="min-h-screen flex flex-col bg-black text-[#8a8f98]">
        <header className="border-b border-white/[0.08] bg-black/80 backdrop-blur sticky top-0 z-40">
          <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-lg border border-white/[0.08] bg-[#0f1011] flex items-center justify-center text-[#f7f8f8] font-mono font-semibold text-sm tracking-wider">
                ET
              </div>
              <div>
                <h1 className="text-base font-medium leading-none tracking-tight text-[#f7f8f8]">EdTech Tools</h1>
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#7c818c] mt-1">University Operations Suite</p>
              </div>
            </div>
            <div className="flex items-center space-x-2 text-[11px] font-mono uppercase tracking-wider text-[#8a8f98] bg-[#0f1011] px-2.5 py-1 rounded-full border border-white/[0.08]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden></span>
              <span>Local-First (Offline)</span>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8">
          {children}
        </main>

        <footer className="border-t border-white/[0.08] py-6 text-center text-[11px] font-mono uppercase tracking-wider text-[#7c818c]">
          EdTech Tools &bull; Local University Academic Operations &bull; Zero External Telemetry
        </footer>
      </body>
    </html>
  );
}
