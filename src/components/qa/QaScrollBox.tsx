'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowUp } from 'lucide-react';

const SHOW_JUMP_AFTER_PX = 320;

interface QaScrollAreaProps {
  /** Accessible name of the scrollable region. */
  label: string;
  /** Classes for the scroller (height, padding, spacing). */
  className: string;
  children: ReactNode;
}

/**
 * A scrollable region with a "Back to top" button that appears once the user
 * has scrolled down. `data-qa-scroll` lets QaMenu open upward when it would be
 * clipped by the region.
 */
export function QaScrollArea({ label, className, children }: QaScrollAreaProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [showJump, setShowJump] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => setShowJump(el.scrollTop > SHOW_JUMP_AFTER_PX);
    onScroll();
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  function jumpToTop() {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    el.focus({ preventScroll: true });
  }

  return (
    <div className="relative">
      <div
        ref={ref}
        data-qa-scroll
        tabIndex={0}
        role="region"
        aria-label={label}
        className={`qa-scroll overflow-y-auto overscroll-contain focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-qa-link ${className}`}
      >
        {children}
      </div>
      <button
        type="button"
        onClick={jumpToTop}
        aria-label="Back to top"
        title="Back to top"
        tabIndex={showJump ? 0 : -1}
        aria-hidden={!showJump}
        className={`qa-jump absolute bottom-4 right-4 z-10 inline-flex h-10 items-center gap-1.5 rounded-md border border-hair-strong bg-qa-s1 px-3 text-xs font-semibold text-qa-ink shadow-lg hover-fine:bg-qa-s3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link ${
          showJump ? 'qa-jump-on' : 'pointer-events-none'
        }`}
      >
        <ArrowUp className="h-4 w-4" aria-hidden />
        <span className="hidden sm:inline">Top</span>
      </button>
    </div>
  );
}

interface QaScrollBoxProps {
  /** Number of items shown, for the header count. */
  count: number;
  /** Singular and plural noun for the header, e.g. ['defect', 'defects']. */
  noun: [string, string];
  /** Accessible name of the scrollable region. */
  label: string;
  /** List-level controls shown at the right of the header (e.g. Collapse all). */
  actions?: ReactNode;
  /** Replaces the count on the left of the header, e.g. the status filter (which carries its own counts). */
  leading?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** A long list contained in a fixed-height panel with a count header and Back to top. */
export function QaScrollBox({ count, noun, label, actions, leading, className = 'space-y-3', children }: QaScrollBoxProps) {
  return (
    <div className="overflow-hidden rounded-xl bg-qa-s2">
      <div
        className={`flex min-h-[44px] flex-wrap items-center justify-between gap-x-3 gap-y-2 text-sm text-qa-ink3 ${
          leading ? 'px-3 pb-0 pt-3' : 'px-5 pb-1 pt-2.5'
        }`}
      >
        {leading ? (
          <div className="min-w-0 max-w-full">{leading}</div>
        ) : (
          <span>
            <span className="font-semibold text-qa-ink tabular-nums">{count}</span> {count === 1 ? noun[0] : noun[1]}
          </span>
        )}
        {actions && <div className="flex items-center gap-1">{actions}</div>}
      </div>
      <QaScrollArea label={label} className={`max-h-[min(85vh,1100px)] p-3 ${className}`}>
        {children}
      </QaScrollArea>
    </div>
  );
}
