# Handoff: QA System Tracker changes (from Claude Code)

For: Gemini / any agent picking up work on `/qa-tracker`.
Branch: `feat/qa-plane-upgrades` (merged to `master`).
Verified: `npm run typecheck`, `npm test` (200 passing), `npm run build`.

## 1. Bug log is contained in a scroll box
- `src/app/qa-tracker/BugsSection.tsx`
  - List view sits in a `rounded-[20px] bg-qa-s2` panel with a header ("N defects", plus a "Scroll inside the list" hint when there are more than 4).
  - The list itself is the scroller: `data-qa-scroll`, `max-h-[min(85vh,1100px)]`, `overflow-y-auto overscroll-contain`, focusable (`tabIndex={0}`, `aria-label="Defect list"`).
  - Board (Kanban) columns use the same `max-h-[min(85vh,1100px)]` scroller with `data-qa-scroll`.
- `src/app/globals.css`: new `.qa-scroll` class (thin themed scrollbar, `scrollbar-gutter: stable`). Uses the existing `--qa-hov` token, so it works in light and dark.

### Same box on every tab
- `src/components/qa/QaScrollBox.tsx` is the shared container (count header, optional "scroll inside" hint, `data-qa-scroll` scroller). Used by:
  - Bug log list (`BugsSection.tsx`)
  - Test cases (`TestCasesSection.tsx`, cards only; the module cards stay above it)
  - Minutes (`MeetingsSection.tsx`)
  - Timeline list view (`TimelineSection.tsx`, phase sections; the header counts milestones). The calendar view is unchanged.
- For a new long list, use `QaScrollBox` rather than copying the markup.
- `QaScrollArea` (same file) is the bare scroller with the **Back to top** button (appears after 320px of scroll; smooth unless reduced motion). The Kanban board columns use it directly.

## 2. Dropdowns flip upward inside scroll boxes
- `src/components/qa/QaMenu.tsx`: on open, measures the nearest `[data-qa-scroll]` ancestor (or the viewport). If there isn't room below and there's more room above, the menu opens upward (`bottom-full mb-2`, bottom transform-origin).
- **Rule:** inside a `.qa-stagger` tab, each child animates with a transform, so it is its own stacking layer and later siblings paint over earlier ones. Any toolbar or bar with a dropdown needs `relative z-20` (see `QaCategoryBar`), or the list below covers its menu.
- **Rule:** any new scroll container that holds a `QaMenu` must get the `data-qa-scroll` attribute, or menus near its bottom edge get clipped.

## 3. Rename a system (edit the H1 title)
- Backend: `convex/qaTracker.ts` → `updateSystemName` mutation.
  - Args: `{ passcode: v.string(), systemId: v.id('qaSystems'), name: v.string() }`; calls `requirePasscode` first, same as the other mutations.
  - Name is cleaned by `cleanSystemName` in `convex/qaSystemName.ts`: collapses whitespace, trims, caps at 100 characters, throws on empty.
- Client ref: `src/lib/qa-tracker/convexRefs.ts` → `qaApi.updateSystemName`.
- UI: `src/app/qa-tracker/QaTrackerClient.tsx`
  - A pencil button next to the system name opens an inline form (full-width input, Save/Cancel). Escape cancels; focus returns to the pencil.
  - Saving an unchanged name just closes the form. While editing, the "Switch system" menu is hidden.
- Tests: `tests/qa-system-name.test.ts`.

## 4. Plane-inspired helpers (included in this push)
- `src/lib/qa-tracker/v2Helpers.ts`: `nextBugStatus` (Open → In Progress → Retest → Closed), `findLinkedBugs` (matches on ticket, exact code, or requirement prefix), `computeModuleHealth`.
- `src/app/qa-tracker/TestCasesSection.tsx`: module health cards that filter by module, linked bugs, and jumping from a case to its bugs.
- Tests are in `tests/qa-tracker.test.ts`.

## 5. Custom categories on every tab (Plane-style labels)
- Data: `qaCategories` table (`systemId`, `scope`, `name`, `color`), index `by_system_scope`. Scopes: `bugs`, `testCases`, `meetings`, `milestones`. Items carry optional `categoryIds`.
- Backend (`convex/qaTracker.ts`): `createCategory`, `updateCategory`, `deleteCategory` (also untags items), `setItemCategories`. All passcode-gated with strict validators. `getWorkspace` returns `categories` and each item's `categoryIds`. `deleteSystem` deletes its categories.
- Rules in `convex/qaCategories.ts` (tested in `tests/qa-categories.test.ts`):
  - Names are trimmed, capped at 40 characters, and unique per tab (case-insensitive).
  - Colors must come from `CATEGORY_COLORS`.
  - Up to 30 categories per tab and 10 per item.
  - Ids from another system or tab are dropped.
- UI (`src/components/qa/QaCategories.tsx`):
  - `QaCategoryBar`: filter chips (Any, each category, Uncategorized) and the **Manage categories** editor (create, rename, recolor, delete).
  - `QaCategoryPicker`: per-item tag menu.
  - `useCategoryFilter`: per-tab selection. Multiple selections match items in *any* chosen category.
- `QaTrackerClient.categoryApi(scope)` builds the per-tab API. The category filter runs before the status chips, so their counts reflect the chosen categories.

