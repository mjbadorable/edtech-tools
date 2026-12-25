'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Plus } from 'lucide-react';
import { QA_INPUT } from './styles';

interface Props {
  id?: string;
  label?: string;
  ariaLabel?: string;
  value: string;
  suggestions: readonly string[];
  placeholder?: string;
  maxLength?: number;
  className?: string;
  onChange: (next: string) => void;
}

/**
 * Editable combobox input with themed custom suggestions (replaces native <select>).
 * Users can pick any suggestion or type a new custom value directly.
 */
export function QaComboboxField({
  id,
  label,
  ariaLabel,
  value,
  suggestions,
  placeholder = 'Type or select...',
  maxLength = 40,
  className = '',
  onChange,
}: Props) {
  const autoId = useId();
  const inputId = id ?? `qa-combo-${autoId}`;
  const listboxId = `${inputId}-listbox`;
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const uniqueSuggestions = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const s of suggestions) {
      const trimmed = s.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(trimmed);
      }
    }
    return out;
  }, [suggestions]);

  const trimmedValue = value.trim();

  const filtered = useMemo(() => {
    const q = trimmedValue.toLowerCase();
    // When the input exactly matches an existing suggestion, show all suggestions so switching is effortless.
    if (!q || uniqueSuggestions.some((s) => s.toLowerCase() === q)) {
      return uniqueSuggestions;
    }
    return uniqueSuggestions.filter((s) => s.toLowerCase().includes(q));
  }, [trimmedValue, uniqueSuggestions]);

  const exactMatch =
    trimmedValue.length > 0 &&
    uniqueSuggestions.some((s) => s.toLowerCase() === trimmedValue.toLowerCase());
  const showCustomCreate = trimmedValue.length > 0 && !exactMatch;

  const totalOptions = filtered.length + (showCustomCreate ? 1 : 0);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    }
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  function selectValue(next: string) {
    onChange(next);
    setOpen(false);
    setActiveIndex(-1);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        setActiveIndex(-1);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(0);
      } else if (totalOptions > 0) {
        setActiveIndex((i) => (i + 1) % totalOptions);
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(Math.max(0, totalOptions - 1));
      } else if (totalOptions > 0) {
        setActiveIndex((i) => (i <= 0 ? totalOptions - 1 : i - 1));
      }
      return;
    }
    if (e.key === 'Enter' && open && activeIndex >= 0 && activeIndex < totalOptions) {
      e.preventDefault();
      if (activeIndex < filtered.length) {
        selectValue(filtered[activeIndex]);
      } else if (showCustomCreate) {
        selectValue(trimmedValue);
      }
    }
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {label && (
        <label htmlFor={inputId} className="mb-1.5 block text-xs font-medium text-qa-ink2">
          {label}
        </label>
      )}
      <div className="relative">
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          aria-label={label ? undefined : ariaLabel}
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={open && activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined}
          maxLength={maxLength}
          value={value}
          placeholder={placeholder}
          onFocus={() => {
            setOpen(true);
            setActiveIndex(-1);
          }}
          onChange={(e) => {
            onChange(e.target.value);
            if (!open) setOpen(true);
            setActiveIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          className={`${QA_INPUT} pr-9`}
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label={open ? 'Close suggestions' : 'Show suggestions'}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setOpen((v) => !v);
            inputRef.current?.focus();
          }}
          className="absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-qa-ink3 transition-colors hover-fine:bg-qa-s2 hover-fine:text-qa-ink"
        >
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
            aria-hidden
          />
        </button>
      </div>

      {open && totalOptions > 0 && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={label || ariaLabel || 'Suggestions'}
          className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-60 overflow-y-auto rounded-lg border border-hair-strong bg-qa-s1 p-1 shadow-2xl"
        >
          {filtered.map((option, idx) => {
            const selected = option.toLowerCase() === trimmedValue.toLowerCase();
            const highlighted = idx === activeIndex;
            return (
              <button
                key={option}
                id={`${listboxId}-opt-${idx}`}
                type="button"
                role="option"
                aria-selected={selected}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => selectValue(option)}
                className={`flex min-h-[36px] w-full items-center justify-between gap-2 rounded-md px-3 text-left text-sm transition-colors ${
                  highlighted || selected
                    ? 'bg-qa-s3 font-medium text-qa-ink'
                    : 'text-qa-ink2 hover-fine:bg-qa-hov hover-fine:text-qa-ink'
                }`}
              >
                <span className="truncate">{option}</span>
                {selected && <Check className="h-3.5 w-3.5 shrink-0 text-qa-ink" aria-hidden />}
              </button>
            );
          })}

          {showCustomCreate && (
            <button
              id={`${listboxId}-opt-${filtered.length}`}
              type="button"
              role="option"
              aria-selected={false}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActiveIndex(filtered.length)}
              onClick={() => selectValue(trimmedValue)}
              className={`mt-0.5 flex min-h-[36px] w-full items-center gap-2 rounded-md border-t border-hair px-3 text-left text-sm transition-colors ${
                activeIndex === filtered.length
                  ? 'bg-qa-s3 font-medium text-qa-ink'
                  : 'text-qa-link hover-fine:bg-qa-hov'
              }`}
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="truncate">Use &ldquo;{trimmedValue}&rdquo;</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
