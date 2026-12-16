'use client';

import { useMemo, useRef, useState } from 'react';
import { Calendar, ExternalLink, FileText, MapPin, MoreHorizontal, Paperclip, Pencil, Plus, Upload, Users } from 'lucide-react';
import { AttendeeChipsInput, parseAttendees } from '@/components/qa/AttendeeChipsInput';
import { MeetingSummaryEditor } from '@/components/qa/MeetingSummaryEditor';
import { QaMenu } from '@/components/qa/QaMenu';
import { useQaConfirm } from '@/components/qa/QaConfirmDialog';
import { QaCategoryBar, QaCategoryPicker, useCategoryFilter } from '@/components/qa/QaCategories';
import { QaFilteredEmpty } from '@/components/qa/QaFilteredEmpty';
import { QaScrollBox } from '@/components/qa/QaScrollBox';
import {
  QA_BTN_ICON,
  QA_BTN_PRIMARY,
  QA_BTN_PRIMARY_SM,
  QA_BTN_SECONDARY,
  QA_INPUT,
  QA_PANEL,
  QA_TILE,
} from '@/components/qa/styles';
import { formatDisplayDate, formatFileSize } from '@/lib/qa-tracker/calendar';
import type { QaMeeting, QaMilestone } from '@/lib/qa-tracker/types';
import { completedMeetingsWithoutMinutes, filterByCategories } from '@/lib/qa-tracker/v2Helpers';
import { EditMeetingModal } from './EditMeetingModal';
import { useQaWorkspace } from './QaWorkspaceProvider';

const MAX_BYTES = 15 * 1024 * 1024;

interface ParsedSummary {
  venue: string | null;
  bullets: Array<{ label: string | null; text: string }>;
}

function parseMeetingSummary(summary: string): ParsedSummary {
  const lines = summary
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  let venue: string | null = null;
  const bullets: Array<{ label: string | null; text: string }> = [];

  for (const raw of lines) {
    if (!venue && /^venue\s*:/i.test(raw)) {
      venue = raw.replace(/^venue\s*:/i, '').replace(/\.$/, '').trim();
      continue;
    }
    const cleaned = raw.replace(/^[-•*–—]\s+/, '').trim();
    if (!cleaned) continue;
    const colonIdx = cleaned.indexOf(':');
    if (colonIdx > 0 && colonIdx <= 42 && !cleaned.slice(0, colonIdx).includes('http')) {
      bullets.push({
        label: cleaned.slice(0, colonIdx).trim(),
        text: cleaned.slice(colonIdx + 1).trim(),
      });
    } else {
      bullets.push({ label: null, text: cleaned });
    }
  }

  return { venue, bullets };
}

