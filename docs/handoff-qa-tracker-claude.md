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

## 2. Dropdowns flip upward inside scroll boxes
- `src/components/qa/QaMenu.tsx`: on open, measures the nearest `[data-qa-scroll]` ancestor (or the viewport). If there isn't room below and there's more room above, the menu opens upward (`bottom-full mb-2`, bottom transform-origin).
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

## Deploy notes
- Convex functions don't deploy through Vercel (`build` is just `next build`). After changing anything in `convex/`, run:
  - `npx convex dev --once` to update the dev deployment, and
  - `npx convex deploy` to update production, **before or alongside** the Vercel deploy. Otherwise the live site throws "Could not find public function".
- On Windows, don't write source files with PowerShell `Set-Content -Encoding utf8`, because it adds a BOM.
