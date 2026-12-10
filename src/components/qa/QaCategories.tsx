'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { Check, ChevronDown, Pencil, Plus, Settings2, Sparkles, Tag, Trash2, X } from 'lucide-react';
import { QaMenu } from '@/components/qa/QaMenu';
import { QA_PANEL } from '@/components/qa/styles';
import { CATEGORY_COLORS, MAX_CATEGORY_NAME, type QaCategory } from '@/lib/qa-tracker/types';
import type { CategoryProposal } from '@/lib/qa-tracker/autoCategorize';
import { UNCATEGORIZED, countByCategory, filterByCategories } from '@/lib/qa-tracker/v2Helpers';

/** Everything a tab needs to read and change its own categories. */
export interface CategoryApi {
  categories: QaCategory[];
  create: (name: string, color: string) => Promise<void>;
  update: (id: string, name: string, color: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  setItem: (itemId: string, categoryIds: string[]) => Promise<void>;
  /** Analyze this tab's items and suggest categories (runs in the browser). */
  analyze: () => CategoryProposal[];
  /** Create missing categories and add the suggested tags. */
  applyAuto: (proposals: CategoryProposal[]) => Promise<{ created: number; tagged: number }>;
}

/** Selected category filter for one tab; drops ids of categories that were deleted. */
export function useCategoryFilter(api: CategoryApi) {
  const [raw, setSelected] = useState<string[]>([]);
  const selected = useMemo(
    () => raw.filter((id) => id === UNCATEGORIZED || api.categories.some((c) => c.id === id)),
    [raw, api.categories],
  );
  return {
    selected,
    setSelected,
    apply: <T extends { categoryIds?: string[] }>(items: T[]) => filterByCategories(items, selected),
  };
}

function errorText(err: unknown, fallback: string) {
  // Convex wraps server errors as "[CONVEX ...] Uncaught Error: <message> at handler ..."
  const raw = err instanceof Error ? err.message : fallback;
  const m = raw.match(/Uncaught Error: (.+?)(?:\s+at |\n|$)/);
  return m ? m[1] : raw;
}

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link';
const SMALL_INPUT = `h-9 min-w-0 rounded-full bg-qa-s3 px-3.5 text-sm text-qa-ink placeholder:text-qa-ink4 ${FOCUS_RING}`;
const SMALL_PRIMARY = `inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-qa-accent px-3.5 text-xs font-semibold text-white hover-fine:bg-qa-accent-h disabled:cursor-not-allowed disabled:opacity-45 active:scale-[0.97] transition-transform ${FOCUS_RING}`;
const SMALL_SECONDARY = `inline-flex h-9 shrink-0 items-center rounded-full bg-qa-s3 px-3.5 text-xs font-medium text-qa-ink hover-fine:bg-qa-hov ${FOCUS_RING}`;
const TINY_ICON = `inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${FOCUS_RING}`;

function Swatches({ value, onChange, label }: { value: string; onChange: (c: string) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex shrink-0 items-center gap-1">
      {CATEGORY_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={c}
          onClick={() => onChange(c)}
          className={`h-5 w-5 rounded-full transition-transform duration-150 active:scale-90 ${FOCUS_RING} ${
            value === c ? 'ring-2 ring-qa-ink ring-offset-2 ring-offset-qa-s1' : ''
          }`}
          style={{ backgroundColor: c }}
        />
      ))}
    </div>
  );
}

