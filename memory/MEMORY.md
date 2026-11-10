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

## Repo hygiene
- Secrets are never committed. scanloop (gitleaks required) runs before greploop.
- Scanner outputs (`.scanloop/*`, `.greploop/*`), `node_modules/`, `dist/`, `.claude-config/`, `.idea/` and `agentic-framework-kit/` are gitignored.
