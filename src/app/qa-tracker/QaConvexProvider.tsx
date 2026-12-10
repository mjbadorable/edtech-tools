'use client';

import { useMemo } from 'react';
import { ConvexProvider, ConvexReactClient } from 'convex/react';

export function QaConvexProvider({ children }: { children: React.ReactNode }) {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL?.trim();
  const client = useMemo(() => (url ? new ConvexReactClient(url) : null), [url]);

  if (!client) {
    return (
      <div className="rounded-xl border border-hair bg-surface p-6 space-y-4">
        <div className="space-y-1">
          <p className="font-mono text-[11px] uppercase tracking-wider text-ink-3">Convex Setup Required</p>
          <h2 className="text-lg font-semibold text-ink">Connect your Convex deployment to activate QA Tracker</h2>
        </div>
        <p className="text-sm text-ink-2">
          Your QA systems, timelines, test cases, and defects are stored in Convex behind a server-side passcode gate.
          Run these steps once to connect it:
        </p>
        <ol className="list-decimal space-y-2 pl-5 font-mono text-xs text-ink-2">
          <li>
            Initialize Convex in <code className="text-ink">edtech-tools</code>:{' '}
            <code className="rounded bg-panel px-1.5 py-0.5 text-ink">npx convex dev</code>
          </li>
          <li>
            Set your personal passcode on Convex:{' '}
            <code className="rounded bg-panel px-1.5 py-0.5 text-ink">npx convex env set QA_TRACKER_SECRET your-pin</code>
          </li>
          <li>
            Add <code className="rounded bg-panel px-1.5 py-0.5 text-ink">NEXT_PUBLIC_CONVEX_URL</code> to{' '}
            <code className="text-ink">.env.local</code> and Vercel Environment Variables, then redeploy.
          </li>
        </ol>
      </div>
    );
  }

  return <ConvexProvider client={client}>{children}</ConvexProvider>;
}
