'use client';

import { useState } from 'react';

type Mode = 'walker' | 'space';

/**
 * Pure-SVG retro pixel animation strip for the Overview Command Header.
 * Toggle between a Claude-inspired walking pixel mascot and a Nokia-style Space Impact scene.
 * Zero external dependencies; pauses automatically under `prefers-reduced-motion: reduce`.
 */
export function PixelBannerStrip() {
  const [mode, setMode] = useState<Mode>('walker');

  return (
    <div className="mt-5 flex items-center justify-between gap-3 border-t border-hair-soft pt-3">
      {/* Animation Stage */}
      <div
        aria-hidden="true"
        className="relative h-12 flex-1 overflow-hidden rounded-md border border-hair-soft bg-qa-bg/80"
      >
        {mode === 'walker' ? (
          <div className="relative h-full w-full">
            {/* Scrolling desert pixel ground */}
            <div className="pixel-ground pixel-ground-scroll absolute inset-x-0 bottom-1 h-[2px] opacity-40" />

            {/* Subtle drifting pixel clouds */}
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full text-qa-ink4 opacity-30"
              shapeRendering="crispEdges"
            >
              <rect x="24%" y="6" width="10" height="2" fill="currentColor" />
              <rect x="26%" y="4" width="6" height="2" fill="currentColor" />
              <rect x="68%" y="8" width="12" height="2" fill="currentColor" />
              <rect x="70%" y="6" width="6" height="2" fill="currentColor" />
            </svg>

            {/* Scrolling pixel cacti (synchronized to Claude's jump at left: 12%) */}
            <div className="pixel-cactus-1 absolute inset-x-0 bottom-1.5">
              <svg
                width="14"
                height="18"
                viewBox="0 0 7 9"
                shapeRendering="crispEdges"
                className="block text-qa-green-t"
              >
                <rect x="3" y="0" width="1" height="9" fill="currentColor" />
                <rect x="1" y="2" width="1" height="3" fill="currentColor" />
                <rect x="2" y="4" width="1" height="1" fill="currentColor" />
                <rect x="5" y="1" width="1" height="4" fill="currentColor" />
                <rect x="4" y="4" width="1" height="1" fill="currentColor" />
              </svg>
            </div>
            <div className="pixel-cactus-2 absolute inset-x-0 bottom-1.5">
              <svg
                width="18"
                height="14"
                viewBox="0 0 9 7"
                shapeRendering="crispEdges"
                className="block text-qa-green-t"
              >
                <rect x="2" y="1" width="1" height="6" fill="currentColor" />
                <rect x="0" y="3" width="1" height="2" fill="currentColor" />
                <rect x="1" y="4" width="1" height="1" fill="currentColor" />
                <rect x="6" y="0" width="1" height="7" fill="currentColor" />
                <rect x="4" y="2" width="1" height="2" fill="currentColor" />
                <rect x="5" y="3" width="1" height="1" fill="currentColor" />
                <rect x="8" y="2" width="1" height="2" fill="currentColor" />
                <rect x="7" y="3" width="1" height="1" fill="currentColor" />
              </svg>
            </div>

            {/* Running & cactus-jumping pixel Claude mascot (burnt-orange #d25611) */}
            <div className="pixel-dino-jump absolute bottom-1.5 left-[12%]">
              <svg
                width="26"
                height="20"
                viewBox="0 0 13 10"
                shapeRendering="crispEdges"
                className="block"
              >
                {/* Head / body */}
                <rect x="2" y="1" width="9" height="5" fill="#d25611" />
                {/* Side ears / arms */}
                <rect x="1" y="3" width="1" height="2" fill="#d25611" />
                <rect x="11" y="3" width="1" height="2" fill="#d25611" />
                {/* Eyes */}
                <rect x="4" y="2" width="1" height="2" className="fill-qa-bg" />
                <rect x="8" y="2" width="1" height="2" className="fill-qa-bg" />
                {/* Animated running legs */}
                <g className="pixel-legs-a">
                  <rect x="3" y="6" width="1" height="3" fill="#d25611" />
                  <rect x="5" y="6" width="1" height="2" fill="#d25611" />
                  <rect x="7" y="6" width="1" height="2" fill="#d25611" />
                  <rect x="9" y="6" width="1" height="3" fill="#d25611" />
                </g>
                <g className="pixel-legs-b">
                  <rect x="2" y="6" width="1" height="2" fill="#d25611" />
                  <rect x="4" y="6" width="1" height="3" fill="#d25611" />
                  <rect x="8" y="6" width="1" height="3" fill="#d25611" />
                  <rect x="10" y="6" width="1" height="2" fill="#d25611" />
                </g>
              </svg>
            </div>
          </div>
        ) : (
          <div className="relative h-full w-full">
            {/* Scrolling pixel starfield */}
            <div className="pixel-stars absolute inset-0 opacity-40" />

            {/* Player Space Impact starfighter */}
            <div className="pixel-ship-bob absolute left-4 top-1/2 -translate-y-1/2">
              <svg
                width="26"
                height="14"
                viewBox="0 0 13 7"
                shapeRendering="crispEdges"
                className="block text-qa-ink"
              >
                <rect x="1" y="1" width="3" height="1" fill="currentColor" />
                <rect x="2" y="2" width="6" height="1" fill="currentColor" />
                <rect x="3" y="3" width="9" height="1" fill="currentColor" />
                <rect x="2" y="4" width="6" height="1" fill="currentColor" />
                <rect x="1" y="5" width="3" height="1" fill="currentColor" />
                {/* Thruster flame */}
                <rect x="0" y="3" width="2" height="1" fill="#d25611" />
              </svg>
            </div>

            {/* Laser bolts */}
            <div className="pixel-laser-1 absolute left-11 top-1/2 h-[2px] w-3 -translate-y-1/2 bg-qa-brand" />
            <div className="pixel-laser-2 absolute left-11 top-1/2 h-[2px] w-3 -translate-y-1/2 bg-qa-brand" />

            {/* Incoming pixel invaders */}
            <div className="pixel-invader-1 absolute right-0 top-1.5">
              <svg
                width="18"
                height="12"
                viewBox="0 0 9 6"
                shapeRendering="crispEdges"
                className="block text-qa-ink2"
              >
                <rect x="2" y="0" width="5" height="1" fill="currentColor" />
                <rect x="1" y="1" width="7" height="2" fill="currentColor" />
                <rect x="2" y="1" width="1" height="1" className="fill-qa-bg" />
                <rect x="6" y="1" width="1" height="1" className="fill-qa-bg" />
                <rect x="0" y="3" width="2" height="1" fill="currentColor" />
                <rect x="3" y="3" width="3" height="1" fill="currentColor" />
                <rect x="7" y="3" width="2" height="1" fill="currentColor" />
                <rect x="1" y="4" width="1" height="1" fill="currentColor" />
                <rect x="7" y="4" width="1" height="1" fill="currentColor" />
              </svg>
            </div>
            <div className="pixel-invader-2 absolute right-0 bottom-1.5">
              <svg
                width="16"
                height="10"
                viewBox="0 0 8 5"
                shapeRendering="crispEdges"
                className="block text-qa-ink3"
              >
                <rect x="2" y="0" width="4" height="1" fill="currentColor" />
                <rect x="1" y="1" width="6" height="2" fill="currentColor" />
                <rect x="2" y="1" width="1" height="1" className="fill-qa-bg" />
                <rect x="5" y="1" width="1" height="1" className="fill-qa-bg" />
                <rect x="0" y="3" width="2" height="1" fill="currentColor" />
                <rect x="6" y="3" width="2" height="1" fill="currentColor" />
              </svg>
            </div>
          </div>
        )}
      </div>

      {/* Mode Switcher */}
      <div
        role="group"
        aria-label="Hero pixel animation mode"
        className="inline-flex shrink-0 rounded-md border border-hair bg-qa-bg p-0.5 font-mono text-xs"
      >
        <button
          type="button"
          onClick={() => setMode('walker')}
          aria-pressed={mode === 'walker'}
          className={`inline-flex min-h-[28px] items-center rounded px-2.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link ${
            mode === 'walker' ? 'bg-qa-s3 text-qa-ink' : 'text-qa-ink3 hover-fine:text-qa-ink'
          }`}
        >
          Walker
        </button>
        <button
          type="button"
          onClick={() => setMode('space')}
          aria-pressed={mode === 'space'}
          className={`inline-flex min-h-[28px] items-center rounded px-2.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link ${
            mode === 'space' ? 'bg-qa-s3 text-qa-ink' : 'text-qa-ink3 hover-fine:text-qa-ink'
          }`}
        >
          Space
        </button>
      </div>
    </div>
  );
}
