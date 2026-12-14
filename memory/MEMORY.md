# edtech-tools — Live Invariants

Granular historical branch handoffs (2026-11-10 to 2026-12-10) are archived in `memory/archive.md`. Project-level status and milestones live in Obsidian `Projects/EdTech Tools.md` and `log.md`.

## Process & Verification
1. Clarify schemas/invariants before coding; write regression tests for every bug.
2. Required gates before merge: `npm run typecheck`, `npm test`, `npm run build`, and `gitleaks protect --staged`.
3. Never commit or deploy without explicit user approval.
4. When `convex/` changes, run `npx convex deploy --yes` **before** pushing frontend changes to Vercel.

## Stack & Architecture
- **App:** Next.js 16 App Router, React 18, TypeScript (`strict`), Tailwind CSS 3 (`darkMode: 'class'`), Vitest 5 (`npm test`).
- **Design System:** "The Operations IDE" (`DESIGN.md` + `PRODUCT.md`) — dark carbon `#111111`/`#171717`, light paper `#ffffff`/`#f5f5f5`, burnt-orange `--qa-brand` marks-only, `Geist` + `Geist Mono`, `Silkscreen` wordmark-only, 12px floor.
- **Tool 01 — QA System Tracker (`/qa-tracker`):** Convex-backed (`qaSystems`, `qaMilestones`, `qaTestCases`, `qaBugs`, `qaMeetings`, `qaCategories`) behind `QA_TRACKER_SECRET`. See `docs/handoff-qa-tracker-claude.md`.
- **QA Workspace (`src/lib/qa-tracker/workspace.ts`):** every QA record and action goes through `createQaWorkspaceActions` over a `QaWorkspaceAdapter` port. Adapters: `createConvexQaWorkspaceAdapter` (passcode bound once, typed by committed `convex/_generated/api`) and `createInMemoryQaWorkspaceAdapter` (tests + `/qa-tracker/preview`). UI reads it via `<QaWorkspaceProvider>` / `useQaWorkspace()`; actions toast their own errors (`cleanError`) and resolve `false`/`null`, except `categoryApi` create/update/remove/applyAuto which reject so `CategoryManager` can show inline validation errors. `convexRefs.ts` is gone — when a Convex function changes, run `npx convex codegen` and commit `convex/_generated/`. Import rows are normalised once in `convex/qaImportKeys.ts#normalizeImportRows` (keeps the 6 optional test-case fields, scenario cap 400). Shipped in `45100a3`.
- **Tool 02 — Grade Encoding Status Report (`/grade-report`):** 100% browser-local SheetJS `.xlsx`/`.xls` engine (`src/lib/grade-engine/`), approval pipeline (`Approved`/`Pending` verified on 9,877-row export), A4 VPAA PDF (`src/lib/vpaa-report/`), IndexedDB letterhead, `localStorage` signatories + transparent PNG e-signatures. Zero server uploads.

## Deterministic Guardrails
- `tests/hygiene.test.ts` — blocks pre-passcode internal names, `text-white` on `bg-qa-accent`, UTF-8 BOMs, non-CDN `xlsx` pins, raw/dynamic `xlsx` imports outside `xlsx-guard.ts`, and unguarded `/qa-tracker/preview`.
- `tests/ui-invariants.test.ts` — enforces 12px floor, portaled QA modals, `stopImmediatePropagation()` in `QaMenu`, and no `100vw` banner keyframes.
- `tests/vpaa-report.test.ts` — enforces A4 safe bounds (`45–250mm`), 8-college Page 1 fit, and e-signature draw order before labels.
- `.githooks/pre-commit` + `.github/workflows/ci.yml` — runs `gitleaks`, BOM checks, and Convex deploy reminders.

## Known Tooling Gotchas
- **Windows drive case:** Run `npm test` from an uppercase `C:/...` path; lowercase `c:` can double-load Vitest.
- **Dev QA preview:** `/qa-tracker/preview` is available automatically under `npm run dev` (`NODE_ENV === 'development'`) with synthetic fixtures and returns `404` in production.
- **SheetJS source:** `xlsx` is pinned to the official CDN tarball `https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz` (enforced by `tests/hygiene.test.ts`); npm's registry copy stops at the vulnerable 0.18.5, so never `npm i xlsx` by name. `npm audit` is at **0 vulnerabilities** (`6f9db30`) and gated in CI.
- **Workbook caps (`src/lib/xlsx-guard.ts`):** every Excel read goes through `readWorkbookGuarded` / `readFirstSheetJson` — 20 MB, 30 sheets, 50,000 rows per sheet (`sheetRows` + `!fullref`, so oversized sheets are rejected, not truncated). Check `File.size` with `assertWorkbookFileSize` before reading. 257/257 tests; browser-verified 9,877-row export parses with 0 network requests.
