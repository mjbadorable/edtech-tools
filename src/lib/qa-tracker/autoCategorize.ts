import type { CategoryScope, QaBug, QaCategory, QaMeeting, QaMilestone, QaTestCase } from './types';
import { findLinkedBugs } from './v2Helpers';

/** Must match the server caps in convex/qaCategories.ts. */
const MAX_CATEGORIES_PER_SCOPE = 30;
const MAX_CATEGORIES_PER_ITEM = 10;
const MAX_THEMES_PER_ITEM = 2;

/** One suggested category and the items it would tag. */
export interface CategoryProposal {
  name: string;
  /** Set when a category with this name already exists in the tab. */
  existingId?: string;
  /** Items that would gain this category (items already tagged are left out). */
  itemIds: string[];
}

/** Topic keywords for titles and notes, in priority order. */
const THEMES: { name: string; pattern: RegExp }[] = [
  { name: 'UAT', pattern: /\buat\b|user acceptance/i },
  { name: 'Login & Access', pattern: /\blog ?in\b|\bsign ?in\b|password|\baccess\b|account|\bauth/i },
  { name: 'Training', pattern: /\btrain|orientation|workshop|onboard/i },
  { name: 'Deployment', pattern: /deploy|go[- ]?live|launch|release|roll ?out|production|hosting|server/i },
  { name: 'Review & Sign-off', pattern: /review|sign[- ]?off|approv|presentation|\bdemo\b|walkthrough/i },
  { name: 'Planning', pattern: /\bplan|kick[- ]?off|requirement|scope|proposal|timeline|schedule/i },
  { name: 'Testing', pattern: /\btest|\bqa\b|regression|retest|\bbug|defect/i },
  { name: 'Data & Migration', pattern: /\bdata\b|migrat|import|export|encod|upload|backup/i },
  { name: 'UI & Design', pattern: /\bui\b|\bux\b|design|layout|display|responsive|button|align/i },
  { name: 'Documentation', pattern: /document|manual|guide|\bsop\b|minutes|report/i },
  { name: 'Performance', pattern: /slow|performance|timeout|lag|loading|speed/i },
  { name: 'Development', pattern: /develop|build|implement|coding|integration|\bapi\b|feature/i },
];

function themesFor(text: string): string[] {
  const hits: string[] = [];
  for (const t of THEMES) {
    if (t.pattern.test(text)) hits.push(t.name);
    if (hits.length >= MAX_THEMES_PER_ITEM) break;
  }
  return hits;
}

function cleanName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 40).trim();
}

export interface AutoCategorizeData {
  testCases: QaTestCase[];
  bugs: QaBug[];
  meetings: QaMeeting[];
  milestones: QaMilestone[];
}

/** Category names suggested for each item of the tab, before merging. */
function suggestionsFor(scope: CategoryScope, data: AutoCategorizeData): { id: string; current: string[]; names: string[] }[] {
  switch (scope) {
    case 'testCases':
      return data.testCases.map((tc) => ({
        id: tc.id,
        current: tc.categoryIds ?? [],
        names: tc.module.trim() ? [tc.module] : themesFor(tc.scenario),
      }));
    case 'bugs':
      return data.bugs.map((b) => {
        const modules = data.testCases
          .filter((tc) => findLinkedBugs(tc, [b]).length > 0)
          .map((tc) => tc.module.trim())
          .filter(Boolean);
        const names = modules.length > 0 ? [modules[0]] : themesFor(`${b.title} ${b.actualResult}`).filter((t) => t !== 'Testing');
        return { id: b.id, current: b.categoryIds ?? [], names };
      });
    case 'meetings':
      return data.meetings.map((m) => ({
        id: m.id,
        current: m.categoryIds ?? [],
        names: themesFor(`${m.title} ${m.summary}`),
      }));
    case 'milestones':
      return data.milestones.map((m) => ({
        id: m.id,
        current: m.categoryIds ?? [],
        names: themesFor(`${m.title} ${m.notes}`),
      }));
  }
}

/**
 * Analyze a tab's items and propose categories. Reuses existing categories by
 * name (case-insensitive), never proposes removing a tag, and respects the
 * per-tab and per-item caps. Largest groups come first.
 */
export function proposeCategories(
  scope: CategoryScope,
  data: AutoCategorizeData,
  existing: QaCategory[],
): CategoryProposal[] {
  const byKey = new Map<string, CategoryProposal>();

  for (const item of suggestionsFor(scope, data)) {
    let room = MAX_CATEGORIES_PER_ITEM - item.current.length;
    for (const raw of item.names) {
      const name = cleanName(raw);
      if (!name || room <= 0) continue;
      const key = name.toLowerCase();
      let proposal = byKey.get(key);
      if (!proposal) {
        const match = existing.find((c) => c.name.toLowerCase() === key);
        proposal = { name: match?.name ?? name, existingId: match?.id, itemIds: [] };
        byKey.set(key, proposal);
      }
      if (proposal.existingId && item.current.includes(proposal.existingId)) continue;
      if (!proposal.itemIds.includes(item.id)) {
        proposal.itemIds.push(item.id);
        room--;
      }
    }
  }

  const sorted = [...byKey.values()]
    .filter((p) => p.itemIds.length > 0)
    .sort((a, b) => b.itemIds.length - a.itemIds.length || a.name.localeCompare(b.name));

  let newSlots = MAX_CATEGORIES_PER_SCOPE - existing.length;
  return sorted.filter((p) => {
    if (p.existingId) return true;
    if (newSlots <= 0) return false;
    newSlots--;
    return true;
  });
}
