# edtech-tools - baseline invariants

Summary of the rules and behaviours that must hold. Source: `.claude-config/CLAUDE.md.txt`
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

## Repo hygiene
- Secrets are never committed. scanloop (gitleaks required) runs before greploop.
- Scanner outputs (`.scanloop/*`, `.greploop/*`), `node_modules/`, `dist/`, `.claude-config/`, `.idea/` and `agentic-framework-kit/` are gitignored.
