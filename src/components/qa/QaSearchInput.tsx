'use client';

import { Search } from 'lucide-react';
import { QA_INPUT_SM } from '@/components/qa/styles';

interface QaSearchInputProps {
  id: string;
  /** Accessible label, e.g. "Search milestones". */
  label: string;
  value: string;
  onChange: (value: string) => void;
}

/**
 * Toolbar search field for a QA tracker tab. Press "/" anywhere on the page to focus it
 * (wired in QaTrackerClient); Escape clears the query and leaves the field.
 */
export function QaSearchInput({ id, label, value, onChange }: QaSearchInputProps) {
  return (
    <div className="relative w-44 sm:w-52">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Search
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-qa-ink4"
        aria-hidden
      />
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            onChange('');
            e.currentTarget.blur();
          }
        }}
        placeholder="Search"
        aria-keyshortcuts="/"
        className={`${QA_INPUT_SM} pl-10 pr-9`}
      />
      {!value && (
        <kbd
          aria-hidden
          className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md bg-qa-s1 px-1.5 font-sans text-xs font-semibold leading-5 text-qa-ink3"
        >
          /
        </kbd>
      )}
    </div>
  );
}
