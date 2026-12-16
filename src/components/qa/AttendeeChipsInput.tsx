'use client';

import { useState } from 'react';
import { Plus, X } from 'lucide-react';

export const MAX_ATTENDEES_CHARS = 240;

/** Split a stored comma/semicolon/newline attendee string into clean, unique names. */
export function parseAttendees(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[,;\r\n]+/)) {
    const clean = part.replace(/\s+/g, ' ').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

export function serializeAttendees(names: string[]): string {
  return names.join(', ').slice(0, MAX_ATTENDEES_CHARS);
}

export interface AttendeeChipsInputProps {
  id?: string;
  value: string;
  onChange: (next: string) => void;
  label?: string;
}

export function AttendeeChipsInput({ id, value, onChange, label = 'Attendees' }: AttendeeChipsInputProps) {
  const [draft, setDraft] = useState('');
  const names = parseAttendees(value);

  function addRaw(raw: string) {
    const incoming = parseAttendees(raw);
    if (incoming.length === 0) return;
    const merged = parseAttendees([...names, ...incoming].join(', '));
    const serialized = serializeAttendees(merged);
    onChange(serialized);
    setDraft('');
  }

  function removeAt(index: number) {
    const next = names.filter((_, i) => i !== index);
    onChange(serializeAttendees(next));
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      if (draft.trim()) {
        e.preventDefault();
        addRaw(draft);
      } else if (e.key === ',') {
        e.preventDefault();
      }
    } else if (e.key === 'Backspace' && !draft && names.length > 0) {
      removeAt(names.length - 1);
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData('text');
    if (/[,;\r\n]/.test(text)) {
      e.preventDefault();
      addRaw(text);
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-xs font-medium text-qa-ink2">
          {label}
          {names.length > 0 && (
            <span className="ml-1.5 font-normal text-qa-ink3 tabular-nums">({names.length})</span>
          )}
        </label>
        <span className="font-mono text-xs text-qa-ink4 tabular-nums">
          {value.length}/{MAX_ATTENDEES_CHARS}
        </span>
      </div>

      <div className="space-y-2.5 rounded-lg border border-hair bg-qa-s2/60 p-3">
        {names.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {names.map((name, idx) => (
              <span
                key={`${name}-${idx}`}
                className="inline-flex max-w-full items-center gap-1 rounded-md border border-hair bg-qa-s1 px-2.5 py-1 text-xs font-medium text-qa-ink"
              >
                <span className="truncate">{name}</span>
                <button
                  type="button"
                  onClick={() => removeAt(idx)}
                  aria-label={`Remove ${name}`}
                  className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded text-qa-ink3 transition-colors hover-fine:bg-qa-red-b hover-fine:text-qa-red-t focus-visible:outline focus-visible:outline-2 focus-visible:outline-qa-link"
                >
                  <X className="h-3 w-3" aria-hidden />
                </button>
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-qa-ink4">No attendees added yet.</p>
        )}

        <div className="flex items-center gap-2">
          <input
            id={id}
            type="text"
            value={draft}
            spellCheck={false}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            onBlur={() => {
              if (draft.trim()) addRaw(draft);
            }}
            placeholder="Add attendee name and press Enter…"
            className="min-h-[38px] min-w-0 flex-1 rounded-md border border-hair bg-qa-s1 px-3 text-sm text-qa-ink placeholder:text-qa-ink4 focus:border-qa-link focus:outline-none"
          />
          <button
            type="button"
            disabled={!draft.trim()}
            onClick={() => addRaw(draft)}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-md border border-hair bg-qa-s1 px-3 text-xs font-semibold text-qa-ink transition-colors hover-fine:bg-qa-hov disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
            Add
          </button>
        </div>
      </div>
    </div>
  );
}
