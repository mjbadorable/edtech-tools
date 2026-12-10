/**
 * Pure helpers shared by the workbook importer (browser) and the importSystemData mutation (Convex).
 * No imports, so both sides can bundle it. Keys ignore case and repeated spaces so that
 * re-importing the same workbook never creates duplicates.
 */

/** Largest number of milestones, test cases or bugs one import may carry (keeps one mutation small). */
export const MAX_IMPORT_ITEMS = 1500;

const squash = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();

export const milestoneKey = (title: string): string => squash(title);
export const testCaseKey = (code: string): string => squash(code);
export const bugKey = (testCaseCode: string, title: string): string => `${squash(testCaseCode)}|${squash(title)}`;

/** Items whose key is neither in `existing` nor repeated earlier in the same batch, in order. */
export function selectNewItems<T>(items: readonly T[], existing: ReadonlySet<string>, keyOf: (item: T) => string): T[] {
  const seen = new Set(existing);
  const fresh: T[] = [];
  for (const item of items) {
    const key = keyOf(item);
    if (seen.has(key)) continue;
    seen.add(key);
    fresh.push(item);
  }
  return fresh;
}
