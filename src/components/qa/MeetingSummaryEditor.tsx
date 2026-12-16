'use client';

import { useState } from 'react';
import { MapPin, Plus, Trash2 } from 'lucide-react';
import { QA_INPUT } from './styles';

export const MAX_SUMMARY_CHARS = 1500;

export interface SummaryBullet {
  label: string;
  text: string;
}

export interface StructuredSummary {
  venue: string;
  bullets: SummaryBullet[];
}

/** Parse stored `summary` text into structured Venue + bullet items. */
export function parseStructuredSummary(summary: string): StructuredSummary {
  const lines = summary
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  let venue = '';
  const bullets: SummaryBullet[] = [];

  for (const raw of lines) {
    if (!venue && /^venue\s*:/i.test(raw)) {
      venue = raw.replace(/^venue\s*:/i, '').replace(/\.$/, '').trim();
      continue;
    }
    const cleaned = raw.replace(/^[-•*–—]\s+/, '').trim();
    if (!cleaned) continue;
    const colon = cleaned.indexOf(':');
    if (colon > 0 && colon <= 44 && !/https?:/.test(cleaned.slice(0, colon + 2))) {
      bullets.push({
        label: cleaned.slice(0, colon).trim(),
        text: cleaned.slice(colon + 1).trim(),
      });
    } else {
      bullets.push({ label: '', text: cleaned });
    }
  }

  return { venue, bullets };
}

/** Serialize structured Venue + bullets back into the stored `summary` string. */
export function serializeStructuredSummary(data: StructuredSummary): string {
  const lines: string[] = [];
  const venue = data.venue.trim();
  if (venue) lines.push(`Venue: ${venue}`);
  for (const b of data.bullets) {
    const label = b.label.trim();
    const text = b.text.trim();
    if (!label && !text) continue;
    if (label && text) lines.push(`- ${label}: ${text}`);
    else if (text) lines.push(`- ${text}`);
    else lines.push(`- ${label}`);
  }
  return lines.join('\n').slice(0, MAX_SUMMARY_CHARS);
}

export interface MeetingSummaryEditorProps {
  value: string;
  onChange: (next: string) => void;
}

export function MeetingSummaryEditor({ value, onChange }: MeetingSummaryEditorProps) {
  const [venue, setVenue] = useState(() => parseStructuredSummary(value).venue);
  const [bullets, setBullets] = useState<SummaryBullet[]>(() => {
    const initial = parseStructuredSummary(value).bullets;
    return initial.length > 0 ? initial : [{ label: '', text: '' }];
  });

  function emit(nextVenue: string, nextBullets: SummaryBullet[]) {
    setVenue(nextVenue);
    setBullets(nextBullets);
    onChange(serializeStructuredSummary({ venue: nextVenue, bullets: nextBullets }));
  }

  function updateBullet(index: number, patch: Partial<SummaryBullet>) {
    const next = bullets.map((b, i) => (i === index ? { ...b, ...patch } : b));
    emit(venue, next);
  }

  function addBullet() {
    emit(venue, [...bullets, { label: '', text: '' }]);
  }

  function removeBullet(index: number) {
    const next = bullets.filter((_, i) => i !== index);
    emit(venue, next.length > 0 ? next : [{ label: '', text: '' }]);
  }

  return (
    <div className="space-y-4">
      {/* Venue / Platform */}
      <div className="space-y-1.5">
        <label className="flex items-center gap-1.5 text-xs font-medium text-qa-ink2">
          <MapPin className="h-3.5 w-3.5 text-qa-ink3" aria-hidden />
          Venue / Platform
        </label>
        <input
          type="text"
          value={venue}
          onChange={(e) => emit(e.target.value, bullets)}
          placeholder="e.g. Google Meet (4:00 – 4:45 PM) or EdTech Office"
          maxLength={140}
          className={`${QA_INPUT} w-full`}
        />
      </div>

      {/* Key points & action items */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-qa-ink2">
            Key points &amp; action items
            <span className="ml-1.5 font-normal text-qa-ink3 tabular-nums">
              ({bullets.filter((b) => b.label.trim() || b.text.trim()).length})
            </span>
          </span>
          <span className="font-mono text-xs text-qa-ink4 tabular-nums">
            {value.length}/{MAX_SUMMARY_CHARS}
          </span>
        </div>

        <div className="space-y-2.5">
          {bullets.map((item, idx) => (
            <div
              key={idx}
              className="rounded-lg border border-hair bg-qa-s2/60 p-3 space-y-2"
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={item.label}
                  onChange={(e) => updateBullet(idx, { label: e.target.value })}
                  placeholder="Topic (optional, e.g. Database decision)"
                  maxLength={44}
                  aria-label={`Point ${idx + 1} topic`}
                  className="min-h-[36px] min-w-0 flex-1 rounded-md border border-hair bg-qa-s1 px-3 text-xs font-semibold text-qa-ink placeholder:font-normal placeholder:text-qa-ink4 focus:border-qa-link focus:outline-none"
                />
                {bullets.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeBullet(idx)}
                    aria-label={`Remove point ${idx + 1}`}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-hair bg-qa-s1 text-qa-ink3 transition-colors hover-fine:bg-qa-red-b hover-fine:text-qa-red-t focus-visible:outline focus-visible:outline-2 focus-visible:outline-qa-link"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  </button>
                )}
              </div>
              <textarea
                value={item.text}
                onChange={(e) => updateBullet(idx, { text: e.target.value })}
                placeholder="Decision, update, or action item…"
                rows={2}
                aria-label={`Point ${idx + 1} details`}
                className="w-full rounded-md border border-hair bg-qa-s1 px-3 py-2 text-sm leading-relaxed text-qa-ink placeholder:text-qa-ink4 focus:border-qa-link focus:outline-none"
              />
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={addBullet}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-hair bg-qa-s1 px-3 text-xs font-semibold text-qa-ink transition-colors hover-fine:bg-qa-hov focus-visible:outline focus-visible:outline-2 focus-visible:outline-qa-link"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Add key point
        </button>
      </div>
    </div>
  );
}
