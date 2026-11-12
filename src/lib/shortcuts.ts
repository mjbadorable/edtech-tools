/** Minimal shape so the helpers can be unit tested without a DOM. */
type TargetLike = { tagName?: string; isContentEditable?: boolean; getAttribute?: (name: string) => string | null };

const NON_TEXT_INPUTS = new Set(['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file', 'image']);

/** True when a key press is going into a field where the user is typing or choosing a value. */
export function isTypingTarget(el: TargetLike | null | undefined): boolean {
  if (!el) return false;
  const tag = (el.tagName ?? '').toUpperCase();
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') return !NON_TEXT_INPUTS.has((el.getAttribute?.('type') ?? 'text').toLowerCase());
  if (el.isContentEditable) return true;
  return el.getAttribute?.('role') === 'textbox';
}

/** An unmodified, non-repeating key press (so Ctrl+P, Cmd+/ and held keys are left alone). */
export function isPlainKey(e: { ctrlKey: boolean; metaKey: boolean; altKey: boolean; repeat: boolean }): boolean {
  return !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat;
}
