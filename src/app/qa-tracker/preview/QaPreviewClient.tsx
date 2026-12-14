'use client';

import { useState } from 'react';
import { createInMemoryQaWorkspaceAdapter } from '@/lib/qa-tracker/inMemoryWorkspaceAdapter';
import { CATEGORY_COLORS, type QaCategory, type QaMilestone, type QaSystem } from '@/lib/qa-tracker/types';
import { QaWorkspaceProvider } from '../QaWorkspaceProvider';
import { TimelineSection, type TimelineFilter } from '../TimelineSection';

const PREVIEW_SYSTEM: QaSystem = {
  id: 'preview-sys',
  name: 'Preview System',
  code: 'PREVIEW',
  environmentUrl: '',
  owner: 'QA Team',
  version: '',
  phase: 'In QA',
  notes: '',
  createdAt: 0,
  updatedAt: 0,
};

const INITIAL_CATEGORIES: QaCategory[] = [
  { id: 'cat-1', systemId: 'preview-sys', scope: 'milestones', name: 'Planning', color: CATEGORY_COLORS[1], createdAt: 0 },
  { id: 'cat-2', systemId: 'preview-sys', scope: 'milestones', name: 'UAT', color: CATEGORY_COLORS[0], createdAt: 0 },
];

const INITIAL_MILESTONES: QaMilestone[] = [
  {
    id: 'ms-1',
    systemId: 'preview-sys',
    title: 'Kickoff & Scope Alignment',
    phase: 'Phase 1',
    targetDate: '2026-11-10',
    status: 'Done',
    owner: 'QA Lead',
    notes: 'Confirmed synthetic preview fixture.',
    sortOrder: 0,
    updatedAt: 0,
    categoryIds: ['cat-1'],
  },
  {
    id: 'ms-2',
    systemId: 'preview-sys',
    title: 'UAT Regression Walkthrough',
    phase: 'Phase 1',
    targetDate: '2026-12-01',
    status: 'In Progress',
    owner: 'QA Team',
    notes: 'Pending sign-off checklist.',
    sortOrder: 1,
    updatedAt: 0,
    categoryIds: ['cat-2'],
  },
  {
    id: 'ms-3',
    systemId: 'preview-sys',
    title: 'Production Cutover Readiness',
    phase: 'Phase 2',
    targetDate: '2026-12-28',
    status: 'Not Started',
    owner: 'Engineering',
    notes: '',
    sortOrder: 2,
    updatedAt: 0,
    categoryIds: [],
  },
];

export function QaPreviewClient() {
  // Synthetic fixtures in the same in-memory adapter the unit tests use; nothing leaves the browser.
  const [adapter] = useState(() =>
    createInMemoryQaWorkspaceAdapter({
      systems: [PREVIEW_SYSTEM],
      milestones: INITIAL_MILESTONES,
      categories: INITIAL_CATEGORIES,
    }),
  );
  const [filter, setFilter] = useState<TimelineFilter>('All');

  return (
    <QaWorkspaceProvider adapter={adapter}>
      <div className="space-y-6">
        <div className="rounded-xl border border-hair bg-qa-s1 p-4">
          <p className="font-mono text-xs text-qa-ink3">DEV FIXTURE PREVIEW (synthetic data only · 404 in production)</p>
          <h1 className="mt-1 text-xl font-bold text-qa-ink">QA Tracker Timeline Preview</h1>
        </div>

        <TimelineSection todayIso="2026-12-14" filter={filter} onFilterChange={setFilter} />
      </div>
    </QaWorkspaceProvider>
  );
}
