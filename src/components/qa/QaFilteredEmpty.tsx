import { X } from 'lucide-react';
import { QA_BTN_SECONDARY_SM } from '@/components/qa/styles';

interface QaFilteredEmptyProps {
  /** e.g. "No milestones match these filters." */
  message: string;
  /** Present only while a search, status or category filter is on. */
  onClear?: () => void;
}

/** Empty state for a filtered list, with a one-click way back to everything. */
export function QaFilteredEmpty({ message, onClear }: QaFilteredEmptyProps) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
      <p className="text-sm text-qa-ink3">{message}</p>
      {onClear && (
        <button type="button" onClick={onClear} className={QA_BTN_SECONDARY_SM}>
          <X className="h-4 w-4" aria-hidden />
          Clear filters
        </button>
      )}
    </div>
  );
}
