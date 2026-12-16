'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useConvex } from 'convex/react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  LayoutGrid,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
  Settings,
  Share2,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import { QaMenu } from '@/components/qa/QaMenu';
import { useQaConfirm } from '@/components/qa/QaConfirmDialog';
import { useShortcuts } from '@/components/useShortcuts';
import {
  QA_BTN_ICON,
  QA_BTN_PRIMARY,
  QA_BTN_SECONDARY,
  QA_BTN_TERTIARY,
  QA_INPUT,
  QA_PANEL,
  QA_TILE,
} from '@/components/qa/styles';
import { api } from '../../../convex/_generated/api';
import { createConvexQaWorkspaceAdapter } from '@/lib/qa-tracker/convexWorkspaceAdapter';
import type { QaImportResult } from '@/lib/qa-tracker/importXlsx';
import { buildQaSummaryText, computeSystemMetrics } from '@/lib/qa-tracker/metrics';
import { qaReportFileName, renderQaSignOffPdfBlob } from '@/lib/qa-tracker/pdf';
import { qaBackupSchema, type SystemPhase, type TestCaseStatus } from '@/lib/qa-tracker/types';
import { computeReleaseGates } from '@/lib/qa-tracker/v2Helpers';
import { loadSignatories } from '@/lib/vpaa-report/signatories';
import { ActivitySection } from './ActivitySection';
import { BugsSection, type BugFilter } from './BugsSection';
import { EditSystemModal } from './EditSystemModal';
import { MeetingsSection } from './MeetingsSection';
import { TestCasesSection } from './TestCasesSection';
import { QaWorkspaceProvider, useQaWorkspace } from './QaWorkspaceProvider';
import { SystemsOverviewSection } from './SystemsOverviewSection';
import { TimelineSection, type TimelineFilter } from './TimelineSection';
import { TrashSection } from './TrashSection';

const SESSION_KEY = 'edtech-qa-passcode';
type Tab = 'timeline' | 'cases' | 'bugs' | 'meetings' | 'activity' | 'trash';
const PRIMARY_TABS: Exclude<Tab, 'activity' | 'trash'>[] = ['timeline', 'cases', 'bugs', 'meetings'];
const TAB_ORDER: Tab[] = ['timeline', 'cases', 'bugs', 'meetings', 'activity', 'trash'];
/** Search field per tab, focused by the "/" shortcut (Minutes has no search). */
const SEARCH_INPUT_ID: Partial<Record<Tab, string>> = {
  timeline: 'qa-timeline-search',
  cases: 'qa-cases-search',
  bugs: 'qa-bugs-search',
  activity: 'qa-activity-search',
  trash: 'qa-trash-search',
};

const PHASE_STEPS: { label: string; phase: SystemPhase }[] = [
  { label: 'Planning', phase: 'Planning' },
  { label: 'Development', phase: 'On Hold' },
  { label: 'In QA', phase: 'In QA' },
  { label: 'UAT', phase: 'UAT' },
  { label: 'Released', phase: 'Signed Off' },
];

function PasscodeGate({ onUnlock }: { onUnlock: (code: string) => void }) {
  const convex = useConvex();
  const [input, setInput] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;
    setChecking(true);
    setError(null);
    try {
      const res = await convex.query(api.qaTracker.verifyAccess, { passcode: input.trim() });
      if (res.ok) {
        try {
          sessionStorage.setItem(SESSION_KEY, input.trim());
        } catch {
          // ignore
        }
        onUnlock(input.trim());
      } else {
        setError(res.reason || 'Invalid passcode.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify passcode.');
    } finally {
      setChecking(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className={`${QA_PANEL} mx-auto max-w-md space-y-5 p-8`}>
      <div className="flex items-center gap-3.5">
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-md bg-qa-s2 text-qa-link">
          <Lock className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h1 className="text-lg font-bold text-qa-ink">QA tracker locked</h1>
          <p className="text-sm text-qa-ink3">Enter your passcode to open your systems.</p>
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="qa-passcode" className="block text-sm font-medium text-qa-ink2">
          Passcode
        </label>
        <input
          id="qa-passcode"
          type="password"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Enter passcode"
          className={QA_INPUT}
          autoFocus
        />
      </div>

      {error && <p className="text-sm text-qa-red-t">{error}</p>}

      <button type="submit" disabled={checking} className={`${QA_BTN_PRIMARY} w-full`}>
        <Unlock className="h-4 w-4" aria-hidden />
        {checking ? 'Verifying...' : 'Unlock workspace'}
      </button>
    </form>
  );
}

export function QaTrackerClient() {
  const [passcode, setPasscode] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_KEY);
      if (saved) setPasscode(saved);
    } catch {
      // ignore
    }
    setHydrated(true);
  }, []);

  if (!hydrated) return null;
  if (!passcode) return <PasscodeGate onUnlock={setPasscode} />;

  return (
    <ConvexQaWorkspace
      passcode={passcode}
      onLock={() => {
        try {
          sessionStorage.removeItem(SESSION_KEY);
        } catch {
          // ignore
        }
        setPasscode(null);
      }}
    />
  );
}

