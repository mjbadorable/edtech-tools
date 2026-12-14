'use client';

import { useMemo, useState } from 'react';
import { TimelineSection, type TimelineFilter } from '../TimelineSection';
import type { CategoryApi } from '@/components/qa/QaCategories';
import type { MilestonePatch, MilestoneStatus, QaCategory, QaMilestone } from '@/lib/qa-tracker/types';

const INITIAL_CATEGORIES: QaCategory[] = [
  { id: 'cat-1', systemId: 'preview-sys', scope: 'milestones', name: 'Planning', color: 'green', createdAt: 0 },
  { id: 'cat-2', systemId: 'preview-sys', scope: 'milestones', name: 'UAT', color: 'blue', createdAt: 0 },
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
  const [milestones, setMilestones] = useState<QaMilestone[]>(INITIAL_MILESTONES);
  const [categories, setCategories] = useState<QaCategory[]>(INITIAL_CATEGORIES);
  const [filter, setFilter] = useState<TimelineFilter>('All');

  const categoryApi = useMemo<CategoryApi>(
    () => ({
      categories,
      create: async (name, color) => {
        setCategories((prev) => [
          ...prev,
          { id: `cat-${Date.now()}`, systemId: 'preview-sys', scope: 'milestones', name, color, createdAt: Date.now() },
        ]);
      },
      update: async (id, name, color) => {
        setCategories((prev) => prev.map((c) => (c.id === id ? { ...c, name, color } : c)));
      },
      remove: async (id) => {
        setCategories((prev) => prev.filter((c) => c.id !== id));
        setMilestones((prev) => prev.map((m) => ({ ...m, categoryIds: (m.categoryIds ?? []).filter((x) => x !== id) })));
      },
      setItem: async (itemId, categoryIds) => {
        setMilestones((prev) => prev.map((m) => (m.id === itemId ? { ...m, categoryIds } : m)));
      },
      analyze: () => [],
      applyAuto: async () => ({ created: 0, tagged: 0 }),
    }),
    [categories],
  );

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-hair bg-qa-s1 p-4">
        <p className="font-mono text-xs text-qa-ink3">DEV FIXTURE PREVIEW (synthetic data only · 404 in production)</p>
        <h1 className="mt-1 text-xl font-bold text-qa-ink">QA Tracker Timeline Preview</h1>
      </div>

      <TimelineSection
        milestones={milestones}
        categoryApi={categoryApi}
        todayIso="2026-12-14"
        filter={filter}
        onFilterChange={setFilter}
        onAdd={async (input) => {
          setMilestones((prev) => [
            ...prev,
            {
              id: `ms-${Date.now()}`,
              systemId: 'preview-sys',
              ...input,
              status: 'Not Started',
              notes: '',
              sortOrder: prev.length,
              updatedAt: Date.now(),
              categoryIds: [],
            },
          ]);
        }}
        onUpdate={async (milestoneId, patch: MilestonePatch) => {
          setMilestones((prev) => prev.map((m) => (m.id === milestoneId ? { ...m, ...patch } : m)));
        }}
        onStatusChange={async (milestoneId, status: MilestoneStatus) => {
          setMilestones((prev) => prev.map((m) => (m.id === milestoneId ? { ...m, status } : m)));
        }}
        onPhaseChange={async (milestoneId, phase) => {
          setMilestones((prev) => prev.map((m) => (m.id === milestoneId ? { ...m, phase } : m)));
        }}
        onDelete={async (milestoneId) => {
          setMilestones((prev) => prev.filter((m) => m.id !== milestoneId));
        }}
      />
    </div>
  );
}
