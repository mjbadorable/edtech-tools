'use client';

import { useEffect, useState, type ComponentType } from 'react';

const WIDE = '(min-width: 1024px)';

/**
 * Decorative 3D knot beside the hero headline. Three.js is fetched with a plain
 * dynamic import only once the viewport is wide enough, so phones never download it.
 */
export function HeroKnot() {
  const [Scene, setScene] = useState<ComponentType | null>(null);

  useEffect(() => {
    const mq = window.matchMedia(WIDE);
    let cancelled = false;
    const load = () => {
      if (!mq.matches) return;
      mq.removeEventListener('change', load);
      void import('./HeroKnotScene').then((m) => {
        if (!cancelled) setScene(() => m.default);
      });
    };
    load();
    mq.addEventListener('change', load);
    return () => {
      cancelled = true;
      mq.removeEventListener('change', load);
    };
  }, []);

  return (
    <div aria-hidden="true" className="relative hidden aspect-square w-full max-w-[460px] justify-self-center lg:block">
      {/* Soft floor shadow grounds the floating knot. */}
      <div className="absolute bottom-[9%] left-1/2 h-[7%] w-[46%] -translate-x-1/2 rounded-[50%] bg-qa-ink/10 blur-xl" />
      {Scene && <Scene />}
    </div>
  );
}
