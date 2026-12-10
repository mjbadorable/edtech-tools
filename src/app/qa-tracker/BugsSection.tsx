'use client';

import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, MoreHorizontal, Plus, Search } from 'lucide-react';
import { QaMenu } from '@/components/qa/QaMenu';
import {
  QA_BTN_ICON,
  QA_BTN_PRIMARY,
  QA_BTN_SECONDARY,
  QA_CHIP,
  QA_INPUT,
  QA_PANEL,
  QA_STATUS_PILL,
  QA_TILE,
} from '@/components/qa/styles';
import {
  BUG_SEVERITIES,
  BUG_STATUSES,
  type BugSeverity,
  type BugStatus,
  type QaBug,
} from '@/lib/qa-tracker/types';
import { parseBugRemarks } from '@/lib/qa-tracker/v2Helpers';

export type BugFilter = 'All' | 'Unresolved' | BugStatus;

interface Props {
  bugs: QaBug[];
  filter: BugFilter;
  onFilterChange: (f: BugFilter) => void;
  prefill?: { title: string; testCaseCode: string; expectedResult: string } | null;
  onClearPrefill?: () => void;
  onAdd: (input: {
    title: string;
    severity: BugSeverity;
    testCaseCode: string;
    actualResult: string;
    expectedResult: string;
  }) => Promise<void>;
  onStatusChange: (bugId: string, status: BugStatus) => Promise<void>;
  onDelete: (bugId: string) => Promise<void>;
}

