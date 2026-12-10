'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

interface QaMenuProps {
  trigger: (props: {
    open: boolean;
    toggle: () => void;
    ref: React.RefObject<HTMLButtonElement | null>;
  }) => React.ReactNode;
  align?: 'left' | 'right';
  widthClass?: string;
  children: (close: () => void) => React.ReactNode;
}

export function QaMenu({ trigger, align = 'right', widthClass = 'w-64', children }: QaMenuProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [dropUp, setDropUp] = useState(false);

  // Open upward when the menu would be cut off below: either by the viewport or by a
  // scroll box it sits in (e.g. the contained Bug log list, marked with data-qa-scroll).
  useLayoutEffect(() => {
    if (!open) {
      setDropUp(false);
      return;
    }
    const menu = menuRef.current;
    const trigger = triggerRef.current;
    if (!menu || !trigger) return;
    const box = wrapRef.current?.closest<HTMLElement>('[data-qa-scroll]');
    const bounds = box ? box.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
    const t = trigger.getBoundingClientRect();
    const needed = menu.offsetHeight + 8;
    const spaceBelow = bounds.bottom - t.bottom;
    const spaceAbove = t.top - bounds.top;
    setDropUp(spaceBelow < needed && spaceAbove > spaceBelow);
  }, [open]);

  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        requestAnimationFrame(() => triggerRef.current?.focus());
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative inline-block">
      {trigger({ open, toggle: () => setOpen((v) => !v), ref: triggerRef })}
      {open && (
        <div
          ref={menuRef}
          role="menu"
          className={`qa-menu absolute z-50 ${dropUp ? 'bottom-full mb-2' : 'mt-2'} ${widthClass} rounded-[14px] bg-qa-menu p-1.5 ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
          style={dropUp ? { transformOrigin: align === 'right' ? 'bottom right' : 'bottom left' } : undefined}
        >
          {children(close)}
        </div>
      )}
    </div>
  );
}