export function MeetingsSection() {
  const ws = useQaWorkspace();
  const confirm = useQaConfirm();
  const { meetings, milestones } = ws;
  const categoryApi = ws.categoryApi('meetings');
  const onDelete = ws.actions.deleteMeeting;
  const cat = useCategoryFilter(categoryApi);
  const shown = useMemo(() => filterByCategories(meetings, cat.selected), [meetings, cat.selected]);
  const [showAdd, setShowAdd] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState<QaMeeting | null>(null);
  const [title, setTitle] = useState('');
  const [meetingDate, setMeetingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [attendees, setAttendees] = useState('');
  const [summary, setSummary] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const missingMinutes = useMemo(
    () => completedMeetingsWithoutMinutes(milestones, meetings),
    [milestones, meetings],
  );

  function openPrefilled(ms: QaMilestone) {
    setTitle(ms.title);
    setMeetingDate(ms.targetDate || new Date().toISOString().slice(0, 10));
    setAttendees(ms.owner || '');
    setShowAdd(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !meetingDate.trim()) return;
    if (file && file.size > MAX_BYTES) {
      setError('Document must be 15 MB or smaller.');
      return;
    }
    setSaving(true);
    setError(null);
    const saved = await ws.addMeeting({
      title: title.trim(),
      meetingDate: meetingDate.trim(),
      attendees: attendees.trim(),
      summary: summary.trim(),
      file,
    });
    setSaving(false);
    if (!saved) return; // the workspace showed the error; keep what was typed
    setTitle('');
    setAttendees('');
    setSummary('');
    setFile(null);
    if (fileRef.current) fileRef.current.value = '';
    setShowAdd(false);
  }

  return (
    <div className="qa-stagger space-y-6">
      {meetings.length > 0 && (
        <QaCategoryBar
          api={categoryApi}
          items={meetings}
          selected={cat.selected}
          onSelectedChange={cat.setSelected}
          filters={<p className="text-sm text-qa-ink3">Date-stamped meeting minutes and uploaded documents.</p>}
          actions={
            <button type="button" onClick={() => setShowAdd((v) => !v)} className={QA_BTN_PRIMARY_SM}>
              <Plus className="h-4 w-4" aria-hidden />
              Add meeting minutes
            </button>
          }
        />
      )}

      {showAdd && (
        <form onSubmit={handleSubmit} className={`${QA_PANEL} space-y-4 p-6`}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Meeting title"
              className={`${QA_INPUT} sm:col-span-8`}
              required
            />
            <input
              type="date"
              value={meetingDate}
              onChange={(e) => setMeetingDate(e.target.value)}
              className={`${QA_INPUT} sm:col-span-4`}
              required
            />
          </div>
          <AttendeeChipsInput
            id="add-meeting-attendees"
            value={attendees}
            onChange={setAttendees}
          />
          <MeetingSummaryEditor value={summary} onChange={setSummary} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => fileRef.current?.click()} className={QA_BTN_SECONDARY}>
                <Upload className="h-4 w-4" aria-hidden />
                {file ? 'Change document' : 'Upload a document'}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.doc,.docx,.txt,.md,.png,.jpg,.jpeg"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
              {file && (
                <span className="inline-flex items-center gap-1.5 rounded-md bg-qa-s2 px-3 py-1.5 text-xs text-qa-ink2">
                  <Paperclip className="h-3.5 w-3.5" aria-hidden />
                  {file.name} ({formatFileSize(file.size)})
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <button type="submit" disabled={saving} className={QA_BTN_PRIMARY}>
                {saving ? 'Saving...' : 'Save minutes'}
              </button>
              <button type="button" onClick={() => setShowAdd(false)} disabled={saving} className={QA_BTN_SECONDARY}>
                Cancel
              </button>
            </div>
          </div>
          {error && <p className="text-sm text-qa-red-t">{error}</p>}
        </form>
      )}

      {meetings.length === 0 ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className={`${QA_PANEL} flex flex-col justify-between space-y-6 p-8`}>
            <div className="space-y-2">
              <h2 className="text-2xl font-bold tracking-tight text-qa-ink">No meeting minutes yet</h2>
              <p className="text-sm leading-relaxed text-qa-ink3">
                Keep date-stamped decisions, pilot walkthrough notes, and uploaded minutes documents alongside your QA
                timeline.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => setShowAdd(true)} className={QA_BTN_PRIMARY}>
                <Plus className="h-4 w-4" aria-hidden />
                Add meeting minutes
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAdd(true);
                  setTimeout(() => fileRef.current?.click(), 50);
                }}
                className={QA_BTN_SECONDARY}
              >
                <Upload className="h-4 w-4" aria-hidden />
                Upload a document
              </button>
            </div>
          </div>

          <div className={`${QA_PANEL} space-y-4 p-8`}>
            <h3 className="text-lg font-semibold text-qa-ink">Completed meetings without minutes</h3>
            {missingMinutes.length === 0 ? (
              <p className="text-sm text-qa-ink3">All completed meeting milestones have minutes recorded.</p>
            ) : (
              <div className="space-y-2.5">
                {missingMinutes.map((ms) => (
                  <div
                    key={ms.id}
                    className={`${QA_TILE} flex flex-wrap items-center justify-between gap-3 px-4 py-3.5`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-qa-ink">{ms.title}</p>
                      <p className="text-xs text-qa-ink3 tabular-nums">{formatDisplayDate(ms.targetDate)}</p>
                    </div>
                    <button type="button" onClick={() => openPrefilled(ms)} className={QA_BTN_SECONDARY}>
                      Add minutes
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : shown.length === 0 ? (
        <div className={QA_PANEL}>
          <QaFilteredEmpty message="No minutes match this category." onClear={() => cat.setSelected([])} />
        </div>
      ) : (
        <QaScrollBox count={shown.length} noun={['meeting', 'meetings']} label="Meeting minutes list">
          {shown.map((m) => {
            const parsed = m.summary ? parseMeetingSummary(m.summary) : null;
            return (
            <article key={m.id} className={`${QA_PANEL} flex flex-wrap items-start justify-between gap-4 p-6`}>
              <div className="min-w-0 flex-1 space-y-3" style={{ flexBasis: '480px' }}>
                <div className="flex flex-wrap items-center gap-2 text-sm text-qa-ink3 tabular-nums">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-qa-s2 px-3 py-1 font-medium text-qa-ink2">
                    <Calendar className="h-3.5 w-3.5" aria-hidden />
                    {formatDisplayDate(m.meetingDate)}
                  </span>
                  {parsed?.venue && (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-qa-s2 px-3 py-1 text-qa-ink2">
                      <MapPin className="h-3.5 w-3.5 text-qa-ink3" aria-hidden />
                      {parsed.venue}
                    </span>
                  )}
                </div>

                <h3 className="text-lg font-semibold tracking-tight text-qa-ink">{m.title}</h3>
                <QaCategoryPicker api={categoryApi} itemId={m.id} itemLabel={m.title} value={m.categoryIds} />

                {m.attendees && (() => {
                  const list = parseAttendees(m.attendees);
                  return list.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-qa-ink3">
                        <Users className="h-3.5 w-3.5 text-qa-ink4" aria-hidden />
                        Attendees ({list.length}):
                      </span>
                      {list.map((person, idx) => (
                        <span
                          key={`${person}-${idx}`}
                          className="inline-flex items-center rounded-md border border-hair bg-qa-s2 px-2 py-0.5 text-xs font-medium text-qa-ink2"
                        >
                          {person}
                        </span>
                      ))}
                    </div>
                  ) : null;
                })()}

                {parsed && parsed.bullets.length > 0 && (
                  <div className={`${QA_TILE} px-5 py-4`}>
                    <ul className="space-y-2.5 text-sm leading-relaxed text-qa-ink2">
                      {parsed.bullets.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-3">
                          <span
                            className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-qa-link"
                            aria-hidden
                          />
                          <span>
                            {item.label && (
                              <strong className="font-semibold text-qa-ink">{item.label}: </strong>
                            )}
                            {item.text}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {m.fileUrl && m.fileName && (
                  <a
                    href={m.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={QA_BTN_SECONDARY}
                  >
                    <FileText className="h-4 w-4 text-qa-link" aria-hidden />
                    <span className="max-w-[180px] truncate">{m.fileName}</span>
                    <ExternalLink className="h-3.5 w-3.5 opacity-70" aria-hidden />
                  </a>
                )}
                <QaMenu
                  widthClass="w-40"
                  trigger={({ open, toggle, ref }) => (
                    <button
                      ref={ref}
                      type="button"
                      aria-label={`Actions for ${m.title}`}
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
                          setEditingMeeting(m);
                        }}
                        className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3 text-left text-sm font-medium text-qa-ink hover-fine:bg-qa-hov"
                      >
                        <Pencil className="h-3.5 w-3.5 text-qa-ink3" aria-hidden />
                        Edit minutes
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          close();
                          void confirm({
                            title: `Move minutes "${m.title}" to Trash?`,
                            description: 'You can restore the minutes and attachment anytime from the Trash tab.',
                            confirmLabel: 'Move to Trash',
                            tone: 'danger',
                          }).then((ok) => {
                            if (ok) void onDelete(m.id);
                          });
                        }}
                        className="flex min-h-[40px] w-full items-center rounded-xl px-3 text-left text-sm font-medium text-qa-red-t hover-fine:bg-qa-red-b"
                      >
                        Delete minutes
                      </button>
                    </div>
                  )}
                </QaMenu>
              </div>
            </article>
            );
          })}
        </QaScrollBox>
      )}

      {editingMeeting && (
        <EditMeetingModal
          key={editingMeeting.id}
          meeting={editingMeeting}
          onSave={async (patch) => {
            if (!(await ws.actions.updateMeeting(editingMeeting.id, patch))) {
              throw new Error('Could not save meeting minutes.');
            }
          }}
          onClose={() => setEditingMeeting(null)}
        />
      )}
    </div>
  );
}
