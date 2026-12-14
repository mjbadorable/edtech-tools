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
- Client adapter: `src/lib/qa-tracker/convexWorkspaceAdapter.ts` (typed via `convex/_generated/api`) → `workspace.ts`.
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
- Toolbar controls are 36px: `QA_INPUT_SM`, `QA_BTN_SECONDARY_SM`, `QA_VIEW_WRAP`/`QA_VIEW_BTN`, and `QA_BTN_PRIMARY_SM`. The primary action is the only filled (`bg-qa-accent`) control.
- List-level actions (e.g. Collapse all) go in `QaScrollBox`'s `actions` header slot, not in the toolbar.

## 7. Homepage hero: removed
- The Three.js torus knot (`src/components/hero/*`) and the `three` / `@types/three` dependencies were **removed** with the IDE redesign. The homepage is now a compact command header (`.ide-grid-bg`) plus a two-pane tools and quick-jump layout. Don't reintroduce 3D or hero art (see DESIGN.md).

## 8. Paradev IDE design system (current; replaces Crimson & Gold)
- **Read first:** `PRODUCT.md` (product truth and rules) and `DESIGN.md` ("The Operations IDE"). Both are binding.
- **Shell (`src/components/AppChrome.tsx`):**
  - Explorer: a 232px sidebar on `lg`; below that, a slide-over **modal dialog** (Escape, page lock, focus returns to the menu button).
  - Header: a 44px (`h-11`) mono tab bar.
  - Status bar: static facts only.
  - **Ctrl+K Quick Switch:** a combobox/listbox with arrow keys, Enter, focus trapping and a page lock. It never opens over another `aria-modal` dialog.
- **Tokens:**
  - Dark (default): carbon `--qa-bg` #111111 / `--qa-s1` #171717 / `--qa-s3` #262626.
  - Light: paper #ffffff / #f5f5f5.
  - Primary: `bg-qa-accent` + **`text-qa-primary-fg`** (never `text-white`).
  - Burnt orange `--qa-brand` #d25611 is for **marks only** (active tab edge, active nav rule, dots), never text.
  - Links and focus: `--qa-link`.
- **Contrast floor:** `qa-ink4` is #8f8f8f dark / #6a6a6a light, and amber/gold-ink is #856400 light. That keeps every label at 4.5:1 or better. Keep checking new pairs.
- **Type:** Geist (`font-sans`) + Geist Mono (`font-mono`) via `next/font`. **Nothing below 12px**: no `text-[10px]` or `text-[11px]`.
- **Shapes:** 4–12px radii (`rounded` badges, `rounded-md` controls, `rounded-lg` tiles, `rounded-xl` panels with `border border-hair`). `rounded-full` is only for dots, progress bars and swatches.
- **Floating UI offsets:** anything fixed or sticky over the canvas uses `top-11` and `lg:left-[232px]` (see the Grade report sticky export bar, whose `IntersectionObserver` HEADER is 44).
- **Privacy and truth:**
  - **No internal system codes or Convex deployment names before the passcode** (sidebar, tab labels, homepage and status bar included).
  - No "Upload" wording for grade files, no avatars or sign-in UI, and no "Connected" claims that nothing checks.
- **Privacy principle:** satisfied by the status bar line, the homepage tool specs and the pipeline note. The long "About your data" section was intentionally removed (PRODUCT.md).
- **Local-only:** `.impeccable/` (audit screenshots and reports) is gitignored.

## 9. Pixel wordmark and Overview banner
- `EDTECH TOOLS` uses **Silkscreen** (`font-pixel`, `next/font/google`) in the sidebar and mobile drawer (`AppChrome.tsx`). It's for the wordmark only; don't use it for body text or labels.
- `src/components/PixelBannerStrip.tsx` is a pure-SVG strip at the bottom of the `/` command header with a **Walker / Space** toggle (28px, focus ring). It's `aria-hidden` decoration.
  - The walker track spans the strip (`inset-x-0`), and `@keyframes pixelWalkAcross` goes to `translateX(100%)` of the **strip**. Never use viewport units (`100vw`), which overshoot on wide screens.
  - Every animation is turned off under `prefers-reduced-motion` (globals.css), leaving a static scene.