### Auto-categorize
- `src/lib/qa-tracker/autoCategorize.ts` → `proposeCategories(scope, data, existing)`. It is rule-based (no AI or API key) and runs in the browser. Tested in `tests/qa-auto-categorize.test.ts`.
  - Test cases are grouped by `module`.
  - Bugs take the module of their linked test case (via `findLinkedBugs`), falling back to the `THEMES` keywords, minus "Testing".
  - Minutes and milestones use the `THEMES` keywords on title plus summary or notes, at most 2 per item.
  - It reuses existing categories by name and respects the caps. To add or change topics, edit `THEMES`.
- "Auto-categorize" in `QaCategoryBar` opens a preview. The user unticks what they don't want, then applies.
- The server applies the preview atomically in `applyAutoCategories`. It **only adds** tags, assigns palette colors and ignores items from other systems.

## 6. Tab toolbar layout (one row under the tabs)
- Every tab uses `QaCategoryBar` as its toolbar (Category, search, view, primary action).
- The **status filter lives in the list box header** via `QaScrollBox`'s `leading` slot, opposite list actions like Collapse all. The box always renders, with the "No … match" message inside, so the filter never disappears.
- In Calendar (Timeline) and Board (Bug log) views there's no list box, so the filter goes into the toolbar's `filters` slot instead.
- Status filters use the segmented-control tokens in `styles.ts`: `QA_SEGMENT_WRAP`, `QA_SEGMENT`, `QA_SEGMENT_COUNT`. Don't use the old 44px `QA_CHIP` pills, which competed with the main tabs.
- Toolbar controls are 36px: `QA_INPUT_SM`, `QA_BTN_SECONDARY_SM`, `QA_VIEW_WRAP`/`QA_VIEW_BTN`, and `QA_BTN_PRIMARY_SM`. The primary action is the only blue control.
- List-level actions (e.g. Collapse all) go in `QaScrollBox`'s `actions` header slot, not in the toolbar.

## 7. Homepage hero: Three.js iridescent knot
- `src/app/page.tsx`: the hero is two columns at `lg` (text left-aligned, knot right). Below `lg` it stays a single centered column with no knot.
- `src/components/hero/HeroKnot.tsx` loads the scene with a plain `import()` **only after `(min-width: 1024px)` matches**. Verified in a production build: phones download no Three.js. Don't switch it to `next/dynamic`, which preloaded the chunk.
- `src/components/hero/HeroKnotScene.tsx`:
  - Material: `MeshPhysicalMaterial` with iridescence, lit only by `RoomEnvironment` via `PMREMGenerator`.
  - Motion: floats on a sine, spins slowly, and an outer group eases toward the pointer (frame-rate independent).
  - Behavior: pauses when offscreen or the tab is hidden, and draws a single still frame under `prefers-reduced-motion`. Everything is disposed on unmount.
- Material lesson: iridescence needs a **dark dielectric** base. On a bright metal it reads as chrome. Without a thickness map, three.js uses the **max** of `iridescenceThicknessRange` (420nm here); above ~800nm the film washes out to white.
- Dependencies added: `three`, `@types/three`.

## 8. Crimson & Gold design system (app-wide, both themes)
- **Read first:** `PRODUCT.md` (product truth and rules) and `DESIGN.md` (tokens and visual rules). Both are binding for new UI.
- **Palette:**
  - Crimson (University of San Agustin colors) for the primary action and progress: `--qa-accent` #a3132b light / #b8182f dark, hover `--qa-accent-h`.
  - Gold, kept rare: `--qa-gold` #f3c14e for the emphasis word, checks, the knot, and focus and links in dark mode. On light backgrounds, gold text uses `--qa-gold-ink` #8a5300.
  - Tailwind names: `bg-qa-accent`, `hover-fine:bg-qa-accent-h`, `text-qa-gold-ink`, `bg-qa-gold-soft`.
  - **Never hard-code `#2563eb` or other blue for brand UI.** Status colors stay functional: green Done/Live, blue In progress, rose Open/errors.
- **Themes:** light is warm paper (`--qa-bg` #faf6f1, ink #1d1113); dark is maroon-black (`--qa-bg` #0f0a0b, ink #f7f1ee). Every text pair was checked at 4.5:1 or better. Keep checking new pairs.
- **Type:** Manrope for display (`font-display`; all h1–h3 get it globally, self-hosted via `next/font`) over an Inter body. Labels never go below 12px.
- **Homepage:**
  - Hero: one crimson field (`--hero-from`/`--hero-to` radial), "never" in gold, a cream primary button, and a ghost secondary.
  - Hero knot: polished **gold metal** (`metalness 1`). Crimson materials rendered flat or pink.
  - Tools and "About your data": flat tonal cards with a hairline ring and no resting shadows.
- **`PRODUCT.md` rules to keep:**
  - No "Upload" wording for grade files (the Grade report now says "Choose file").
  - No avatars, sign-in or "online" chrome (there are no accounts).
  - No dead links (no Quick Access or Contact until real).
  - No ribbons, glows, gradient text, stock device art or eyebrow badges.
- **Local-only:** `.impeccable/` (audit screenshots and critique reports) is gitignored.

## Deploy notes
- Convex functions don't deploy through Vercel (`build` is just `next build`). After changing anything in `convex/`, run:
  - `npx convex dev --once` to update the dev deployment, and
  - `npx convex deploy` to update production, **before or alongside** the Vercel deploy. Otherwise the live site throws "Could not find public function".
- On Windows, don't write source files with PowerShell `Set-Content -Encoding utf8`, because it adds a BOM.
