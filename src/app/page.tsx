import Link from 'next/link';
import { FileSpreadsheet, Users, Calendar, ArrowRight, ShieldCheck } from 'lucide-react';

export default function HomePage() {
  const tools = [
    {
      id: 'tool-02',
      title: 'MasterSoft Grade Encoding Report',
      description: 'Ingest raw MasterSoft gradebook Excel exports and generate executive statistical PDF reports for the VPAA.',
      status: 'Ready to Test',
      href: '/grade-report',
      icon: FileSpreadsheet,
      badge: 'Active Module',
      available: true,
    },
    {
      id: 'tool-03',
      title: 'NEO LMS Account Migration',
      description: 'Prepare and validate student roster CSV migration files directly from OTR master records with strict schema conformity.',
      status: 'Coming Next',
      href: '#',
      icon: Users,
      badge: 'In Planning',
      available: false,
    },
    {
      id: 'tool-01',
      title: 'WFDMS Project Timeline Tracker',
      description: 'Interactive milestone tracker and status visualizer for the Work Flow Deliverable Management System.',
      status: 'Coming Soon',
      href: '#',
      icon: Calendar,
      badge: 'In Planning',
      available: false,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Editorial Welcome Header */}
      <div className="space-y-2 border-b border-slate-800/80 pb-6">
        <p className="text-[11px] font-mono uppercase tracking-wider text-amber-500">Executive Academic Suite</p>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-50">Academic Operations Hub</h2>
        <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
          A dedicated suite of deterministic, local-first tools designed to eliminate manual spreadsheet errors, automate executive academic reporting, and protect student privacy.
        </p>
      </div>

      {/* Tools Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {tools.map((tool) => {
          const Icon = tool.icon;
          const CardContent = (
            <div
              className={`group relative flex flex-col justify-between p-6 rounded-xl border bg-surface transition-colors duration-200 h-full ${
                tool.available
                  ? 'border-amber-500/30 hover:border-amber-500/60 cursor-pointer'
                  : 'border-slate-800/80 opacity-70 cursor-not-allowed'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div
                    className={`p-2.5 rounded-lg border ${
                      tool.available
                        ? 'border-amber-500/30 bg-amber-500/10 text-amber-500'
                        : 'border-slate-800 bg-slate-900 text-slate-500'
                    }`}
                  >
                    <Icon className="w-5 h-5" aria-hidden />
                  </div>
                  <span className="text-[11px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full border border-slate-800 bg-slate-900 text-slate-400">
                    {tool.badge}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <h3
                    className={`font-semibold tracking-tight text-base ${
                      tool.available ? 'text-slate-50 group-hover:text-amber-400 transition-colors' : 'text-slate-400'
                    }`}
                  >
                    {tool.title}
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">{tool.description}</p>
                </div>
              </div>

              <div className="pt-6 mt-6 border-t border-slate-800/60 flex items-center justify-between text-[11px] font-mono uppercase tracking-wider">
                <span className="text-slate-500">{tool.status}</span>
                {tool.available ? (
                  <span className="inline-flex items-center space-x-1 text-amber-500 font-semibold group-hover:translate-x-0.5 transition-transform">
                    <span>Launch</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden />
                  </span>
                ) : (
                  <span className="text-slate-600">Locked</span>
                )}
              </div>
            </div>
          );

          return tool.available ? (
            <Link key={tool.id} href={tool.href} className="block rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500">
              {CardContent}
            </Link>
          ) : (
            <div key={tool.id} className="block">
              {CardContent}
            </div>
          );
        })}
      </div>

      {/* Privacy Notice Banner */}
      <div className="p-4 rounded-xl border border-slate-800/80 bg-surface flex items-start space-x-3 text-xs text-slate-400 leading-relaxed">
        <ShieldCheck className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" aria-hidden />
        <div>
          <span className="font-semibold text-slate-200">Local-First Privacy Protocol: </span>
          All Excel, CSV, and grade reports are parsed entirely in memory within your browser session. No student records, grades, or faculty identifiers are ever transmitted externally.
        </div>
      </div>
    </div>
  );
}
