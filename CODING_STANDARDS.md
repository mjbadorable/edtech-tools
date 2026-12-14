# Coding Standards (Review & Audit Reference)

Read this during `/code-review` and pre-deploy audits. Mechanical rules (12px floor, pre-passcode leaks, portal requirement, `stopImmediatePropagation`, BOMs, PDF bounds) are enforced deterministically in `tests/hygiene.test.ts`, `tests/ui-invariants.test.ts`, and `tests/vpaa-report.test.ts`. This file covers **judgement calls** only.

## 1. Component Cohesion & Data Shapes
- Keep route sections focused on layout and orchestration. Extract modals (`>150` lines or owning their own focus/scroll lifecycle) and repeated form-field wrappers into dedicated components (`EditMilestoneModal`, `QaSelectField`).
- Bundle 4+ recurring mutation fields into a shared `type` in `src/lib/*/types.ts` (use `type`, not `interface`, so Convex function argument index signatures stay satisfied) and keep modal drafts in one state object.

## 2. Modal, Drawer & Popover Keyboard Contract
- Every dialog or slide-over drawer locks body scroll, traps `Tab`, closes on `Escape` only when no nested `role="menu"` is open, and returns focus through a fallback chain when its opener unmounts (e.g., original trigger → row's new action button → tab search input → active tab).
- Guard `Ctrl+K` Quick Switch and `/` search shortcuts so they never fire while an `aria-modal="true"` overlay is open.

## 3. Accessible Naming & Touch Targets
- Give every custom dropdown trigger (`QaMenu` / `QaSelectField`) an `aria-labelledby` linking both its field label and displayed value so screen readers announce both.
- Keep interactive form/menu targets at `min-h-[40px]` (`PRODUCT.md`). Toolbar controls use the `36px` `*-SM` tokens from `src/components/qa/styles.ts`.

## 4. IDE Theme & Motion Craft
- Verify new UI at `1440px` and `390px` in both dark and light IDE themes (`DESIGN.md`): `>= 4.5:1` text contrast, zero horizontal page overflow, static fallback under `prefers-reduced-motion`, and burnt-orange `--qa-brand` reserved for marks/rules only (never text).

## 5. Privacy & Local-First Boundary
- `/grade-report` runs 100% in the browser with zero network requests and no `"Upload"` wording in user-facing copy.
- Public and pre-passcode surfaces (`AppChrome`, `/`, `/grade-report`, `README.md`, exported diagrams) state only static facts and never reveal internal project names or Convex deployment IDs.