export function BugsSection({
  bugs,
  filter,
  onFilterChange,
  prefill,
  onClearPrefill,
  onAdd,
  onStatusChange,
  onDelete,
}: Props) {
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const [bugTitle, setBugTitle] = useState('');
  const [bugSeverity, setBugSeverity] = useState<BugSeverity>('Medium');
  const [bugTc, setBugTc] = useState('');
  const [bugActual, setBugActual] = useState('');
  const [bugExpected, setBugExpected] = useState('');

  useEffect(() => {
    if (prefill) {
      setBugTitle(prefill.title);
      setBugTc(prefill.testCaseCode);
      setBugExpected(prefill.expectedResult);
      setShowAdd(true);
    }
  }, [prefill]);

  const counts = useMemo(
    () => ({
      All: bugs.length,
      Unresolved: bugs.filter((b) => b.status !== 'Closed').length,
      Open: bugs.filter((b) => b.status === 'Open').length,
      'In Progress': bugs.filter((b) => b.status === 'In Progress').length,
      Retest: bugs.filter((b) => b.status === 'Retest').length,
      Closed: bugs.filter((b) => b.status === 'Closed').length,
    }),
    [bugs],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bugs.filter((b) => {
      if (filter === 'Unresolved' && b.status === 'Closed') return false;
      if (filter !== 'All' && filter !== 'Unresolved' && b.status !== filter) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.severity.toLowerCase().includes(q) ||
        b.testCaseCode.toLowerCase().includes(q) ||
        b.actualResult.toLowerCase().includes(q) ||
        b.expectedResult.toLowerCase().includes(q)
      );
    });
  }, [bugs, filter, search]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!bugTitle.trim()) return;
    await onAdd({
      title: bugTitle.trim(),
      severity: bugSeverity,
      testCaseCode: bugTc.trim(),
      actualResult: bugActual.trim(),
      expectedResult: bugExpected.trim(),
    });
    setBugTitle('');
    setBugTc('');
    setBugActual('');
    setBugExpected('');
    setShowAdd(false);
    onClearPrefill?.();
  }

  const chipOrder: { key: BugFilter; label: string }[] = [
    { key: 'All', label: 'All' },
    { key: 'Unresolved', label: 'Unresolved' },
    { key: 'Open', label: 'Open' },
    { key: 'In Progress', label: 'In progress' },
    { key: 'Retest', label: 'Retest' },
    { key: 'Closed', label: 'Closed' },
  ];

  return (
    <div className="qa-stagger space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {chipOrder.map(({ key, label }) => (
            <button key={key} type="button" onClick={() => onFilterChange(key)} className={QA_CHIP(filter === key)}>
              <span>{label}</span>
              <span className="opacity-70">{counts[key]}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-52 sm:w-60">
            <label htmlFor="qa-bugs-search" className="sr-only">
              Search defects
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-qa-ink4"
              aria-hidden
            />
            <input
              id="qa-bugs-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search defects"
              className={`${QA_INPUT} pl-10`}
            />
          </div>
          <button type="button" onClick={() => setShowAdd((v) => !v)} className={QA_BTN_PRIMARY}>
            <Plus className="h-4 w-4" aria-hidden />
            Log defect
          </button>
        </div>
      </div>

      {showAdd && (
        <form onSubmit={handleSubmit} className={`${QA_PANEL} space-y-3 p-6`}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <input
              value={bugTitle}
              onChange={(e) => setBugTitle(e.target.value)}
              placeholder="Defect summary"
              className={`${QA_INPUT} sm:col-span-6`}
              required
            />
            <select
              aria-label="Severity"
              value={bugSeverity}
              onChange={(e) => setBugSeverity(e.target.value as BugSeverity)}
              className={`${QA_INPUT} sm:col-span-2`}
            >
              {BUG_SEVERITIES.map((sev) => (
                <option key={sev} value={sev}>
                  {sev}
                </option>
              ))}
            </select>
            <input
              value={bugTc}
              onChange={(e) => setBugTc(e.target.value)}
              placeholder="Ticket / Ref"
              className={`${QA_INPUT} sm:col-span-2`}
            />
            <div className="flex gap-2 sm:col-span-2">
              <button type="submit" className={`${QA_BTN_PRIMARY} flex-1`}>
                Save
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAdd(false);
                  onClearPrefill?.();
                }}
                className={QA_BTN_SECONDARY}
              >
                Cancel
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              value={bugActual}
              onChange={(e) => setBugActual(e.target.value)}
              placeholder="QA note / actual result"
              className={QA_INPUT}
            />
            <input
              value={bugExpected}
              onChange={(e) => setBugExpected(e.target.value)}
              placeholder="Developer note / expected result"
              className={QA_INPUT}
            />
          </div>
        </form>
      )}

      {filtered.length === 0 ? (
        <div className={`${QA_PANEL} p-10 text-center text-sm text-qa-ink3`}>No defects match this filter.</div>
      ) : (
        <div className="space-y-3">
          {filtered.map((b) => {
            const { qaNote, devNote } = parseBugRemarks(b.actualResult, b.expectedResult);
            const tone = QA_STATUS_PILL(b.status);
            return (
              <article
                key={b.id}
                className="flex flex-wrap items-start justify-between gap-4 rounded-[16px] bg-qa-s1 p-5 transition-colors duration-200"
              >
                <div className="min-w-0 flex-1 space-y-2.5" style={{ flexBasis: '480px' }}>
                  <p className="text-sm text-qa-ink3">
                    {b.testCaseCode ? (
                      <>
                        <span className="font-mono text-xs text-qa-ink2">{b.testCaseCode}</span> ·{' '}
                      </>
                    ) : null}
                    <strong className="font-semibold text-qa-amber-t">{b.severity} severity</strong>
                  </p>
                  <h3 className="text-[17px] font-semibold leading-snug text-qa-ink">{b.title}</h3>

                  {qaNote || devNote ? (
                    <div className="space-y-2 pt-1">
                      {qaNote && (
                        <div className={`${QA_TILE} px-4 py-3 text-sm text-qa-ink2`}>
                          <strong className="font-semibold text-qa-blue-t">QA: </strong>
                          {qaNote}
                        </div>
                      )}
                      {devNote && (
                        <div className={`${QA_TILE} px-4 py-3 text-sm text-qa-ink2`}>
                          <strong className="font-semibold text-qa-ink">Developer: </strong>
                          {devNote}
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <QaMenu
                    widthClass="w-44"
                    trigger={({ open, toggle, ref }) => (
                      <button
                        ref={ref}
                        type="button"
                        aria-haspopup="menu"
                        aria-expanded={open}
                        onClick={toggle}
                        className={tone.pill}
                      >
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: tone.dot }} aria-hidden />
                        <span>{b.status}</span>
                        <ChevronDown className="h-3.5 w-3.5 opacity-70" aria-hidden />
                      </button>
                    )}
                  >
                    {(close) => (
                      <div className="space-y-0.5">
                        {BUG_STATUSES.map((st) => {
                          const stTone = QA_STATUS_PILL(st);
                          return (
                            <button
                              key={st}
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                void onStatusChange(b.id, st);
                                close();
                              }}
                              className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-medium text-qa-ink hover-fine:bg-qa-hov"
                            >
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: stTone.dot }}
                                aria-hidden
                              />
                              <span>{st}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </QaMenu>

                  <QaMenu
                    widthClass="w-40"
                    trigger={({ open, toggle, ref }) => (
                      <button
                        ref={ref}
                        type="button"
                        aria-label={`Actions for ${b.title}`}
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
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          close();
                          if (window.confirm(`Delete defect "${b.title}"?`)) {
                            void onDelete(b.id);
                          }
                        }}
                        className="flex min-h-[40px] w-full items-center rounded-xl px-3 text-left text-sm font-medium text-qa-red-t hover-fine:bg-qa-red-b"
                      >
                        Delete defect
                      </button>
                    )}
                  </QaMenu>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
