'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ClipboardCheck, Command, FileSpreadsheet, LayoutGrid, Menu, Search, Terminal, UsersRound, X } from 'lucide-react';
import ThemeToggle from './ThemeToggle';

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link';

const IDE_TABS = [
  { href: '/', tabLabel: 'overview.hub', label: 'Overview', icon: LayoutGrid },
  { href: '/grade-report', tabLabel: 'grade-report', label: 'Grade Report', icon: FileSpreadsheet },
  { href: '/qa-tracker', tabLabel: 'qa-tracker', label: 'QA Tracker', icon: ClipboardCheck },
];

const QUICK_COMMANDS = [
  { label: 'Overview Hub', hint: 'overview.hub', href: '/' },
  { label: 'MasterSoft Grade Encoding Report', hint: 'grade-report', href: '/grade-report' },
  { label: 'QA System Tracker — Timeline', hint: 'qa-tracker?tab=timeline', href: '/qa-tracker?tab=timeline' },
  { label: 'QA System Tracker — Test Cases', hint: 'qa-tracker?tab=cases', href: '/qa-tracker?tab=cases' },
  { label: 'QA System Tracker — Bug Log (Kanban)', hint: 'qa-tracker?tab=bugs', href: '/qa-tracker?tab=bugs' },
  { label: 'QA System Tracker — Meeting Minutes', hint: 'qa-tracker?tab=meetings', href: '/qa-tracker?tab=meetings' },
];

/** Locks page scroll while an overlay (palette or drawer) is open. */
function useScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [locked]);
}

