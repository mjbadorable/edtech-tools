'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface QaMenuProps {
  trigger: (props: {
    open: boolean;
    toggle: () => void;
    ref: React.RefObject<HTMLButtonElement | null>;
  }) => React.ReactNode;
  align?: 'left' | 'right';
  widthClass?: string;
  /** Wrapper layout; defaults to inline. Pass "relative block w-full" for a full-width form field trigger. */
  wrapClass?: string;
  children: (close: () => void) => React.ReactNode;
}

interface MenuCoords {
  top: number;
  left: number;
  dropUp: boolean;
  ready: boolean;
}

export function QaMenu({
  trigger,
  align = 'right',
  widthClass = 'w-64',
  wrapClass = 'relative inline-block',
  children,
}: QaMenuProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<MenuCoords>({ top: 0, left: 0, dropUp: false, ready: false });

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    const menuEl = menuRef.current;
    if (!triggerEl || !menuEl) return;

    const t = triggerEl.getBoundingClientRect();
    const menuWidth = menuEl.offsetWidth || 200;
    const menuHeight = menuEl.offsetHeight || 160;
    const pad = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const spaceBelow = vh - t.bottom - pad;
    const spaceAbove = t.top - pad;
    const dropUp = spaceBelow < menuHeight && spaceAbove > spaceBelow;

    let top = dropUp ? t.top - menuHeight - 6 : t.bottom + 6;
    top = Math.max(pad, Math.min(top, vh - menuHeight - pad));

    let left = align === 'right' ? t.right - menuWidth : t.left;
    left = Math.max(pad, Math.min(left, vw - menuWidth - pad));

    setCoords({ top, left, dropUp, ready: true });
  }, [align]);

  useLayoutEffect(() => {
    if (!open) {
      setCoords((c) => (c.ready ? { ...c, ready: false } : c));
      return;
    }
    updatePosition();
  }, [open, updatePosition]);

  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        // Stop every later Escape listener, including others on document itself, so only this menu closes.
        e.stopImmediatePropagation();
        setOpen(false);
        requestAnimationFrame(() => triggerRef.current?.focus());
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        wrapRef.current &&
        !wrapRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    const onReposition = () => updatePosition();

    // Capture phase so an open menu intercepts Escape before any parent modal's Escape handler.
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }, [open, updatePosition]);

  return (
    <div ref={wrapRef} className={wrapClass}>
      {trigger({ open, toggle: () => setOpen((v) => !v), ref: triggerRef })}
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            className={`qa-menu fixed z-[90] max-h-[calc(100vh-16px)] overflow-y-auto ${widthClass} rounded-lg border border-hair-strong bg-qa-menu p-1.5 shadow-2xl`}
            style={{
              top: coords.top,
              left: coords.left,
              visibility: coords.ready ? 'visible' : 'hidden',
              transformOrigin: coords.dropUp
                ? align === 'right'
                  ? 'bottom right'
                  : 'bottom left'
                : align === 'right'
                  ? 'top right'
                  : 'top left',
            }}
          >
            {children(close)}
          </div>,
          document.body,
        )}
    </div>
  );
}
