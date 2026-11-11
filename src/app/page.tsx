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
      accent: 'border-blue-500/20 bg-blue-50/50 dark:bg-blue-950/20 text-blue-600 dark:text-blue-400',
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
      accent: 'border-purple-500/20 bg-purple-50/50 dark:bg-purple-950/20 text-purple-600 dark:text-purple-400',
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
      accent: 'border-amber-500/20 bg-amber-50/50 dark:bg-amber-950/20 text-amber-600 dark:text-amber-400',
      badge: 'In Planning',
      available: false,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Editorial Welcome Header */}
      <div className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-6">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
          Academic Operations Hub
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
          A dedicated suite of deterministic, local-first tools designed to eliminate manual spreadsheet errors, automate executive academic reporting, and protect student privacy.
        </p>
      </div>

      {/* Tools Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {tools.map((tool) => {
          const Icon = tool.icon;
          const CardContent = (
            <div
              className={`group relative flex flex-col justify-between p-6 rounded-xl border bg-white dark:bg-slate-900 shadow-sm transition duration-200 h-full ${
                tool.available
                  ? 'border-slate-200 dark:border-slate-800 hover:shadow-md hover:border-indigo-400 dark:hover:border-indigo-600 cursor-pointer'
                  : 'border-slate-200/60 dark:border-slate-800/40 opacity-75 cursor-not-allowed'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className={`p-2.5 rounded-lg border ${tool.accent}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {tool.badge}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <h3 className={`font-semibold text-base transition ${
                    tool.available
                      ? 'text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}>
                    {tool.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {tool.description}
                  </p>
                </div>
              </div>

              <div className="pt-6 mt-6 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between text-xs font-medium">
                <span className="text-slate-400">{tool.status}</span>
                {tool.available ? (
                  <span className="inline-flex items-center space-x-1 text-indigo-600 dark:text-indigo-400 font-semibold group-hover:translate-x-1 transition">
                    <span>Launch</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                ) : (
                  <span className="text-slate-400">Locked</span>
                )}
              </div>
            </div>
          );

          return tool.available ? (
            <Link key={tool.id} href={tool.href} className="block">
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
      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/50 flex items-start space-x-3 text-xs text-slate-600 dark:text-slate-400">
        <ShieldCheck className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
        <div>
          <span className="font-semibold text-slate-800 dark:text-slate-200">Local-First Privacy Protocol: </span>
          All Excel, CSV, and grade reports are parsed entirely in memory within your browser session. No student records, grades, or faculty identifiers are ever transmitted externally.
        </div>
      </div>
    </div>
  );
}
