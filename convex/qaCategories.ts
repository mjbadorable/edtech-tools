/** Pure helpers for user-defined categories (shared by Convex functions and tests). */

export const CATEGORY_SCOPES = ['bugs', 'testCases', 'meetings', 'milestones'] as const;
export type CategoryScope = (typeof CATEGORY_SCOPES)[number];

/** Fixed palette so colors stay readable in both themes and can't carry arbitrary CSS. */
export const CATEGORY_COLORS = [
  '#2563eb', // blue
  '#10b981', // green
  '#f59e0b', // amber
  '#ef4444', // red
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#06b6d4', // cyan
  '#64748b', // slate
] as const;

export const MAX_CATEGORY_NAME = 40;
export const MAX_CATEGORIES_PER_SCOPE = 30;
export const MAX_CATEGORIES_PER_ITEM = 10;

export function cleanCategoryName(raw: string): string {
  const name = raw.replace(/\s+/g, ' ').trim().slice(0, MAX_CATEGORY_NAME).trim();
  if (!name) throw new Error('Category name cannot be empty.');
  return name;
}

export function assertCategoryColor(color: string): string {
  if (!(CATEGORY_COLORS as readonly string[]).includes(color)) {
    throw new Error('Pick a color from the palette.');
  }
  return color;
}

/** Throws if another category in the same scope already uses this name (case-insensitive). */
export function assertUniqueCategoryName(
  name: string,
  existing: { id: string; name: string }[],
  ignoreId?: string,
): void {
  const key = name.toLowerCase();
  if (existing.some((c) => c.id !== ignoreId && c.name.toLowerCase() === key)) {
    throw new Error(`A category named "${name}" already exists.`);
  }
}

/** Dedupe, drop ids that don't belong to the item's system/scope, and cap the count. */
export function sanitizeCategoryIds(requested: string[], allowedIds: Iterable<string>): string[] {
  const allowed = new Set(allowedIds);
  const out: string[] = [];
  for (const id of requested) {
    if (allowed.has(id) && !out.includes(id)) out.push(id);
    if (out.length >= MAX_CATEGORIES_PER_ITEM) break;
  }
  return out;
}
