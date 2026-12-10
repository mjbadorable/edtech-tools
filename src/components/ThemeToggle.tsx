'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

const KEY = 'edtech-tools-theme';

const apply = (dark: boolean) => document.documentElement.classList.toggle('dark', dark);

const stored = (): string | null => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null; // private mode or blocked storage: the toggle still works for this session
  }
};

/**
 * Two-state Sun/Moon toggle. The pre-paint script in layout.tsx has already put the right class
 * on <html>, so the icons are driven by CSS (`dark:`) and never flash. State here only feeds the label.
 */
export default function ThemeToggle({ className }: { className?: string } = {}) {
  const [dark, setDark] = useState<boolean | null>(null);

  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'));
    // Follow the OS only while the user has not made an explicit choice.
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => {
      if (stored() === null) {
        apply(e.matches);
        setDark(e.matches);
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const toggle = () => {
    const next = !document.documentElement.classList.contains('dark');
    apply(next);
    setDark(next);
    try {
      localStorage.setItem(KEY, next ? 'dark' : 'light');
    } catch {
      /* ignore: preference just will not persist */
    }
  };

  const label = dark === null ? 'Toggle theme' : dark ? 'Switch to light theme' : 'Switch to dark theme';
  const icon =
    'absolute inset-0 m-auto h-4 w-4 transition duration-150 ease-out';

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className={
        className ??
        'relative h-8 w-8 shrink-0 rounded-md border border-hair bg-surface text-ink-2 transition duration-100 hover:border-hair-strong hover:text-ink active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-focusring'
      }
    >
      {/* Dark theme shows the Sun (click for light); light theme shows the Moon (click for dark). */}
      <Sun className={`${icon} -rotate-45 scale-50 opacity-0 dark:rotate-0 dark:scale-100 dark:opacity-100`} aria-hidden />
      <Moon className={`${icon} rotate-0 scale-100 opacity-100 dark:rotate-45 dark:scale-50 dark:opacity-0`} aria-hidden />
    </button>
  );
}
