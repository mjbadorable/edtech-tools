'use client';

import { useEffect, useRef } from 'react';
import { isPlainKey, isTypingTarget } from '@/lib/shortcuts';

/**
 * Single-key shortcuts on the document. Ignored while the user types in a field, when a modifier key
 * is held, and whenever `enabled` is false (for example while a modal dialog is open).
 * A handler may return false to say it did not act, so another listener can take the key.
 */
export function useShortcuts(handlers: Record<string, () => void | boolean>, enabled: boolean): void {
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || !isPlainKey(e) || isTypingTarget(e.target as HTMLElement | null)) return;
      const fn = ref.current[e.key];
      if (!fn) return;
      if (fn() !== false) e.preventDefault(); // returning false leaves the key to other listeners
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [enabled]);
}
