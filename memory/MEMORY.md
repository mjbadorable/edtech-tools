# edtech-tools - baseline invariants

Summary of the rules and behaviours that must hold. Source: `../.claude-config/CLAUDE.md`
(BrewedOps protocol), `src/auth.ts` and `tests/auth.test.ts`.

## Process invariants (BrewedOps protocol)
1. Zero premature coding: clarify schemas and invariants before writing code.
2. Anti-overbuild: minimum viable code that passes tests.
3. Make it prove it: every claim is backed by an exit-code 0 test or build command.
4. Red-green TDD: failing tests first, then green code, then refactor.
5. Every bug gets a regression test before the fix.
6. Build loop: opensrc -> TDD -> code -> code-structure -> scanloop -> greploop -> ship -> session handoff.
7. Nothing deploys until the user says so.

## Stack
- TypeScript (ESM, `"type": "module"`), zod for validation, vitest for tests (`npm test` = `vitest run`).

## `registrationSchema` invariants (`src/auth.ts`)
- `email`: trimmed, lowercased, must be a valid email.
- `password`: min 8 chars, at least one uppercase, one lowercase, one digit.
- `confirmPassword`: must equal `password`; the error is reported on path `confirmPassword`.
- `role`: `student` | `teacher` | `admin`; defaults to `student`; anything else is rejected.
- `displayName`: trimmed, 2-50 chars.
- Missing required fields (`email`, `password`, `displayName`) produce issues on those paths.
- The spec in `tests/auth.test.ts` was written from assumed defaults and has not been confirmed by the user yet.

## Session handoff (2026-11-10)
State at end of session (all committed on `master`, tree clean):
- Build gate: `npm run build` = `tsc --noEmit` (tsconfig: strict, ESNext, Bundler resolution) - exit 0.
- Tests: `npm test` = `vitest run` - 14/14 pass, exit 0.
- scanloop `--full-history`: CLEAN (gitleaks 8.30.1 ran; semgrep and osv-scanner not installed, not applicable to that diff).
- greploop: NOT run. No diff exists vs `master` (the auth code is in the root commit). Decision: skip, and run it on the next feature branch or PR diff.
- ship preflight (`--first-deploy --no-ci`): FAIL / do not deploy. `Pushed` fails because no `origin` remote exists. Warnings: no `.github/workflows` CI, no Node pin, nothing live to compare. No deploy target is defined and nothing was deployed.
- gitleaks is installed via WinGet but not on PATH; add `%LOCALAPPDATA%\Microsoft\WinGet\Packages\Gitleaks.Gitleaks_Microsoft.Winget.Source_8wekyb3d8bbwe` to PATH before running scanloop.
- Memory policy: session memory stays in this file only. Do NOT write to the Obsidian vault for this project (user instruction).

Next steps:
1. Confirm or correct the assumed registration spec in `tests/auth.test.ts`.
2. Create a remote, add CI (`ship` skill `assets/ci.yml`), and add a `## Deploy` section to a project AGENTS.md before any deploy.
3. On the next feature branch: scanloop, then greploop, then re-run the ship preflight.

## Session handoff (2026-11-11) - grade-engine (branch `feat/grade-encoding-engine`)
- Tests: `npm test` = 27/27 pass (14 auth + 13 grade engine); `npm run typecheck` exit 0. Run from an uppercase-drive path (`C:/...`); a lowercase `c:` cwd makes vitest 5.1 load twice and fail at `describe`.
- Engine: `src/lib/grade-engine/index.ts` (Zod `rawRowSchema`, `buildClasses`, `classifyFaculty`, `computeReport`).
- Verified: data-driven single-exam rule (a class with no Prelim/Mid Term rows is Final-only and complete once Final is Submitted; no keyword rules, confirmed by user).
- Verified: university vs. college faculty dedup (cross-college teacher counted once at university level; university status uses all their classes).
- "TO BE ANNOUNCED" rows are excluded and flagged as `PLACEHOLDER_TEACHER` warnings.
- `package.json` now declares `vitest ^5.1.0` (matches lockfile install).
- scanloop: gitleaks is the only required scanner for this project (`.scanloop/config.json`; semgrep not required, user decision).

Next step: build the Grade Report web upload and summary dashboard UI.

## Session handoff (2026-11-11) - grade-report UI (branch `feat/grade-report-ui`)
- Tests: `npm test` 33/33 pass; `npm run typecheck` and `npm run build` exit 0; `/grade-report` is prerendered static.
- UI: `src/app/grade-report/page.tsx` (client component): drag-and-drop `.xlsx`/`.xls` upload, SheetJS parse in memory (first sheet only - confirmed MasterSoft spec), KPI cards, period progress bars, college table, collapsible warnings banner.
- Engine additions: `periods` progress on each summary (percentages count only classes that have that period - confirmed), `warnings[].rows`, `parseRows` (verified by a SheetJS write/read round-trip test).
- Gates: scanloop CLEAN (gitleaks only required); greploop test/build checks run with exit 0 via a bundles file; reviewer panel NOT dispatched (user decision, covered by tests/typecheck/build/scanloop).
- Not yet done: no browser walkthrough with a real MasterSoft export; PDF export (the hub describes "executive PDF reports") is not built.

Next step: try the page with a real MasterSoft export, then decide on PDF export.

## Session handoff (2026-11-11) - drill-down drawer + Heritage & Gold theme
- Tests: `npm test` 38/38 pass; `npm run typecheck` and `npm run build` exit 0; `/` and `/grade-report` prerender static.
- Drill-down (merged to master): KPI cards and college rows open `DrillDownDrawer.tsx` (status tabs, search, Esc/backdrop close); data from `listFaculty(rows, college?)` in the grade engine. Status is scoped: KPI cards use university-level status, college rows use college-level status (matches the table).
- Theme (branch `feat/heritage-gold-theme`): University Heritage & Gold. Dark-only (approved), no indigo/purple/gradients. Tokens in `globals.css` (`--background #070d18`, `--surface`, `--panel`, gold `#d97706`); Tailwind `surface`/`panel` colours; numbers use `font-mono tabular-nums`; labels are 11px uppercase mono slate. Amber is both brand gold and the Pending/Partial status colour (approved).
- Gates: scanloop CLEAN (gitleaks only required); greploop test/build checks exit 0; reviewer panel not dispatched (user decision).
- Not yet done: no browser walkthrough of the theme with a real MasterSoft export; PDF export not built.

Next step: try the dashboard with a real MasterSoft export, then decide on PDF export.

## Repo hygiene
- Secrets are never committed. scanloop (gitleaks required) runs before greploop.
- Scanner outputs (`.scanloop/*`, `.greploop/*`), `node_modules/`, `dist/`, `.claude-config/`, `.idea/` and `agentic-framework-kit/` are gitignored.
