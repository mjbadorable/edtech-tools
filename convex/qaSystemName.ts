/** Longest system name stored; matches the cap createSystem applies. */
export const MAX_SYSTEM_NAME = 100;

/**
 * Normalise a system name from the rename field: trim it, collapse inner whitespace and
 * newlines to single spaces, and cap the length. Throws when nothing is left.
 */
export function cleanSystemName(raw: string): string {
  const name = raw.replace(/\s+/g, ' ').trim().slice(0, MAX_SYSTEM_NAME).trim();
  if (!name) throw new Error('System name cannot be empty.');
  return name;
}