export function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  const isQa = pathname.startsWith('/qa-tracker');
  const isGrade = pathname.startsWith('/grade-report');

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useScrollLock(cmdOpen || mobileNavOpen);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  const openPalette = useCallback(() => {
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    setCmdQuery('');
    setActiveIndex(0);
    setCmdOpen(true);
  }, []);

  const closePalette = useCallback(() => {
    setCmdOpen(false);
    requestAnimationFrame(() => {
      const el = returnFocusRef.current;
      if (el && el.isConnected) el.focus();
    });
  }, []);

  const closeDrawer = useCallback(() => {
    setMobileNavOpen(false);
    requestAnimationFrame(() => menuButtonRef.current?.focus());
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (cmdOpen) {
          closePalette();
          return;
        }
        // Never stack the palette over another open dialog (PDF preview, letterhead, drawer...).
        if (document.querySelector('[aria-modal="true"]')) return;
        openPalette();
      } else if (e.key === 'Escape' && mobileNavOpen && !cmdOpen) {
        closeDrawer();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cmdOpen, mobileNavOpen, openPalette, closePalette, closeDrawer]);

  const q = cmdQuery.trim().toLowerCase();
  const filteredCommands = QUICK_COMMANDS.filter(
    (c) => !q || c.label.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q),
  );
  const safeIndex = Math.min(activeIndex, Math.max(0, filteredCommands.length - 1));

  function runCommand(href: string) {
    setCmdOpen(false);
    router.push(href);
  }

  function onPaletteKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closePalette();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (filteredCommands.length ? (i + 1) % filteredCommands.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (filteredCommands.length ? (i - 1 + filteredCommands.length) % filteredCommands.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const cmd = filteredCommands[safeIndex];
      if (cmd) runCommand(cmd.href);
    } else if (e.key === 'Tab') {
      e.preventDefault(); // keep focus in the palette's search; arrows choose the result
    }
  }

  const sidebarContent = (inDrawer: boolean) => (
    <div className="flex h-full flex-col bg-qa-s1 text-qa-ink">
      {/* Brand Header */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-hair px-3.5">
        <Link href="/" className={`inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-qa-ink ${FOCUS}`}>
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-hair bg-qa-s3 text-qa-ink">
            <Terminal className="h-3.5 w-3.5" aria-hidden />
          </span>
          <span>EdTech Tools</span>
        </Link>
        {inDrawer ? (
          <button
            type="button"
            aria-label="Close navigation"
            onClick={closeDrawer}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-md border border-hair bg-qa-s2 text-qa-ink2 hover-fine:bg-qa-s3 hover-fine:text-qa-ink ${FOCUS}`}
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        ) : (
          <span className="font-mono text-xs text-qa-ink4">v1.0</span>
        )}
      </div>

      {/* Explorer Tree */}
      <nav aria-label="Tools" className="flex-1 space-y-1 overflow-y-auto px-2.5 py-4">
        <p className="px-2 pb-1 font-mono text-xs font-medium uppercase tracking-wider text-qa-ink4">Tools</p>
        {IDE_TABS.map((item) => {
          const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`group relative flex min-h-[36px] items-center justify-between gap-2 rounded-md px-2.5 text-sm transition-colors duration-150 ${FOCUS} ${
                active ? 'bg-qa-s3 font-medium text-qa-ink' : 'text-qa-ink3 hover-fine:bg-qa-s2 hover-fine:text-qa-ink'
              }`}
            >
              {active && <span className="absolute inset-y-1.5 left-0 w-[2px] rounded-r bg-qa-brand" aria-hidden />}
              <span className="flex min-w-0 items-center gap-2">
                {item.href === '/' ? (
                  <Icon className="h-4 w-4 shrink-0 text-qa-ink3" aria-hidden />
                ) : (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#00bb7f]" aria-hidden />
                )}
                <span className="truncate">{item.label}</span>
              </span>
              {item.href !== '/' && (
                <span className="rounded bg-qa-green-b px-1.5 py-0.5 font-mono text-xs font-medium text-qa-green-t">
                  Live
                </span>
              )}
            </Link>
          );
        })}

        <div
          aria-disabled="true"
          className="flex min-h-[36px] items-center justify-between gap-2 rounded-md px-2.5 text-sm text-qa-ink4"
        >
          <span className="flex min-w-0 items-center gap-2">
            <UsersRound className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden />
            <span className="truncate">NEO LMS Migration</span>
          </span>
          <span className="rounded border border-hair px-1.5 py-0.5 font-mono text-xs text-qa-ink4">Planned</span>
        </div>
      </nav>

      {/* Bottom Quick Switch */}
      <div className="shrink-0 border-t border-hair p-2.5">
        <button
          type="button"
          onClick={openPalette}
          className={`flex min-h-[36px] w-full items-center justify-between gap-2 rounded-md border border-hair bg-qa-bg px-2.5 text-xs text-qa-ink3 transition-colors hover-fine:border-hair-strong hover-fine:text-qa-ink ${FOCUS}`}
        >
          <span className="inline-flex items-center gap-2">
            <Command className="h-3.5 w-3.5" aria-hidden />
            <span>Quick Switch</span>
          </span>
          <kbd className="rounded border border-hair bg-qa-s2 px-1.5 py-0.5 font-mono text-xs text-qa-ink4">Ctrl K</kbd>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-qa-bg font-sans text-qa-ink transition-colors duration-200">
      {/* Desktop IDE Sidebar */}
      <aside aria-label="Workspace Explorer" className="sticky top-0 hidden h-screen w-[232px] shrink-0 border-r border-hair lg:block">
        {sidebarContent(false)}
      </aside>

      {/* Mobile Slide-Over Explorer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-scrim" aria-hidden onClick={closeDrawer} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Workspace navigation"
            className="relative z-10 h-full w-[260px] border-r border-hair shadow-2xl"
          >
            {sidebarContent(true)}
          </div>
        </div>
      )}

      {/* Right IDE Main Column */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        {/* Top IDE Tab Bar */}
        <header className="sticky top-0 z-40 flex h-11 w-full items-center justify-between gap-2 border-b border-hair bg-qa-bar px-2 sm:px-3">
          <div className="flex min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              ref={menuButtonRef}
              type="button"
              aria-label="Open workspace navigation"
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen(true)}
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-hair bg-qa-s1 text-qa-ink2 hover-fine:bg-qa-s3 hover-fine:text-qa-ink lg:hidden ${FOCUS}`}
            >
              <Menu className="h-4 w-4" aria-hidden />
            </button>

            <nav aria-label="Open tabs" className="flex h-11 items-end gap-0.5 pt-1">
              {IDE_TABS.map((item) => {
                const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={`relative inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-t-md px-3 font-mono text-xs transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-qa-link ${
                      active
                        ? 'border-x border-t border-hair bg-qa-s1 text-qa-ink before:absolute before:inset-x-0 before:top-0 before:h-[2px] before:rounded-t-md before:bg-qa-brand'
                        : 'text-qa-ink3 hover-fine:bg-qa-s2/60 hover-fine:text-qa-ink'
                    }`}
                  >
                    <span>{item.tabLabel}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden items-center gap-1.5 font-mono text-xs text-qa-ink3 md:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00bb7f]" aria-hidden />
              <span>{isQa ? 'Passcode protected' : 'Local-first'}</span>
            </div>

            <ThemeToggle
              className={`relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-hair bg-qa-s1 text-qa-ink2 transition-colors hover-fine:bg-qa-s3 hover-fine:text-qa-ink ${FOCUS}`}
            />

            {!isGrade && (
              <Link
                href="/grade-report"
                className={`hidden h-9 items-center justify-center rounded-md bg-qa-accent px-3 text-xs font-semibold text-qa-primary-fg transition-colors hover-fine:bg-qa-accent-h sm:inline-flex ${FOCUS}`}
              >
                Open Grade Report
              </Link>
            )}
          </div>
        </header>

        {/* Workspace Canvas */}
        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>

        {/* Bottom IDE Status Bar (static facts only; no live connection claims) */}
        <footer className="mt-auto border-t border-hair bg-qa-s1 px-3 py-1.5 font-mono text-xs text-qa-ink3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00bb7f]" aria-hidden />
              <span>
                {isQa
                  ? 'Shared QA workspace · passcode protected'
                  : 'Local-first grade engine · files never uploaded'}
              </span>
            </span>
            <div className="flex items-center gap-3 text-qa-ink4">
              <button type="button" onClick={openPalette} className={`rounded hover-fine:text-qa-ink ${FOCUS}`}>
                Ctrl+K Quick Switch
              </button>
              <span className="hidden sm:inline" aria-hidden>
                ·
              </span>
              <span className="hidden sm:inline">EdTech Tools v1.0</span>
            </div>
          </div>
        </footer>
      </div>

      {/* Command Palette (Ctrl+K / Cmd+K) */}
      {cmdOpen && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center bg-scrim px-4 pt-[15vh]" onClick={closePalette}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Quick Switch"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={onPaletteKeyDown}
            className="w-full max-w-lg overflow-hidden rounded-xl border border-hair-strong bg-qa-s1 shadow-2xl"
          >
            <div className="flex items-center gap-2.5 border-b border-hair px-3.5 py-2.5">
              <Search className="h-4 w-4 text-qa-ink4" aria-hidden />
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => {
                  setCmdQuery(e.target.value);
                  setActiveIndex(0);
                }}
                placeholder="Jump to tool or QA tab..."
                aria-label="Search tools and QA tabs"
                role="combobox"
                aria-expanded="true"
                aria-controls="quick-switch-list"
                aria-activedescendant={filteredCommands[safeIndex] ? `quick-switch-${safeIndex}` : undefined}
                className="w-full bg-transparent text-sm text-qa-ink placeholder:text-qa-ink4 focus:outline-none"
              />
              <kbd className="rounded border border-hair bg-qa-s2 px-1.5 py-0.5 font-mono text-xs text-qa-ink4">ESC</kbd>
            </div>
            <div id="quick-switch-list" role="listbox" aria-label="Results" className="max-h-72 overflow-y-auto p-1.5">
              {filteredCommands.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-qa-ink4">No matching views.</p>
              ) : (
                filteredCommands.map((cmd, i) => {
                  const selected = i === safeIndex;
                  return (
                    <button
                      key={cmd.href}
                      id={`quick-switch-${i}`}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      tabIndex={-1}
                      onMouseEnter={() => setActiveIndex(i)}
                      onClick={() => runCommand(cmd.href)}
                      className={`flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors ${
                        selected ? 'bg-qa-s3 text-qa-ink' : 'text-qa-ink2'
                      }`}
                    >
                      <span>{cmd.label}</span>
                      <span className="font-mono text-xs text-qa-ink4">{cmd.hint}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
