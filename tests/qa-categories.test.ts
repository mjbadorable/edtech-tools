import { describe, expect, it } from 'vitest';
import {
  MAX_CATEGORIES_PER_ITEM,
  MAX_CATEGORY_NAME,
  assertCategoryColor,
  assertUniqueCategoryName,
  cleanCategoryName,
  sanitizeCategoryIds,
} from '../convex/qaCategories';
import { countByCategory, filterByCategories, UNCATEGORIZED } from '../src/lib/qa-tracker/v2Helpers';

describe('category validation', () => {
  it('cleans names and rejects empty ones', () => {
    expect(cleanCategoryName('  Login   flow ')).toBe('Login flow');
    expect(cleanCategoryName('x'.repeat(80))).toHaveLength(MAX_CATEGORY_NAME);
    expect(() => cleanCategoryName('   ')).toThrow(/empty/);
  });

  it('only accepts palette colors', () => {
    expect(assertCategoryColor('#2563eb')).toBe('#2563eb');
    expect(() => assertCategoryColor('red; background:url(x)')).toThrow(/palette/);
  });

  it('rejects duplicate names in a scope, ignoring case and the category being edited', () => {
    const existing = [{ id: 'a', name: 'UI' }];
    expect(() => assertUniqueCategoryName('ui', existing)).toThrow(/already exists/);
    expect(() => assertUniqueCategoryName('UI', existing, 'a')).not.toThrow();
  });

  it('dedupes, drops foreign ids, and caps assignments', () => {
    expect(sanitizeCategoryIds(['a', 'x', 'a', 'b'], ['a', 'b'])).toEqual(['a', 'b']);
    const many = Array.from({ length: 20 }, (_, i) => `c${i}`);
    expect(sanitizeCategoryIds(many, many)).toHaveLength(MAX_CATEGORIES_PER_ITEM);
  });
});

describe('category filtering', () => {
  const items = [
    { id: '1', categoryIds: ['ui'] },
    { id: '2', categoryIds: ['ui', 'api'] },
    { id: '3', categoryIds: [] },
    { id: '4' },
  ];

  it('returns everything when no category is selected', () => {
    expect(filterByCategories(items, [])).toHaveLength(4);
  });

  it('matches items in any selected category, including uncategorized', () => {
    expect(filterByCategories(items, ['api']).map((i) => i.id)).toEqual(['2']);
    expect(filterByCategories(items, ['api', UNCATEGORIZED]).map((i) => i.id)).toEqual(['2', '3', '4']);
  });

  it('counts items per category and uncategorized', () => {
    expect(countByCategory(items)).toEqual(new Map([['ui', 2], ['api', 1], [UNCATEGORIZED, 2]]));
  });
});