## 10. Grade report: submission and approval pipeline, status-filtered PDFs, e-signatures
- **Data truth (confirmed against a real 9,877-row MasterSoft export, 2026-12-11):** `Status by Program Head` and `Status by Dean` literally contain **"Approved"** or **"Pending"**. `classifyApprovalStage` in `src/lib/grade-engine/index.ts` matches only "APPROVED" (case-insensitive):
  - not `Status = Submitted` → `PENDING`
  - submitted, Program Head not approved → `SUBMITTED_TO_PROGRAM_HEAD`
  - Program Head approved → `SUBMITTED_TO_DEAN`
  - both approved → `COMPLETED`
  - Counted per class × exam period; when rows repeat, the most advanced stage wins.
- **UI:** the approval pipeline panel and three columns (Completed, @ Dean, @ Prog. Head) on `/grade-report`; the pipeline strip and stage pills in `DrillDownDrawer.tsx`; approval counts in Copy summary.
- **Status filter:** the drawer's active tab (`NOT YET ENCODED` / `PARTIALLY ENCODED` / `FULLY ENCODED`) flows to `buildVpaaModel(..., statusFilter)` and `reportFileName(..., statusFilter)`.
  - Only the **detail pages** are filtered; colleges and programs with 0 matches are dropped. Page 1 figures stay institution-wide and carry a "Filtered View" line.
  - The letterhead nudge's reopen path keeps `{ college, program, statusFilter }`.
- **E-signatures (`signatories.ts`, `SignatoriesModal.tsx`, `pdf.ts`):**
  - Uploads are redrawn client-side onto a transparent 480×126 PNG and stored in `localStorage` only. The stored-value check accepts only `data:image/png|jpeg;base64` and is length-capped.
  - The PDF stamps the image **before** the "Prepared by:" / "Noted by:" label, in a 49×12.9mm box starting below the label, so even an opaque (white-background) image can't hide the label or line.
- **PDF Page 1 layout rules (`pdf.ts`), tested in `tests/vpaa-report.test.ts` ("audit regression"):**
  - With 8 long-named colleges, Page 1 must hold the title, KPIs, progress, the approval strip, the 11-column summary (College column 58mm), the 6-item Definitions box and both signatures.
  - If that ever can't fit: the **signatures stay on Page 1** and only the Definitions box moves to the top of page 2. If the summary itself fills Page 1, both move to page 2.
  - The signature block height comes from the signatory titles (`signaturesHeight`), so a three-line title never crosses the 250mm safe bottom.
  - Keep the approval definitions to one line each. If you add Page 1 content, re-run the 8-college regression test.

## 11. Edit Milestone modal, `QaSelectField` & `MilestonePatch`
- **Backend (`convex/qaTracker.ts`, `convex/_generated/api`):** `updateMilestone` mutation (passcode-gated, `title >= 2` chars, `trimCap` caps, patches `qaMilestones` and `qaSystems.updatedAt`). Shared `MilestonePatch` `type` lives in `src/lib/qa-tracker/types.ts`.
- **QA Workspace (`workspace.ts`, `QaWorkspaceProvider.tsx`, adapters):** All QA tracker mutations, error unwrapping (`cleanError`), toast feedback, and lossless JSON/Excel import-export live behind `QaWorkspaceAdapter` (`convexWorkspaceAdapter.ts` in prod, `inMemoryWorkspaceAdapter.ts` in tests and `/qa-tracker/preview`). `convexRefs.ts` is deleted.
- **UI (`src/app/qa-tracker/EditMilestoneModal.tsx`, `src/components/qa/QaSelectField.tsx`):**
  - Opened from row `⋯` → **Edit milestone** or Calendar view → **Edit**.
  - Portaled to `document.body` (`createPortal`) so it renders above the sticky `z-40` header and `.qa-stagger` transform layers.
  - Uses `QaSelectField` (`min-h-[40px]` options, `aria-labelledby` linking label + value, `data-qa-scroll` on the form).
  - `QaMenu.tsx` calls `e.stopImmediatePropagation()` in capture phase on `document` so `Escape` closes only an open dropdown inside a modal.
  - Closing returns focus via fallback chain: original opener → `data-ms-actions={id}` row button → Timeline search input → active tab.

## Deploy notes
- Convex functions don't deploy through Vercel (`build` is just `next build`). After changing anything in `convex/`, run:
  - `npx convex dev --once` to update the dev deployment, and
  - `npx convex deploy` to update production, **before or alongside** the Vercel deploy. Otherwise the live site throws "Could not find public function".
- On Windows, don't write source files with PowerShell `Set-Content -Encoding utf8`, because it adds a BOM.