/** The QA Workspace backed by Convex, with the passcode bound once into the adapter. */
function ConvexQaWorkspace({ passcode, onLock }: { passcode: string; onLock: () => void }) {
  const convex = useConvex();
  const adapter = useMemo(() => createConvexQaWorkspaceAdapter(convex, passcode), [convex, passcode]);
  return (
    <QaWorkspaceProvider adapter={adapter}>
      <QaWorkspaceView onLock={onLock} />
    </QaWorkspaceProvider>
  );
}

function QaWorkspaceView({ onLock }: { onLock: () => void }) {
  const {
    ready,
    systems,
    systemSummaries,
    activeSystem,
    selectSystem,
    milestones,
    testCases,
    bugs,
    meetings,
    trash,
    activityLogs,
    actions,
    flash,
    downloadBackup,
  } = useQaWorkspace();
  const confirm = useQaConfirm();

  const [tab, setTab] = useState<Tab>('timeline');
  const [timelineFilter, setTimelineFilter] = useState<TimelineFilter>('All');
  const [casesFilter, setCasesFilter] = useState<'All' | TestCaseStatus>('All');
  const [bugFilter, setBugFilter] = useState<BugFilter>('All');
  const [bugPrefill, setBugPrefill] = useState<{ title: string; testCaseCode: string; expectedResult: string } | null>(
    null,
  );

  const [showNewSystem, setShowNewSystem] = useState(false);
  const [showSystemSettings, setShowSystemSettings] = useState(false);
  const [showOverview, setShowOverview] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [savingName, setSavingName] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const editNameBtnRef = useRef<HTMLButtonElement>(null);
  const tabsSectionRef = useRef<HTMLElement>(null);

  // "/" focuses the active tab's search (useShortcuts already ignores keys typed into fields).
  useShortcuts(
    {
      '/': () => {
        if (document.querySelector('[aria-modal="true"]')) return false;
        const id = SEARCH_INPUT_ID[tab];
        const input = id ? (document.getElementById(id) as HTMLInputElement | null) : null;
        if (!input) return false;
        input.focus();
        input.select();
      },
    },
    true,
  );
  const [caseSearchJump, setCaseSearchJump] = useState<string | undefined>(undefined);
  const [bugSearchJump, setBugSearchJump] = useState<string | undefined>(undefined);

  const importFileRef = useRef<HTMLInputElement>(null);
  const restoreFileRef = useRef<HTMLInputElement>(null);
  const [importPreview, setImportPreview] = useState<{ fileName: string; result: QaImportResult } | null>(null);
  const [importing, setImporting] = useState(false);

  async function handleRestoreBackupFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const raw = JSON.parse(text) as unknown;
      const parsed = qaBackupSchema.safeParse(raw);
      if (!parsed.success) {
        flash('error', 'That file is not a valid QA Tracker JSON backup.');
        return;
      }
      const bundle = parsed.data;
      const totalMs = bundle.systems.reduce((n, s) => n + s.milestones.length, 0);
      const totalTc = bundle.systems.reduce((n, s) => n + s.testCases.length, 0);
      const totalBugs = bundle.systems.reduce((n, s) => n + s.bugs.length, 0);
      const ok = await confirm({
        title: `Restore backup (${bundle.systems.length} ${bundle.systems.length === 1 ? 'system' : 'systems'})?`,
        description: `Merges ${totalMs} milestones, ${totalTc} test cases, and ${totalBugs} defects. Existing records are kept; duplicates are skipped.`,
        confirmLabel: 'Restore backup',
        tone: 'warning',
      });
      if (!ok) return;
      const targetId = await actions.restoreJsonBackup(bundle);
      if (targetId) selectSystem(targetId);
    } catch {
      flash('error', 'Could not read that JSON backup file.');
    }
  }

  const [sysName, setSysName] = useState('');
  const [sysCode, setSysCode] = useState('');
  const [sysUrl, setSysUrl] = useState('');
  const [sysOwner, setSysOwner] = useState('');
  const [sysVersion, setSysVersion] = useState('');

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  // Leave rename mode when switching systems; focus and select the field when it opens.
  const activeId = activeSystem?.id;
  useEffect(() => {
    setEditingName(false);
  }, [activeId]);
  useEffect(() => {
    if (editingName) nameInputRef.current?.select();
  }, [editingName]);

  // Read initial tab & filter from URL query params
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const t = params.get('tab') as Tab | null;
      const f = params.get('filter');
      if (t && TAB_ORDER.includes(t)) setTab(t);
      if (t === 'timeline' && f) setTimelineFilter(f as TimelineFilter);
      if (t === 'cases' && f) setCasesFilter(f as 'All' | TestCaseStatus);
      if (t === 'bugs' && f) {
        setBugFilter(f.toLowerCase() === 'unresolved' ? 'Unresolved' : (f as BugFilter));
      }
    } catch {
      // ignore
    }
  }, []);

  function syncUrl(nextTab: Tab, nextFilter?: string) {
    try {
      const params = new URLSearchParams();
      params.set('tab', nextTab);
      if (nextFilter && nextFilter !== 'All') params.set('filter', nextFilter);
      window.history.replaceState(null, '', `?${params.toString()}`);
    } catch {
      // ignore
    }
  }

  function jumpToTab(nextTab: Tab, nextFilter?: string) {
    setTab(nextTab);
    if (nextTab === 'timeline' && nextFilter) setTimelineFilter(nextFilter as TimelineFilter);
    if (nextTab === 'cases' && nextFilter) setCasesFilter(nextFilter as 'All' | TestCaseStatus);
    if (nextTab === 'bugs' && nextFilter) setBugFilter(nextFilter as BugFilter);
    syncUrl(nextTab, nextFilter);
    requestAnimationFrame(() => {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      tabsSectionRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    });
  }

  const metrics = useMemo(() => computeSystemMetrics(milestones, testCases, bugs), [milestones, testCases, bugs]);
  const release = useMemo(
    () => computeReleaseGates(activeSystem ?? { phase: 'In QA' }, milestones, testCases, bugs, todayIso),
    [activeSystem, milestones, testCases, bugs, todayIso],
  );

  if (!ready) {
    return (
      <div className={`${QA_PANEL} p-10 text-center text-sm text-qa-ink3`}>
        Loading Convex QA workspace...
      </div>
    );
  }

  async function handleAddSystem(e: React.FormEvent) {
    e.preventDefault();
    if (!sysName.trim() || !sysCode.trim()) return;
    const id = await actions.createSystem({
      name: sysName,
      code: sysCode,
      environmentUrl: sysUrl,
      owner: sysOwner,
      version: sysVersion,
    });
    if (!id) return; // the workspace showed the error; keep what was typed
    selectSystem(id);
    setSysName('');
    setSysCode('');
    setSysUrl('');
    setSysOwner('');
    setSysVersion('');
    setShowNewSystem(false);
  }

  function startRename() {
    if (!activeSystem) return;
    setNameDraft(activeSystem.name);
    setEditingName(true);
  }

  function cancelRename() {
    setEditingName(false);
    requestAnimationFrame(() => editNameBtnRef.current?.focus());
  }

  async function handleRename(e: React.FormEvent) {
    e.preventDefault();
    if (!activeSystem || savingName) return;
    setSavingName(true);
    const renamed = await actions.renameSystem(activeSystem.id, nameDraft);
    setSavingName(false);
    if (renamed) cancelRename();
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportPreview(null);
    try {
      const [{ parseQaWorkbook }, { assertWorkbookFileSize }] = await Promise.all([
        import('@/lib/qa-tracker/importXlsx'),
        import('@/lib/xlsx-guard'),
      ]);
      assertWorkbookFileSize(file.size); // before reading, so an oversized file is never loaded
      setImportPreview({ fileName: file.name, result: parseQaWorkbook(await file.arrayBuffer()) });
    } catch (err) {
      flash('error', err instanceof Error ? err.message : 'The file could not be read.');
    }
  }

  async function handleConfirmImport() {
    if (!importPreview) return;
    setImporting(true);
    const targetId = await actions.importWorkbook({ ...importPreview, activeSystem });
    setImporting(false);
    if (!targetId) return;
    selectSystem(targetId);
    setImportPreview(null);
  }

  async function handleCopySummary() {
    if (!activeSystem) return;
    try {
      await navigator.clipboard.writeText(buildQaSummaryText(activeSystem, milestones, testCases, bugs));
      flash('ok', 'Status summary copied to clipboard.');
    } catch {
      flash('error', 'Clipboard access was blocked.');
    }
  }

  async function handleExportMatrix() {
    if (!activeSystem) return;
    const { buildQaMatrixWorkbookBytes, qaMatrixFileName } = await import('@/lib/qa-tracker/exportXlsx');
    const bytes = buildQaMatrixWorkbookBytes(activeSystem, testCases);
    const blob = new Blob([bytes.buffer as ArrayBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = qaMatrixFileName(activeSystem.code);
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function handleExportPdf() {
    if (!activeSystem) return;
    const now = new Date();
    const blob = renderQaSignOffPdfBlob(activeSystem, milestones, testCases, bugs, {
      signatories: loadSignatories(),
      now,
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = qaReportFileName(activeSystem.code, now);
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const currentPhaseIdx = Math.max(
    0,
    PHASE_STEPS.findIndex((p) => p.phase === (activeSystem?.phase ?? 'In QA')),
  );
  const nextPhaseLabel = PHASE_STEPS[currentPhaseIdx + 1]?.label ?? 'Maintenance';

  const sensitiveTabs = importPreview?.result.skippedSheets.filter((t) => t.reason === 'sensitive') ?? [];
  const importTotal = importPreview
    ? importPreview.result.milestones.length + importPreview.result.testCases.length + importPreview.result.bugs.length
    : 0;

  const activeTabIndex = TAB_ORDER.indexOf(tab);
  const bugTotal = Math.max(1, bugs.length);

  return (
    <div className="space-y-10">
      {/* Import preview panel */}
      {importPreview && (
        <div className={`${QA_PANEL} space-y-4 p-6`} role="region" aria-label="Import preview">
          <div className="space-y-1">
            <p className="text-base font-semibold text-qa-ink tabular-nums">
              Found {importPreview.result.milestones.length} milestones, {importPreview.result.testCases.length} test
              cases, {importPreview.result.bugs.length} bugs
              {sensitiveTabs.length > 0
                ? ` — skipped ${sensitiveTabs.length} sensitive tab${sensitiveTabs.length === 1 ? '' : 's'}`
                : ''}
            </p>
            <p className="text-sm text-qa-ink3">
              {activeSystem
                ? `${importPreview.fileName} will be added to ${activeSystem.code}. Existing items are skipped.`
                : `Confirming will register a new system from ${importPreview.fileName} and import these records.`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleConfirmImport}
              disabled={importing || importTotal === 0}
              className={QA_BTN_PRIMARY}
            >
              {importing ? 'Importing...' : 'Confirm import to Convex'}
            </button>
            <button type="button" onClick={() => setImportPreview(null)} disabled={importing} className={QA_BTN_SECONDARY}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* New System form */}
      {showNewSystem && (
        <form onSubmit={handleAddSystem} className={`${QA_PANEL} space-y-4 p-6`}>
          <h2 className="text-lg font-semibold text-qa-ink">Register a system</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <input
              value={sysName}
              onChange={(e) => setSysName(e.target.value)}
              placeholder="Full system name"
              className={`${QA_INPUT} lg:col-span-2`}
              required
            />
            <input
              value={sysCode}
              onChange={(e) => setSysCode(e.target.value)}
              placeholder="Short code (e.g. WFDMS)"
              className={QA_INPUT}
              required
            />
            <input
              value={sysVersion}
              onChange={(e) => setSysVersion(e.target.value)}
              placeholder="Version (optional)"
              className={QA_INPUT}
            />
            <input
              value={sysOwner}
              onChange={(e) => setSysOwner(e.target.value)}
              placeholder="Owner"
              className={QA_INPUT}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <input
              value={sysUrl}
              onChange={(e) => setSysUrl(e.target.value)}
              placeholder="Staging or live URL (optional)"
              className={`${QA_INPUT} flex-1`}
            />
            <button type="submit" className={QA_BTN_PRIMARY}>
              Save system
            </button>
            <button type="button" onClick={() => setShowNewSystem(false)} className={QA_BTN_SECONDARY}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* 1. Title Row */}
      <section className="flex flex-wrap items-end justify-between gap-6">
        <div className={`min-w-0 space-y-2 ${editingName ? 'w-full' : ''}`}>
          <div className="flex items-center gap-1.5 text-sm text-qa-ink3">
            <span>QA tracker</span>
            {activeSystem && (
              <>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden />
                <span className="font-medium text-qa-ink2">{activeSystem.code}</span>
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {editingName && activeSystem ? (
              <form onSubmit={handleRename} className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
                <label htmlFor="qa-system-name" className="sr-only">
                  System name
                </label>
                <input
                  id="qa-system-name"
                  ref={nameInputRef}
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      cancelRename();
                    }
                  }}
                  maxLength={100}
                  disabled={savingName}
                  autoFocus
                  className="min-h-[52px] min-w-0 flex-1 basis-[420px] rounded-lg bg-qa-s3 px-4 font-bold text-qa-ink outline-none ring-2 ring-qa-link/60 transition-shadow focus:ring-qa-link"
                  style={{ fontSize: 'clamp(22px, 2.6vw, 32px)', letterSpacing: '-0.02em' }}
                />
                <button type="submit" disabled={savingName} className={QA_BTN_PRIMARY}>
                  <Check className="h-4 w-4" aria-hidden />
                  {savingName ? 'Saving…' : 'Save'}
                </button>
                <button type="button" onClick={cancelRename} disabled={savingName} className={QA_BTN_SECONDARY}>
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <h1
                  className="font-bold text-qa-ink"
                  style={{
                    fontSize: 'clamp(26px, 3.2vw, 40px)',
                    letterSpacing: '-0.03em',
                    lineHeight: 1.05,
                  }}
                >
                  {showOverview ? 'All QA Systems' : activeSystem ? activeSystem.name : 'QA System Tracker'}
                </h1>
                {!showOverview && activeSystem && (
                  <button
                    ref={editNameBtnRef}
                    type="button"
                    onClick={startRename}
                    aria-label="Edit system name"
                    title="Edit system name"
                    className={QA_BTN_ICON}
                  >
                    <Pencil className="h-4 w-4" aria-hidden />
                  </button>
                )}
              </>
            )}
            {!editingName && (
            <>
            <QaMenu
              align="left"
              widthClass="w-72"
              trigger={({ open, toggle, ref }) => (
                <button
                  ref={ref}
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={open}
                  onClick={toggle}
                  className={QA_BTN_SECONDARY}
                >
                  <span>Switch system</span>
                  <ChevronDown className="h-4 w-4 opacity-70" aria-hidden />
                </button>
              )}
            >
              {(close) => (
                <div className="space-y-1">
                  {systems.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        selectSystem(s.id);
                        setShowOverview(false);
                        close();
                      }}
                      className={`flex min-h-[42px] w-full items-center justify-between rounded-xl px-3 text-left text-sm transition-colors hover-fine:bg-qa-hov ${
                        !showOverview && activeSystem?.id === s.id ? 'bg-qa-s2 font-semibold text-qa-ink' : 'text-qa-ink2'
                      }`}
                    >
                      <span className="truncate">{s.name}</span>
                      <span className="ml-2 shrink-0 text-xs text-qa-ink3">{s.code}</span>
                    </button>
                  ))}
                  {systems.length > 0 && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowOverview(true);
                        close();
                      }}
                      className="flex min-h-[42px] w-full items-center gap-2 rounded-xl px-3 text-left text-sm font-medium text-qa-ink2 hover-fine:bg-qa-hov"
                    >
                      <LayoutGrid className="h-4 w-4 text-qa-ink3" aria-hidden />
                      All systems overview ({systems.length})
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowNewSystem(true);
                      close();
                    }}
                    className="flex min-h-[42px] w-full items-center gap-2 rounded-xl px-3 text-left text-sm font-medium text-qa-link hover-fine:bg-qa-hov"
                  >
                    <Plus className="h-4 w-4" aria-hidden />
                    New system
                  </button>
                </div>
              )}
            </QaMenu>
            {systems.length > 0 && (
              <button
                type="button"
                aria-pressed={showOverview}
                onClick={() => setShowOverview((v) => !v)}
                className={
                  showOverview
                    ? 'inline-flex min-h-[40px] items-center gap-2 rounded-md border border-qa-ink bg-qa-ink px-3.5 text-sm font-medium text-qa-bg transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link'
                    : QA_BTN_SECONDARY
                }
              >
                <LayoutGrid className="h-4 w-4" aria-hidden />
                <span>{showOverview ? 'Back to workspace' : `All systems (${systems.length})`}</span>
              </button>
            )}
            </>
            )}
          </div>
          {showOverview ? (
            <p className="text-sm text-qa-ink3">
              Side-by-side health, pass rates, open blockers, and UAT readiness across every registered system.
            </p>
          ) : activeSystem && (
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-qa-ink3">
              <span>
                Owned by {activeSystem.owner || 'EdTech'}
                {activeSystem.version ? ` · ${activeSystem.version}` : ''}. Currently in{' '}
                {PHASE_STEPS[currentPhaseIdx]?.label ?? activeSystem.phase}, next up is {nextPhaseLabel}.
              </span>
              {activeSystem.environmentUrl && /^https?:\/\//i.test(activeSystem.environmentUrl) && (
                <a
                  href={activeSystem.environmentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-qa-link hover-fine:underline"
                >
                  <span>Open environment</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                </a>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => importFileRef.current?.click()}
            disabled={importing}
            className={QA_BTN_SECONDARY}
          >
            <Upload className="h-4 w-4" aria-hidden />
            Import Excel
          </button>
          <input
            ref={importFileRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            aria-label="Import QA workbook"
            onChange={handleImportFile}
          />

          <QaMenu
            widthClass="w-72"
            trigger={({ open, toggle, ref }) => (
              <button
                ref={ref}
                type="button"
                aria-haspopup="menu"
                aria-expanded={open}
                onClick={toggle}
                className={QA_BTN_SECONDARY}
              >
                <Share2 className="h-4 w-4" aria-hidden />
                <span>Share</span>
                <ChevronDown className="h-4 w-4 opacity-70" aria-hidden />
              </button>
            )}
          >
            {(close) => (
              <div className="space-y-1">
                <button
                  type="button"
                  role="menuitem"
                  disabled={!activeSystem}
                  onClick={() => {
                    void handleCopySummary();
                    close();
                  }}
                  className="block w-full rounded-xl px-3.5 py-2.5 text-left transition-colors hover-fine:bg-qa-hov disabled:opacity-40"
                >
                  <div className="text-sm font-medium text-qa-ink">Copy status summary</div>
                  <div className="text-xs text-qa-ink3">Ready to paste into email or chat</div>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={!activeSystem}
                  onClick={() => {
                    void handleExportMatrix();
                    close();
                  }}
                  className="block w-full rounded-xl px-3.5 py-2.5 text-left transition-colors hover-fine:bg-qa-hov disabled:opacity-40"
                >
                  <div className="text-sm font-medium text-qa-ink">Export test cases</div>
                  <div className="text-xs text-qa-ink3">Excel file for developers and testers</div>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    downloadBackup();
                    close();
                  }}
                  className="block w-full rounded-xl px-3.5 py-2.5 text-left transition-colors hover-fine:bg-qa-hov"
                >
                  <div className="text-sm font-medium text-qa-ink">Download backup</div>
                  <div className="text-xs text-qa-ink3">All data for this system as JSON</div>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    close();
                    restoreFileRef.current?.click();
                  }}
                  className="block w-full rounded-xl px-3.5 py-2.5 text-left transition-colors hover-fine:bg-qa-hov"
                >
                  <div className="text-sm font-medium text-qa-ink">Restore JSON backup</div>
                  <div className="text-xs text-qa-ink3">Merge systems and records from a backup file</div>
                </button>
              </div>
            )}
          </QaMenu>
          <input
            ref={restoreFileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            aria-label="Restore QA Tracker JSON backup"
            onChange={handleRestoreBackupFile}
          />

          {activeSystem && (
            <button type="button" onClick={handleExportPdf} className={QA_BTN_PRIMARY}>
              <FileText className="h-4 w-4" aria-hidden />
              QA sign-off PDF
            </button>
          )}

          <button type="button" onClick={onLock} aria-label="Lock workspace" className={QA_BTN_ICON}>
            <Lock className="h-4 w-4" aria-hidden />
          </button>

          {activeSystem && (
            <QaMenu
              widthClass="w-48"
              trigger={({ open, toggle, ref }) => (
                <button
                  ref={ref}
                  type="button"
                  aria-label="System actions"
                  aria-haspopup="menu"
                  aria-expanded={open}
                  onClick={toggle}
                  className={QA_BTN_ICON}
                >
                  <MoreHorizontal className="h-4 w-4" aria-hidden />
                </button>
              )}
            >
              {(close) => (
                <div className="space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      close();
                      setShowSystemSettings(true);
                    }}
                    className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3 text-left text-sm font-medium text-qa-ink hover-fine:bg-qa-hov"
                  >
                    <Settings className="h-4 w-4 text-qa-ink3" aria-hidden />
                    System settings
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      close();
                      void confirm({
                        title: `Delete "${activeSystem.name}"?`,
                        description: 'This permanently deletes the system and all of its milestones, test cases, defects, and meeting minutes.',
                        confirmLabel: 'Delete system',
                        tone: 'danger',
                      }).then((ok) => {
                        if (ok) void actions.deleteSystem(activeSystem.id);
                      });
                    }}
                    className="flex min-h-[40px] w-full items-center rounded-xl px-3 text-left text-sm font-medium text-qa-red-t hover-fine:bg-qa-red-b"
                  >
                    Delete system
                  </button>
                </div>
              )}
            </QaMenu>
          )}
        </div>
      </section>

      {showOverview ? (
        <SystemsOverviewSection
          summaries={systemSummaries}
          activeSystemId={activeSystem?.id ?? null}
          onOpenSystem={(id) => {
            selectSystem(id);
            setShowOverview(false);
          }}
          onNewSystem={() => setShowNewSystem(true)}
        />
      ) : !activeSystem ? (
        <div className={`${QA_PANEL} p-12 text-center space-y-4`}>
          <h2 className="text-2xl font-bold text-qa-ink">No systems registered yet</h2>
          <p className="mx-auto max-w-md text-sm text-qa-ink3">
            Register your first in-house system or import an existing Excel QA workbook to get started.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => setShowNewSystem(true)} className={QA_BTN_PRIMARY}>
              <Plus className="h-4 w-4" aria-hidden />
              New system
            </button>
            <button type="button" onClick={() => importFileRef.current?.click()} className={QA_BTN_SECONDARY}>
              <Upload className="h-4 w-4" aria-hidden />
              Import Excel
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* 2. Phase Track */}
          <section aria-label="Project phase" className="grid grid-cols-5 gap-3">
            {PHASE_STEPS.map((step, idx) => {
              const isPast = idx < currentPhaseIdx;
              const isCurrent = idx === currentPhaseIdx;
              return (
                <button
                  key={step.label}
                  type="button"
                  onClick={() => {
                    if (idx === currentPhaseIdx) return;
                    if (idx < currentPhaseIdx) {
                      void confirm({
                        title: `Move phase backwards to ${step.label}?`,
                        description: 'You can advance the phase again at any time.',
                        confirmLabel: `Move to ${step.label}`,
                        tone: 'warning',
                      }).then((ok) => {
                        if (ok) void actions.setSystemPhase(activeSystem.id, step.phase);
                      });
                      return;
                    }
                    void actions.setSystemPhase(activeSystem.id, step.phase);
                  }}
                  className="group space-y-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-qa-link"
                >
                  <div
                    className={`h-1.5 w-full rounded-full transition-colors duration-200 ${
                      isPast ? 'bg-qa-accent' : isCurrent ? 'bg-qa-gold' : 'bg-qa-track'
                    }`}
                  />
                  <span
                    className={`block text-xs sm:text-sm ${
                      isCurrent ? 'font-semibold text-qa-ink' : isPast ? 'font-medium text-qa-ink2' : 'text-qa-ink4'
                    }`}
                  >
                    {step.label}
                  </span>
                </button>
              );
            })}
          </section>

          {/* 3. Readiness + Metrics */}
          <section className="flex flex-wrap gap-4">
            {/* Left: Release Readiness */}
            <div className={`${QA_PANEL} space-y-6 p-6 sm:p-8`} style={{ flex: '999 1 600px' }}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <h2 className="text-[28px] font-bold leading-tight tracking-tight text-qa-ink">
                    {release.headline}
                  </h2>
                  <p className="text-sm text-qa-ink3 tabular-nums">
                    {release.subtitle}
                  </p>
                </div>

                {release.nextStage && activeSystem && (
                  <div className="flex flex-wrap items-center gap-2">
                    {activeSystem.phase === 'UAT' && (
                      <button
                        type="button"
                        onClick={handleExportPdf}
                        className={QA_BTN_SECONDARY}
                      >
                        <FileText className="h-4 w-4" aria-hidden />
                        Sign-off PDF
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!release.nextStage.canAdvance}
                      onClick={() => {
                        const stage = release.nextStage!;
                        void confirm({
                          title: stage.confirmTitle,
                          description: stage.confirmDescription,
                          confirmLabel: stage.label,
                          tone: 'warning',
                        }).then((ok) => {
                          if (ok) void actions.setSystemPhase(activeSystem.id, stage.targetPhase);
                        });
                      }}
                      title={
                        release.nextStage.canAdvance
                          ? release.nextStage.confirmDescription
                          : 'Complete all 3 QA gates above first'
                      }
                      className={QA_BTN_PRIMARY}
                    >
                      <span>{release.nextStage.label}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                {release.gates.map((g) => (
                  <div
                    key={g.id}
                    className={`${QA_TILE} flex flex-wrap items-center justify-between gap-4 px-[18px] py-4`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3.5">
                      <span
                        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${
                          g.state === 'met'
                            ? 'bg-qa-green-b text-qa-green-t'
                            : g.state === 'failed'
                              ? 'bg-qa-red-b text-qa-red-t'
                              : 'bg-qa-s3b text-qa-ink3'
                        }`}
                      >
                        {g.state === 'met' ? (
                          <Check className="h-4 w-4" aria-hidden />
                        ) : g.state === 'failed' ? (
                          <AlertCircle className="h-4 w-4" aria-hidden />
                        ) : (
                          <Clock className="h-4 w-4" aria-hidden />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-qa-ink">{g.title}</p>
                        <p className="text-sm text-qa-ink3">{g.reason}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-xl font-bold tabular-nums text-qa-ink">{g.value}</span>
                      {g.actionLabel && g.targetTab && (
                        <button
                          type="button"
                          onClick={() => jumpToTab(g.targetTab!, g.targetFilter)}
                          className={QA_BTN_TERTIARY}
                        >
                          {g.actionLabel}
                        </button>
                      )}
                      {g.id === 'uat-signoff' && release.nextStage?.canAdvance && activeSystem && (
                        <button
                          type="button"
                          onClick={() => {
                            const stage = release.nextStage!;
                            void confirm({
                              title: stage.confirmTitle,
                              description: stage.confirmDescription,
                              confirmLabel: stage.label,
                              tone: 'warning',
                            }).then((ok) => {
                              if (ok) void actions.setSystemPhase(activeSystem.id, stage.targetPhase);
                            });
                          }}
                          className={QA_BTN_TERTIARY}
                        >
                          {release.nextStage.label}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: 3 Metric Cards */}
            <div className="flex flex-col gap-4" style={{ flex: '1 1 340px' }}>
              <div className={`${QA_PANEL} space-y-3 p-6`}>
                <p className="text-sm text-qa-ink3 tabular-nums">
                  Test pass rate · {metrics.testCounts.pass} of {metrics.testCounts.total}
                </p>
                <p className="text-5xl font-bold tabular-nums text-qa-ink" style={{ letterSpacing: '-0.04em' }}>
                  {metrics.passRatePct === null ? '0%' : `${metrics.passRatePct}%`}
                </p>
                <div className="h-2 w-full overflow-hidden rounded-full bg-qa-track">
                  <div
                    className="qa-bar-grow h-full rounded-full bg-[#10b981]"
                    style={{ width: `${metrics.passRatePct ?? 0}%` }}
                  />
                </div>
                <p className="text-xs text-qa-ink3 tabular-nums">
                  {metrics.testCounts.pass} passed · {metrics.testCounts.pending} pending ·{' '}
                  {metrics.testCounts.fail + metrics.testCounts.blocked} failed or blocked
                </p>
              </div>

              <div className={`${QA_PANEL} space-y-3 p-6`}>
                <p className="text-sm text-qa-ink3 tabular-nums">
                  Milestones · {metrics.milestoneCounts.done} of {metrics.milestoneCounts.total}
                </p>
                <p className="text-5xl font-bold tabular-nums text-qa-ink" style={{ letterSpacing: '-0.04em' }}>
                  {metrics.milestoneCounts.pct === null ? '0%' : `${metrics.milestoneCounts.pct}%`}
                </p>
                <div className="h-2 w-full overflow-hidden rounded-full bg-qa-track">
                  <div
                    className="qa-bar-grow h-full rounded-full bg-qa-accent"
                    style={{ width: `${metrics.milestoneCounts.pct ?? 0}%` }}
                  />
                </div>
                <p className="text-xs text-qa-ink3 tabular-nums">
                  {metrics.milestoneCounts.done} done · {release.overdueCount} overdue ·{' '}
                  {metrics.milestoneCounts.inProgress} in progress
                </p>
              </div>

              <div className={`${QA_PANEL} space-y-3 p-6`}>
                <p className="text-sm text-qa-ink3 tabular-nums">
                  Unresolved bugs · {release.unresolvedCount} of {bugs.length}
                </p>
                <p className="text-5xl font-bold tabular-nums text-qa-ink" style={{ letterSpacing: '-0.04em' }}>
                  {release.unresolvedCount}
                </p>
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-qa-track">
                  <div
                    className="qa-bar-grow h-full bg-[#f43f5e]"
                    style={{ width: `${(release.openCount / bugTotal) * 100}%` }}
                  />
                  <div
                    className="qa-bar-grow h-full bg-[#3b82f6]"
                    style={{ width: `${((release.inProgressCount + release.retestCount) / bugTotal) * 100}%` }}
                  />
                  <div
                    className="qa-bar-grow h-full bg-[#10b981]"
                    style={{ width: `${(release.closedCount / bugTotal) * 100}%` }}
                  />
                </div>
                <p className="text-xs text-qa-ink3 tabular-nums">
                  {release.openCount} open · {release.inProgressCount} in progress · {release.closedCount} closed
                </p>
              </div>
            </div>
          </section>

          {/* 4. Sliding Segmented Tabs + Trash */}
          <section ref={tabsSectionRef} className="scroll-mt-16 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="QA workspace sections"
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                    e.preventDefault();
                    const delta = e.key === 'ArrowRight' ? 1 : -1;
                    const next = TAB_ORDER[(activeTabIndex + delta + TAB_ORDER.length) % TAB_ORDER.length];
                    setTab(next);
                    syncUrl(next);
                  }
                }}
                className="relative grid w-full max-w-[680px] grid-cols-4 rounded-md bg-qa-s1 p-1"
              >
                {tab !== 'trash' && tab !== 'activity' && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-8px)/4)] rounded-md bg-qa-ink transition-transform duration-[260ms] ease-[cubic-bezier(.77,0,.175,1)]"
                    style={{ transform: `translateX(${PRIMARY_TABS.indexOf(tab) * 100}%)` }}
                  />
                )}
                {(
                  [
                    ['timeline', 'Timeline', milestones.length],
                    ['cases', 'Test cases', testCases.length],
                    ['bugs', 'Bug log', bugs.length],
                    ['meetings', 'Minutes', meetings.length],
                  ] as const
                ).map(([key, label, count]) => {
                  const active = tab === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setTab(key);
                        syncUrl(key);
                      }}
                      className={`relative z-10 flex min-h-[44px] items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium tabular-nums transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link ${
                        active ? 'text-qa-bg' : 'text-qa-ink3 hover-fine:text-qa-ink'
                      }`}
                    >
                      <span className="truncate">{label}</span>
                      <span className="opacity-75">{count}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'activity'}
                  onClick={() => {
                    setTab('activity');
                    syncUrl('activity');
                  }}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-md border px-3.5 text-sm font-medium tabular-nums transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link ${
                    tab === 'activity'
                      ? 'border-qa-ink bg-qa-ink text-qa-bg'
                      : 'border-hair bg-qa-s1 text-qa-ink3 hover-fine:bg-qa-hov hover-fine:text-qa-ink'
                  }`}
                >
                  <Activity className="h-4 w-4" aria-hidden />
                  <span>Activity</span>
                  {activityLogs.length > 0 && (
                    <span
                      className={`rounded px-1.5 py-0.5 text-xs font-semibold ${
                        tab === 'activity' ? 'bg-qa-bg/20 text-qa-bg' : 'bg-qa-s3b text-qa-ink2'
                      }`}
                    >
                      {activityLogs.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'trash'}
                  onClick={() => {
                    setTab('trash');
                    syncUrl('trash');
                  }}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-md border px-3.5 text-sm font-medium tabular-nums transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link ${
                    tab === 'trash'
                      ? 'border-qa-ink bg-qa-ink text-qa-bg'
                      : 'border-hair bg-qa-s1 text-qa-ink3 hover-fine:bg-qa-hov hover-fine:text-qa-ink'
                  }`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                  <span>Trash</span>
                  {trash.length > 0 && (
                    <span
                      className={`rounded px-1.5 py-0.5 text-xs font-semibold ${
                        tab === 'trash' ? 'bg-qa-bg/20 text-qa-bg' : 'bg-qa-s3b text-qa-ink2'
                      }`}
                    >
                      {trash.length}
                    </span>
                  )}
                </button>
              </div>
            </div>

            <div role="tabpanel" key={tab}>
              {tab === 'timeline' && (
                <TimelineSection
                  todayIso={todayIso}
                  filter={timelineFilter}
                  onFilterChange={(f) => {
                    setTimelineFilter(f);
                    syncUrl('timeline', f);
                  }}
                />
              )}

              {tab === 'cases' && (
                <TestCasesSection
                  filter={casesFilter}
                  onFilterChange={(f) => {
                    setCasesFilter(f);
                    syncUrl('cases', f);
                  }}
                  externalSearch={caseSearchJump}
                  onClearExternalSearch={() => setCaseSearchJump(undefined)}
                  onJumpToBug={(query) => {
                    setBugFilter('All');
                    setBugSearchJump(query);
                    setTab('bugs');
                    syncUrl('bugs', 'All');
                  }}
                  onLogDefectFromCase={(tc) => {
                    setBugPrefill({
                      title: `${tc.module}: ${tc.scenario.slice(0, 100)}`,
                      testCaseCode: tc.bugTicket || tc.code,
                      expectedResult: tc.expectedResult,
                    });
                    setTab('bugs');
                    syncUrl('bugs', 'Unresolved');
                  }}
                  onExportMatrix={handleExportMatrix}
                />
              )}

              {tab === 'bugs' && (
                <BugsSection
                  filter={bugFilter}
                  onFilterChange={(f) => {
                    setBugFilter(f);
                    syncUrl('bugs', f);
                  }}
                  externalSearch={bugSearchJump}
                  onClearExternalSearch={() => setBugSearchJump(undefined)}
                  onJumpToTestCase={(code) => {
                    setCasesFilter('All');
                    setCaseSearchJump(code);
                    setTab('cases');
                    syncUrl('cases', 'All');
                  }}
                  prefill={bugPrefill}
                  onClearPrefill={() => setBugPrefill(null)}
                />
              )}

              {tab === 'meetings' && <MeetingsSection />}

              {tab === 'activity' && <ActivitySection />}

              {tab === 'trash' && <TrashSection />}
            </div>
          </section>
        </>
      )}

      {showSystemSettings && activeSystem && (
        <EditSystemModal
          key={activeSystem.id}
          system={activeSystem}
          onSave={async (patch) => {
            if (!(await actions.updateSystem(activeSystem.id, patch))) throw new Error('Could not save system settings.');
          }}
          onClose={() => setShowSystemSettings(false)}
        />
      )}
    </div>
  );
}
