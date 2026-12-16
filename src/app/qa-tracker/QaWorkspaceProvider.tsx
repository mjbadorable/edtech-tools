'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { QaConfirmProvider } from '@/components/qa/QaConfirmDialog';
import { QaToast, type QaToastMessage } from '@/components/qa/QaToast';
import type { CategoryScope, QaActivityLog, QaSystem, QaTrashItem, QaWorkspaceSnapshot } from '@/lib/qa-tracker/types';
import { computeAllSystemSummaries, type SystemPortfolioSummary } from '@/lib/qa-tracker/v2Helpers';
import {
  buildQaBackup,
  createQaWorkspaceActions,
  type CategoryApi,
  type QaNoticeTone,
  type QaWorkspaceActions,
  type QaWorkspaceAdapter,
} from '@/lib/qa-tracker/workspace';

/** An action with its leading systemId already bound to the active system. */
type Bound<F> = F extends (systemId: string, ...rest: infer R) => infer Out ? (...args: R) => Out : never;

export type QaWorkspaceValue = {
  /** False until the first snapshot arrives. */
  ready: boolean;
  systems: QaSystem[];
  systemSummaries: SystemPortfolioSummary[];
  activeSystem: QaSystem | null;
  selectSystem: (systemId: string) => void;
  /** Records of the active system only. */
  milestones: QaWorkspaceSnapshot['milestones'];
  testCases: QaWorkspaceSnapshot['testCases'];
  bugs: QaWorkspaceSnapshot['bugs'];
  meetings: QaWorkspaceSnapshot['meetings'];
  trash: QaTrashItem[];
  activityLogs: QaActivityLog[];
  /** Add records to the active system. */
  addMilestone: Bound<QaWorkspaceActions['addMilestone']>;
  addTestCase: Bound<QaWorkspaceActions['addTestCase']>;
  addBug: Bound<QaWorkspaceActions['addBug']>;
  addMeeting: Bound<QaWorkspaceActions['addMeeting']>;
  emptyTrash: () => Promise<boolean>;
  /** Every action, by explicit id. */
  actions: QaWorkspaceActions;
  /** Categories and category actions for one tab of the active system. */
  categoryApi: (scope: CategoryScope) => CategoryApi;
  flash: (tone: QaNoticeTone, text: string) => void;
  /** Download every system as a lossless JSON backup. */
  downloadBackup: () => void;
};

const QaWorkspaceContext = createContext<QaWorkspaceValue | null>(null);

const EMPTY: QaWorkspaceSnapshot = { systems: [], milestones: [], testCases: [], bugs: [], meetings: [], categories: [], trash: [], activityLogs: [] };

export function QaWorkspaceProvider({ adapter, children }: { adapter: QaWorkspaceAdapter; children: ReactNode }) {
  const snapshot = adapter.useSnapshot();
  const snapRef = useRef(snapshot);
  snapRef.current = snapshot;

  const [toast, setToast] = useState<QaToastMessage | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  const flash = useCallback((tone: QaNoticeTone, text: string) => {
    const id = Date.now() + Math.random();
    setToast({ id, tone, text });
    timers.current.push(
      window.setTimeout(() => setToast((cur) => (cur?.id === id ? null : cur)), tone === 'error' ? 6000 : 4000),
    );
  }, []);

  const actions = useMemo(
    () => createQaWorkspaceActions({ adapter, getSnapshot: () => snapRef.current, notify: flash }),
    [adapter, flash],
  );

  const [selectedId, setSelectedId] = useState('');
  const data = snapshot ?? EMPTY;
  const activeSystem = data.systems.find((s) => s.id === selectedId) ?? data.systems[0] ?? null;
  const sysId = activeSystem?.id ?? '';

  const value = useMemo<QaWorkspaceValue>(() => {
    const own = <T extends { systemId: string }>(items: T[]) => (sysId ? items.filter((x) => x.systemId === sysId) : []);
    return {
      ready: snapshot !== undefined,
      systems: data.systems,
      systemSummaries: computeAllSystemSummaries(data),
      activeSystem,
      selectSystem: setSelectedId,
      milestones: own(data.milestones),
      testCases: own(data.testCases),
      bugs: own(data.bugs),
      meetings: own(data.meetings),
      trash: own(data.trash ?? []),
      activityLogs: own(data.activityLogs ?? []),
      actions,
      categoryApi: (scope) => actions.categoryApi(sysId, scope),
      addMilestone: (input) => actions.addMilestone(sysId, input),
      addTestCase: (input) => actions.addTestCase(sysId, input),
      addBug: (input) => actions.addBug(sysId, input),
      addMeeting: (input) => actions.addMeeting(sysId, input),
      emptyTrash: () => actions.emptyTrash(sysId),
      flash,
      downloadBackup: () => {
        const now = new Date();
        const blob = new Blob([JSON.stringify(buildQaBackup(data, now), null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `qa-tracker-backup-${now.toISOString().slice(0, 10)}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
    };
  }, [snapshot, data, activeSystem, sysId, actions, flash]);

  return (
    <QaWorkspaceContext.Provider value={value}>
      <QaConfirmProvider>
        <QaToast toast={toast} onDismiss={() => setToast(null)} />
        {children}
      </QaConfirmProvider>
    </QaWorkspaceContext.Provider>
  );
}

export function useQaWorkspace(): QaWorkspaceValue {
  const ctx = useContext(QaWorkspaceContext);
  if (!ctx) throw new Error('useQaWorkspace must be used inside <QaWorkspaceProvider>.');
  return ctx;
}
