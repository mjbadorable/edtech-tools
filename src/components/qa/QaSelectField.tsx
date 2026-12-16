'use client';

import { Check, ChevronDown } from 'lucide-react';
import { QaMenu } from '@/components/qa/QaMenu';
import { QA_INPUT } from '@/components/qa/styles';

interface QaSelectFieldProps<T extends string> {
  /** Unique id prefix; the label gets `${id}-label` and the shown value `${id}-value`. */
  id: string;
  label: string;
  value: T;
  options: readonly T[];
  onChange: (next: T) => void;
  /** Optional leading mark for an option (e.g. a status dot), shown in the trigger and in the list. */
  renderMark?: (option: T) => React.ReactNode;
  /** Optional display text formatter for each option. */
  renderLabel?: (option: T) => string;
}

/**
 * Full-width form dropdown built on QaMenu: a labelled trigger styled like QA_INPUT and a list of
 * 40px menuitemradio options with a checkmark on the selected one. Escape closes only the list.
 */
export function QaSelectField<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  renderMark,
  renderLabel,
}: QaSelectFieldProps<T>) {
  const labelId = `${id}-label`;
  const valueId = `${id}-value`;
  return (
    <div className="space-y-1.5">
      <span id={labelId} className="block text-xs font-medium text-qa-ink2">
        {label}
      </span>
      <QaMenu
        align="left"
        widthClass="w-full min-w-[200px]"
        wrapClass="relative block w-full"
        trigger={({ open, toggle, ref }) => (
          <button
            ref={ref}
            type="button"
            aria-haspopup="menu"
            aria-expanded={open}
            aria-labelledby={`${labelId} ${valueId}`}
            onClick={toggle}
            className={`${QA_INPUT} flex items-center justify-between gap-2 text-left`}
          >
            <span className="inline-flex min-w-0 items-center gap-2">
              {renderMark?.(value)}
              <span id={valueId} className="truncate">
                {renderLabel ? renderLabel(value) : value}
              </span>
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-qa-ink3 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
              aria-hidden
            />
          </button>
        )}
      >
        {(close) => (
          <div className="space-y-0.5">
            {options.map((option) => {
              const selected = option === value;
              return (
                <button
                  key={option}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  onClick={() => {
                    onChange(option);
                    close();
                  }}
                  className={`flex min-h-[40px] w-full items-center justify-between gap-2 rounded-md px-3 text-left text-sm transition-colors ${
                    selected ? 'bg-qa-s3 font-medium text-qa-ink' : 'text-qa-ink2 hover-fine:bg-qa-hov hover-fine:text-qa-ink'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    {renderMark?.(option)}
                    <span>{renderLabel ? renderLabel(option) : option}</span>
                  </span>
                  {selected && <Check className="h-3.5 w-3.5 text-qa-ink" aria-hidden />}
                </button>
              );
            })}
          </div>
        )}
      </QaMenu>
    </div>
  );
}