function CategoryManager({ api, onClose }: { api: CategoryApi; onClose: () => void }) {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState<string>(CATEGORY_COLORS[0]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState<string>(CATEGORY_COLORS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editing = api.categories.find((c) => c.id === editingId) ?? null;

  async function run(fn: () => Promise<void>, fallback: string) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      return true;
    } catch (err) {
      setError(errorText(err, fallback));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    const ok = await run(() => api.create(newName, newColor), 'Could not add the category.');
    if (ok) {
      setNewName('');
      const used = new Set(api.categories.map((c) => c.color).concat(newColor));
      setNewColor(CATEGORY_COLORS.find((c) => !used.has(c)) ?? CATEGORY_COLORS[0]);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing || !editName.trim()) return;
    if (await run(() => api.update(editing.id, editName, editColor), 'Could not save the category.')) {
      setEditingId(null);
    }
  }

  return (
    <div className={`${QA_PANEL} w-full max-w-2xl space-y-3 p-4`}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-qa-ink">
            Manage categories <span className="font-normal text-qa-ink4 tabular-nums">({api.categories.length})</span>
          </h3>
          <p className="text-xs text-qa-ink3">Your own labels for this tab. Tag items, then filter by them.</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close category manager"
          className={`${TINY_ICON} h-8 w-8 bg-qa-s3 text-qa-ink2 hover-fine:bg-qa-hov`}
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>

      {api.categories.length > 0 && (
        <ul className="qa-scroll flex max-h-40 flex-wrap gap-1.5 overflow-y-auto" aria-label="Categories">
          {api.categories.map((c) => {
            const isEditing = c.id === editingId;
            return (
              <li
                key={c.id}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full pl-3 pr-1 text-xs font-medium text-qa-ink ${
                  isEditing ? 'bg-qa-ink/10 ring-1 ring-qa-ink/30' : 'bg-qa-s2'
                }`}
              >
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: c.color }} aria-hidden />
                <span className="max-w-[160px] truncate">{c.name}</span>
                <button
                  type="button"
                  aria-label={`Edit ${c.name}`}
                  onClick={() => {
                    setEditingId(c.id);
                    setEditName(c.name);
                    setEditColor(c.color);
                    setError(null);
                  }}
                  className={`${TINY_ICON} text-qa-ink4 hover-fine:bg-qa-hov hover-fine:text-qa-ink`}
                >
                  <Pencil className="h-3 w-3" aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${c.name}`}
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm(`Delete category "${c.name}"? Only this tag is removed from items.`)) {
                      if (editingId === c.id) setEditingId(null);
                      void run(() => api.remove(c.id), 'Could not delete the category.');
                    }
                  }}
                  className={`${TINY_ICON} -ml-1 text-qa-ink4 hover-fine:bg-qa-red-b hover-fine:text-qa-red-t`}
                >
                  <Trash2 className="h-3 w-3" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {editing ? (
        <form onSubmit={handleSaveEdit} className="flex flex-wrap items-center gap-2 rounded-[14px] bg-qa-s2 p-2">
          <input
            aria-label={`New name for ${editing.name}`}
            value={editName}
            maxLength={MAX_CATEGORY_NAME}
            onChange={(e) => setEditName(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setEditingId(null)}
            className={`${SMALL_INPUT} flex-1 basis-40`}
            autoFocus
          />
          <Swatches value={editColor} onChange={setEditColor} label={`Color for ${editing.name}`} />
          <button type="submit" disabled={busy || !editName.trim()} className={SMALL_PRIMARY}>
            <Check className="h-3.5 w-3.5" aria-hidden />
            Save
          </button>
          <button type="button" onClick={() => setEditingId(null)} className={SMALL_SECONDARY}>
            Cancel
          </button>
        </form>
      ) : (
        <form onSubmit={handleAdd} className="flex flex-wrap items-center gap-2">
          <label htmlFor="qa-new-category" className="sr-only">
            New category name
          </label>
          <input
            id="qa-new-category"
            value={newName}
            maxLength={MAX_CATEGORY_NAME}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New category"
            className={`${SMALL_INPUT} flex-1 basis-40`}
          />
          <Swatches value={newColor} onChange={setNewColor} label="Color for the new category" />
          <button type="submit" disabled={busy || !newName.trim()} className={SMALL_PRIMARY}>
            <Plus className="h-3.5 w-3.5" aria-hidden />
            Add
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="text-xs text-qa-red-t">
          {error}
        </p>
      )}
    </div>
  );
}

function AutoCategorizePanel({
  api,
  proposals,
  onClose,
}: {
  api: CategoryApi;
  proposals: CategoryProposal[];
  onClose: () => void;
}) {
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(proposals.map((p) => p.name)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ created: number; tagged: number } | null>(null);
  const picked = proposals.filter((p) => chosen.has(p.name));
  const itemTotal = new Set(picked.flatMap((p) => p.itemIds)).size;

  function toggle(name: string) {
    setChosen((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  async function apply() {
    setBusy(true);
    setError(null);
    try {
      setResult(await api.applyAuto(picked));
    } catch (err) {
      setError(errorText(err, 'Could not apply the categories.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`${QA_PANEL} w-full max-w-2xl space-y-3 p-4`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-qa-ink">
            <Sparkles className="h-4 w-4 text-qa-link" aria-hidden />
            Auto-categorize
          </h3>
          <p className="text-xs text-qa-ink3">
            Suggestions from each item&apos;s module, linked test case, and title keywords. Applying only adds tags; it never removes yours.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close auto-categorize"
          className={`${TINY_ICON} h-8 w-8 bg-qa-s3 text-qa-ink2 hover-fine:bg-qa-hov`}
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>

      {result ? (
        <p role="status" className="rounded-[14px] bg-qa-green-b px-4 py-3 text-sm font-medium text-qa-green-t">
          Done: created {result.created} {result.created === 1 ? 'category' : 'categories'} and tagged {result.tagged}{' '}
          {result.tagged === 1 ? 'item' : 'items'}.
        </p>
      ) : proposals.length === 0 ? (
        <p className="text-sm text-qa-ink3">
          Nothing new to suggest. Items are already tagged, or their text doesn&apos;t match a known topic.
        </p>
      ) : (
        <>
          <ul className="qa-scroll grid max-h-56 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
            {proposals.map((p) => {
              const on = chosen.has(p.name);
              return (
                <li key={p.name}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => toggle(p.name)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-qa-link ${
                      on ? 'bg-qa-s2' : 'bg-qa-s2/40 opacity-60'
                    }`}
                  >
                    <span
                      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        on ? 'border-transparent bg-qa-ink text-qa-bg' : 'border-qa-ink4'
                      }`}
                      aria-hidden
                    >
                      {on && <Check className="h-3 w-3" />}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-qa-ink">{p.name}</span>
                    <span className="shrink-0 text-xs text-qa-ink3 tabular-nums">
                      {p.existingId ? 'existing · ' : 'new · '}
                      {p.itemIds.length} {p.itemIds.length === 1 ? 'item' : 'items'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-qa-ink3 tabular-nums">
              {picked.length} {picked.length === 1 ? 'category' : 'categories'} · {itemTotal} {itemTotal === 1 ? 'item' : 'items'}
            </span>
            <button type="button" disabled={busy || picked.length === 0} onClick={() => void apply()} className={SMALL_PRIMARY}>
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
              {busy ? 'Applying…' : 'Apply categories'}
            </button>
          </div>
        </>
      )}

      {error && (
        <p role="alert" className="text-sm text-qa-red-t">
          {error}
        </p>
      )}
    </div>
  );
}

interface QaCategoryBarProps {
  api: CategoryApi;
  /** Items of this tab before category filtering, for the counts. */
  items: { categoryIds?: string[] }[];
  selected: string[];
  onSelectedChange: (ids: string[]) => void;
  /** Left side of the toolbar: the tab's primary filter (e.g. status segments). */
  filters?: ReactNode;
  /** Right side, after Category: search, view switch, primary action. */
  actions?: ReactNode;
}

/**
 * The tab toolbar: one row with filters on the left and Category + actions on
 * the right. Active category filters show as removable chips on a second line
 * only while a filter is on. Manage / Auto-categorize panels open below.
 */
export function QaCategoryBar({ api, items, selected, onSelectedChange, filters, actions }: QaCategoryBarProps) {
  const [managing, setManaging] = useState(false);
  const [proposals, setProposals] = useState<CategoryProposal[] | null>(null);
  const counts = useMemo(() => countByCategory(items), [items]);
  const uncategorized = counts.get(UNCATEGORIZED) ?? 0;
  const active = selected.length > 0;

  function toggle(id: string) {
    onSelectedChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]);
  }

  function openManager() {
    setManaging(true);
    setProposals(null);
  }

  function openAuto() {
    setProposals(api.analyze());
    setManaging(false);
  }

  const rowClass =
    'flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-medium text-qa-ink hover-fine:bg-qa-hov';

  // relative + z-20: the tab's sections animate in with transforms (.qa-stagger), which makes
  // each one its own stacking layer; without this the list below paints over the open menu.
  return (
    <div className="relative z-20 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        {filters && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{filters}</div>}
        <div className="flex flex-wrap items-center gap-2">
        <QaMenu
          align="left"
          widthClass="w-72"
          trigger={({ open, toggle: toggleMenu, ref }) => (
            <button
              ref={ref}
              type="button"
              aria-haspopup="menu"
              aria-expanded={open}
              onClick={toggleMenu}
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors duration-150 ${FOCUS_RING} ${
                open || active ? 'bg-qa-ink text-qa-bg' : 'bg-qa-s3 text-qa-ink hover-fine:bg-qa-hov'
              }`}
            >
              <Tag className="h-4 w-4" aria-hidden />
              <span>Category</span>
              {active && (
                <span className="rounded-full bg-qa-accent px-1.5 text-[11px] font-semibold leading-5 text-white tabular-nums">
                  {selected.length}
                </span>
              )}
              <ChevronDown className="h-3.5 w-3.5 opacity-70" aria-hidden />
            </button>
          )}
        >
          {(close) => (
            <div>
              {api.categories.length === 0 ? (
                <p className="px-3 py-2.5 text-sm text-qa-ink3">No categories yet. Create your own or let auto-categorize suggest some.</p>
              ) : (
                <div className="qa-scroll max-h-72 space-y-0.5 overflow-y-auto">
                  {[
                    ...api.categories.map((c) => ({ id: c.id, name: c.name, color: c.color as string | null })),
                    ...(uncategorized > 0 ? [{ id: UNCATEGORIZED, name: 'Uncategorized', color: null }] : []),
                  ].map((row) => {
                    const on = selected.includes(row.id);
                    return (
                      <button
                        key={row.id}
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={on}
                        onClick={() => toggle(row.id)}
                        className={rowClass}
                      >
                        <span
                          className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            on ? 'border-transparent bg-qa-ink text-qa-bg' : 'border-qa-ink4'
                          }`}
                          aria-hidden
                        >
                          {on && <Check className="h-3 w-3" />}
                        </span>
                        {row.color ? (
                          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: row.color }} aria-hidden />
                        ) : (
                          <span className="h-2 w-2 shrink-0 rounded-full border border-dashed border-qa-ink3" aria-hidden />
                        )}
                        <span className={`min-w-0 flex-1 truncate ${row.color ? '' : 'text-qa-ink3'}`}>{row.name}</span>
                        <span className="text-xs text-qa-ink4 tabular-nums">{counts.get(row.id) ?? 0}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="mt-1.5 space-y-0.5 border-t border-qa-track pt-1.5">
                {active && (
                  <button type="button" role="menuitem" onClick={() => onSelectedChange([])} className={rowClass}>
                    <X className="h-4 w-4 text-qa-ink3" aria-hidden />
                    Clear filter
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    close();
                    openAuto();
                  }}
                  className={rowClass}
                >
                  <Sparkles className="h-4 w-4 text-qa-link" aria-hidden />
                  Auto-categorize
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    close();
                    openManager();
                  }}
                  className={rowClass}
                >
                  <Settings2 className="h-4 w-4 text-qa-ink3" aria-hidden />
                  {api.categories.length === 0 ? 'Create categories' : 'Manage categories'}
                </button>
              </div>
            </div>
          )}
        </QaMenu>
        {actions}
        </div>
      </div>

      {active && (
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Active category filters">
        {selected.map((id) => {
          const c = api.categories.find((x) => x.id === id);
          const name = c?.name ?? 'Uncategorized';
          return (
            <span
              key={id}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-qa-s3 pl-3 pr-1 text-xs font-medium text-qa-ink"
            >
              {c ? (
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} aria-hidden />
              ) : (
                <span className="h-2 w-2 rounded-full border border-dashed border-qa-ink3" aria-hidden />
              )}
              {name}
              <button
                type="button"
                onClick={() => toggle(id)}
                aria-label={`Remove ${name} filter`}
                className="inline-flex h-6 w-6 items-center justify-center rounded-full text-qa-ink3 hover-fine:bg-qa-hov hover-fine:text-qa-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-qa-link"
              >
                <X className="h-3 w-3" aria-hidden />
              </button>
            </span>
          );
        })}
        {selected.length > 1 && (
          <button
            type="button"
            onClick={() => onSelectedChange([])}
            className="px-1.5 text-xs font-medium text-qa-link hover-fine:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-qa-link"
          >
            Clear all
          </button>
        )}
      </div>
      )}
      {proposals && <AutoCategorizePanel api={api} proposals={proposals} onClose={() => setProposals(null)} />}
      {managing && <CategoryManager api={api} onClose={() => setManaging(false)} />}
    </div>
  );
}

interface QaCategoryPickerProps {
  api: CategoryApi;
  itemId: string;
  itemLabel: string;
  value?: string[];
}

/** Shows an item's categories and a menu to tag or untag it. */
export function QaCategoryPicker({ api, itemId, itemLabel, value = [] }: QaCategoryPickerProps) {
  const assigned = api.categories.filter((c) => value.includes(c.id));

  function toggle(id: string) {
    const next = value.includes(id) ? value.filter((v) => v !== id) : [...value, id];
    void api.setItem(itemId, next);
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {assigned.map((c) => (
        <span
          key={c.id}
          className="inline-flex items-center gap-1.5 rounded-full bg-qa-s3 px-2.5 py-0.5 text-xs font-medium text-qa-ink2"
        >
          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: c.color }} aria-hidden />
          {c.name}
        </span>
      ))}
      <QaMenu
        align="left"
        widthClass="w-56"
        trigger={({ open, toggle: toggleMenu, ref }) => (
          <button
            ref={ref}
            type="button"
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label={`Set categories for ${itemLabel}`}
            onClick={toggleMenu}
            className={`inline-flex min-h-[28px] items-center gap-1 rounded-full px-2 text-xs font-medium text-qa-ink3 ${assigned.length === 0 ? '-ml-2' : ''} hover-fine:bg-qa-hov hover-fine:text-qa-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link`}
          >
            <Tag className="h-3.5 w-3.5" aria-hidden />
            {assigned.length === 0 ? 'Add category' : 'Edit'}
          </button>
        )}
      >
        {() =>
          api.categories.length === 0 ? (
            <p className="px-3 py-2.5 text-sm text-qa-ink3">
              No categories yet. Use the <strong className="text-qa-ink">Category</strong> menu above the list.
            </p>
          ) : (
            <div className="space-y-0.5">
              {api.categories.map((c) => {
                const on = value.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={on}
                    onClick={() => toggle(c.id)}
                    className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-medium text-qa-ink hover-fine:bg-qa-hov"
                  >
                    <span
                      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        on ? 'border-transparent bg-qa-ink text-qa-bg' : 'border-qa-ink4'
                      }`}
                      aria-hidden
                    >
                      {on && <Check className="h-3 w-3" />}
                    </span>
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: c.color }} aria-hidden />
                    <span className="truncate">{c.name}</span>
                  </button>
                );
              })}
            </div>
          )
        }
      </QaMenu>
    </div>
  );
}
