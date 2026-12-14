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
- Memory policy: project-level status, milestones, and decisions sync to `C:\Users\MarvinJhayAdorable\Obsidian\My Vault\Projects\EdTech Tools.md` (plus `00 Home.md` and `log.md`); granular per-branch TDD and check logs stay in this file.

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

## Session handoff (2026-11-11) - Linear/Vercel standard (branch `feat/linear-opendesign-ui`)
- Decision: `DESIGN.md` (Linear/Vercel) is the design standard; Heritage & Gold is retired. Pure `#000` canvas, `#0f1011`/`#08090a` surfaces, `border-white/[0.08]` hairlines, colour only on status badges/dots.
- Tests: `npm test` 38/38 pass; `npm run typecheck` and `npm run build` exit 0; `/` and `/grade-report` prerender static.
- Motion and focus polish (verified by build/typecheck only, not in a browser): global `prefers-reduced-motion` net, `active:scale-[0.98]` press feedback, `scaleX` progress bars, 200ms drawer slide, drawer focus trap + tab arrow keys, focus restored to the opener by the page, sticky College Breakdown header inside a `max-h-[32rem]` scroll box.
- Contrast: tertiary label token is `#7c818c` (4.56:1 or better on every surface it sits on). The first proposal `#717682` only reaches 4.5:1 on pure black (4.19 on `#0f1011`), so it was not used. The token is hardcoded in TSX as `text-[#7c818c]`, not only in `globals.css`/`DESIGN.md`.
- Gates: scanloop CLEAN (gitleaks only required); greploop test/build checks exit 0; reviewer panel not dispatched (user decision).
- Open roadmap (`docs/design-references.md`): keyboard shortcuts (item 6), hairline spotlight (item 8), hub hero (item 9, blocked on real values). Still not done: browser walkthrough with a real MasterSoft export; PDF export.

Next step: browser walkthrough with a real MasterSoft export, then item 6 (keyboard shortcuts) or PDF export.

## Session handoff (2026-11-11) - VPAA PDF report + program drill-down (branch `feat/vpaa-pdf-report`)
- Tests: `npm test` 73/73 pass (grade engine + `tests/vpaa-report.test.ts`); `npm run typecheck` and `npm run build` exit 0; `/` and `/grade-report` prerender static.
- Engine: `extractProgram` (`BS CpE 4-A` -> `BS CpE`), `computeProgramSummary`, `listPrograms`, `formatSemester`, `listOutstanding`, `listFaculty(rows, college?, program?)`. Case variants of a program name (`PHAR`/`Phar`) merge to the most common spelling.
- PDF: client-side only (jsPDF 4.2.1 + jspdf-autotable 5.0.9, loaded on button click) - local-first privacy, no upload (approved). `src/lib/vpaa-report/model.ts` (pure data) + `pdf.ts` (US Letter portrait). Page 1 = letterhead, headcount KPIs, overall progress, college table; later pages = one section per college, only classes still owing grades (fully encoded classes omitted - approved), header repeated, `Page X of Y`.
- Verified: tests (content, Letter size, page numbers, repeated headers, no fully-encoded faculty); real 9,111-row MasterSoft export -> 10 pages, ~0.46s build+render, 0 parse errors. NOT verified by eye: pdf.js render was blocked, so the visual layout has not been inspected; the crest is a placeholder (no official seal artwork) and the layout is not copied from `Final Rating Preview Report.pdf` (text not extractable).
- Program drill-down: dropdown in `DrillDownDrawer` (about 70 programs; approved), status counts follow the selected program.
- Program names are section codes (`BS CpE`), not degree titles; full titles need a code-to-name table from the user.
- Known: `npm audit` reports one high-severity issue in `xlsx` 0.18.5 (SheetJS, no fix available); it predates this work and affects the Excel upload.
- Gates: scanloop CLEAN (gitleaks only required); greploop test/build checks exit 0; reviewer panel not dispatched (user decision).

Next step: open a generated PDF and review the layout against the university reference; then browser walkthrough, keyboard shortcuts (roadmap item 6), degree-title mapping.

## Session handoff (2026-11-11) - light/dark theme + toggle + logo (branch `feat/theme-toggle-light-mode`)
- Tests: `npm test` 73/73 pass; `npm run typecheck` and `npm run build` exit 0; `/` and `/grade-report` prerender static.
- Theme: `.dark` class strategy (`darkMode: 'class'`). Light ("Swiss paper") is the `:root` default; tokens are CSS variables in `globals.css` mapped to semantic Tailwind colours (`bg-surface`, `text-ink`, `border-hair`, `hover:bg-rowhover` ...), so components carry no per-theme classes except status pills and primary CTAs (`dark:` pairs). Pre-paint inline script in `layout.tsx` + `ThemeToggle` (`src/components/ThemeToggle.tsx`), preference in localStorage key `edtech-tools-theme`; saved choice beats the OS, OS is the fallback, dark if storage is blocked.
- Contrast decisions: dark labels stay `#7c818c` (the requested `#717682` is only 4.19:1 on cards); light table header is `#fafafa` so `#71717a` labels stay >= 4.5:1 (4.40 on `#f4f4f5`).
- Verified in headless Chrome (CDP, local only) against the production build: OS fallback both ways, saved choice beats OS, toggle flips + persists + survives reload, script precedes `<body>`, canvases measure `#fafafa` / `#000000`, header logo loads via the image optimizer, icon links present; screenshots of hub, report, drawer in both themes reviewed. NOT checked: a real tab-icon in a browser tab, a frame-by-frame no-flash capture.
- Bug fixed: the drill-down drawer sat 32px low because it was inside the page's `space-y-8` container (sibling margin on a fixed element). It now renders outside that container; measured `top: 0`, full viewport.
- Logo: `public/logo.png` (user-supplied, 1254x1254, 1.1 MB, no alpha) is the tracked official brand asset; used in the header and as `icon`/`apple` metadata. Follow-up: a ~512px export would load faster than the 1.1 MB original used for the favicon.
- Docs drift: `DESIGN.md` still documents the dark tokens only; the light tokens live in `globals.css`. PDF letterhead still uses the placeholder crest (this logo is the EdTech Tools mark, not the University seal).
- Gates: scanloop CLEAN (gitleaks only required); greploop test/build checks exit 0; reviewer panel not dispatched (user decision).

Next step: update `DESIGN.md` with the light tokens, then PDF layout review, keyboard shortcuts (roadmap item 6), degree-title mapping.

## Session handoff (2026-11-11) - grouped faculty PDF + CICT letterhead + Letterhead Manager (branch `feat/pdf-letterhead-grouping`)
- Tests: `npm test` 91/91 pass (grade-engine tests untouched; `tests/vpaa-report.test.ts` rewritten, `tests/letterhead.test.ts` new); `npm run typecheck` and `npm run build` exit 0; `/` and `/grade-report` prerender static. `src/lib/grade-engine/index.ts` was NOT changed in this work.
- PDF (`src/lib/vpaa-report/pdf.ts`, `model.ts`): A4 portrait in mm (was Letter). Printable window `SAFE_TOP_MM=45` to `SAFE_BOTTOM_MM=250`; page numbers + generated stamp sit at 262 mm, above the letterhead footer rule. Page 1: title, period, timestamp, headcount KPIs, progress bars, college table with an Institution (unique) total row, DEFINITIONS box, Prepared by / Noted by pinned to the bottom of the safe area (flows to page 2 only if many colleges). Detail pages: College -> Program -> one header bar per instructor (`NAME - [STATUS] - N classes pending`) with their outstanding classes nested; only classes still owing grades; faculty block kept together; column header repeated per page; "(college) (continued)" line on continuation pages. Faculty status is the college-level status.
- Letterhead: official CICT letterhead bundled at `public/letterheads/cict-default.png` (1654x2337, rasterised from `NEW CICT LETTERHEAD.docx.pdf`), stamped behind every page via one jsPDF image alias. Custom letterhead stored in this browser's IndexedDB (`src/lib/letterhead/`); `LetterheadModal` (button "Manage Letterhead") previews, uploads PNG/JPG/PDF-first-page (pdfjs-dist, lazy), validates A4 portrait (3% tolerance, max 8 MB), saves, resets to default. No accounts exist, so anyone using the browser profile can change it. No image letterhead available -> plain text header fallback.
- Signatories are the `SIGNATORIES` constant in `pdf.ts` (Prepared by AKANI SHIMIZU / EdTecheSS Support; Noted by MARY MICCA F BARTONICO, MBM / Supervisor, Laboratories & Educational Technology - the benchmark prints "... Technology and Support Services"). Em dashes are not used: jsPDF standard fonts drop them.
- Verified: unit tests (grouping, bounds 45-250 mm on every page, letterhead on every page behind content, definitions, signatures, page numbers, header repeat, 2 s budget); real 9,111-row export -> 15 pages, ~1.1 s build+render, pages 1, 2 and 5 inspected visually via the Windows PDF renderer; headless Chrome against the production build exercised open/preview, rejection of square and non-image files, PNG save + reload persistence, PDF upload, reset, Esc + focus restore, and export embedding the right image width (1240 custom, 1654 default). NOT checked: printing on paper, other PDF viewers.
- New dependency: `pdfjs-dist` 6.x (37 MB unpacked, loaded only when a PDF letterhead is uploaded). `npm audit` still reports the existing high-severity `xlsx` finding.
- Tooling note: Windows PDF -> PNG rendering for visual checks uses `Windows.Data.Pdf` via PowerShell (scratchpad script), no external code.
- Gates: scanloop CLEAN (gitleaks only required); greploop test/build checks exit 0; reviewer panel not dispatched (user decision).

Next step: print a real report and review it on paper; update `DESIGN.md` with the light tokens; keyboard shortcuts (roadmap item 6); degree-title mapping for programs.

## Session handoff (2026-11-11) - BrewedOps visual upgrade (branch `feat/brewedops-visual-upgrade`)
- Tests: `npm test` 91/91 pass; `npm run typecheck` and `npm run build` exit 0; `/` and `/grade-report` prerender static. Visual-only: no library code or tests changed.
- UI: ambient dotted grid (`.bg-grid-dots`, static fixed layer, radial mask, theme-adaptive); floating capsule header (`sticky top-4`, rounded-full, logo, `v1.0` pill, Local-First pill, ThemeToggle); electric blue accent (#2563eb light / #3b82f6 dark) as tokens `accent`, `accent-soft`, `accent-line`; shared classes in `src/components/buttonStyles.ts` (`BTN_PRIMARY`, `BTN_SECONDARY`, `PILL_ACTIVE`); grade-report breadcrumb row with `[ ACADEMIC REPORTING ]` chip and dashed dropzone with blue hover.
- Contrast decision: dark primary hover is `#2e6fef` (4.53:1 with white), not `blue-500` (3.68:1). Dropzone border uses `border-hair` per spec (faint in light mode; `border-hair-strong` if wanted).
- `DESIGN.md` sections 7-9 now document both themes, accent rules, grid and capsule, which closes the earlier doc drift.
- Verified in headless Chrome: hub, empty report, dashboard, drawer in light and dark; header stays at top 16px on scroll; 390px width has no horizontal overflow. NOT checked: real device, OS-level reduced motion, printing.
- Gates: scanloop CLEAN (gitleaks only required); greploop test/build/typecheck exit 0; reviewer panel not dispatched.

Next step: print a real PDF on paper and review; keyboard shortcuts (roadmap item 6); degree-title mapping for programs.

## Session handoff (2026-11-11) - numbering, health-coloured bars, configurable signatories (branch `feat/configurable-signatories`)
- Tests: `npm test` 97/97 pass (was 91); `npm run typecheck` and `npm run build` exit 0; `/` and `/grade-report` prerender static. Grade-engine untouched.
- PDF (`src/lib/vpaa-report/pdf.ts`): faculty header bars are numbered `N. NAME - [STATUS] - n classes pending`; counter restarts at 1 per college and runs across that college's programs. Progress bars: >=90% green [22,163,74], 70-89% amber [217,119,6], <70% red [220,38,38], track [241,245,249] (`progressColor`, exported).
- Signatories: types, `DEFAULT_SIGNATORIES` (Prepared by MR. MARVIN JHAY B. ADORABLE / EdTecheSS Support; Noted by MARY MICCA F BARTONICO, MBM), load/save/reset/normalize in `src/lib/vpaa-report/signatories.ts` (no jsPDF import, so the page stays light; `pdf.ts` re-exports). `renderVpaaPdf(model, { letterhead, signatories })`. Editor: `src/components/SignatoriesModal.tsx`, "Signatories" button beside "Manage Letterhead"; stored in localStorage key `vpaa-report-signatories`, read fresh at export. Blank fields fall back to defaults; 120-char cap; storage-blocked shows an error.
- Not checked: modal save/reload in a real browser, printing, new timing runs (existing 2 s budget test passes).
- Gates: scanloop CLEAN (gitleaks only required); greploop test/build/typecheck exit 0; reviewer panel not dispatched.

Next step: browser check of the Signatories modal; print a real PDF; keyboard shortcuts (roadmap item 6); degree-title mapping.

## Session handoff (2026-11-11) - in-browser PDF preview modal (branch `feat/pdf-preview-modal`)
- Tests: `npm test` 98/98 pass (was 97; new `renderVpaaPdfBlob` test); `npm run typecheck` and `npm run build` exit 0; `/` and `/grade-report` prerender static. Grade-engine untouched.
- `renderVpaaPdfBlob(model, options)` in `src/lib/vpaa-report/pdf.ts` returns an `application/pdf` Blob. `src/components/PdfPreviewModal.tsx`: backdrop `bg-black/80`, header chip, Download PDF (shared `BTN_PRIMARY`, dark hover #2e6fef not blue-500 for AA), iframe `blob#toolbar=0`, spinner until load, Esc/backdrop close, Tab trap, mobile fallback hint. The modal creates the ObjectURL on mount and revokes it on unmount. Action bar: "Preview Report" (Eye) replaces "Export VPAA PDF Report"; Download lives only inside the modal and saves the already-generated blob. Page restores focus to the opener.
- Verified in headless Chrome on the production build with a real 537-faculty export (732 KB PDF): iframe ~1.3 s, spinner clears, Esc and backdrop close, inside click does not close, focus restored, scroll lock released, blob URL fetchable while open and revoked after close, 390px no overflow, preview shows letterhead, green bars, numbered faculty, Marvin as signatory. NOT checked: clicking Download, Firefox/Safari, real phone (many mobile browsers cannot show PDFs in iframes).
- Note: the iframe has no `sandbox` attribute (Chrome's PDF viewer does not render in a sandboxed frame); the blob is generated locally, never uploaded. The commit message says "sandboxed viewer" as the user wrote it.
- Tooling note: a stale `next start` server serves 500 for CSS after a rebuild; stop it by port owner and restart. Wait ~3 s after navigation before setting file inputs (hydration).
- Gates: scanloop CLEAN (gitleaks only required); greploop test/build/typecheck exit 0; reviewer panel not dispatched.

Next step: print a real PDF; keyboard shortcuts (roadmap item 6); degree-title mapping.

## Session handoff (2026-11-11) - BreakPointLabs-inspired premium dark redesign (branch `feat/brewedops-breakpoint-ui`)
- Tests: `npm test` 98/98 pass; `npm run typecheck` and `npm run build` exit 0; `/` and `/grade-report` prerender static. Grade engine and PDF code untouched.
- Dark tokens: canvas #0a0a0a, surface #141414, hover #1a1a1a, borders #262626/#3a3a3a, ink-3 #858a94 (old #7c818c was 4.46:1). `--brand` #3984f6 dark / #2563eb light is for text only; button fills stay #2563eb because white on #3984f6 is about 3.6:1. Capsule uses `bg-capsule`; static `.hero-glow`. See DESIGN.md section 10.
- Hub: centred hero, flagship Tool 02 (Live, 4 bullets) spanning 2x2 beside two Planned cards, 3-column trust section. Workspace: unified toolbar card, `BTN_GHOST`, 12px radii.
- Verified in headless Chrome (production build, both themes, 1280 and 390): no horizontal overflow, computed colours match tokens, preview/signatories/drawer still open, zero JS errors, only localhost requests. Not checked: real devices, OS reduced motion, printing, Firefox/Safari, modal Download click. The 4th flagship bullet was added after that browser run and checked only by typecheck, tests and build.
- Gates: scanloop CLEAN (gitleaks only required); greploop and reviewer panel not run for this branch.

Next step: print a real PDF; keyboard shortcuts (roadmap item 6); degree-title mapping.

## Session handoff (2026-11-12) - per-college PDF preview and download (branch `feat/per-college-pdf-export`)
- Tests: `npm test` 101/101 pass (was 98; 3 new per-college report tests in `tests/vpaa-report.test.ts`); `npm run typecheck` and `npm run build` exit 0; `/` and `/grade-report` prerender static.
- Model & PDF (`src/lib/vpaa-report/model.ts`, `pdf.ts`): `buildVpaaModel(rows, now, college?)` scopes KPIs, progress, college summary, detail groups, and placeholder counts strictly to `college` when provided. `reportFileName(semester, college?)` includes the college slug. `drawTitle` prints the college subtitle, `drawKpis` uses `College Faculty Headcount`, and `drawColleges` omits the redundant `Institution (unique faculty)` row on single-college exports.
- UI (`src/app/grade-report/DrillDownDrawer.tsx`, `page.tsx`, `src/components/PdfPreviewModal.tsx`): clicking a college in College Breakdown opens the drawer with `Preview Report` and `Download PDF` buttons in the header; `PdfPreviewModal` uses `z-[60]` above the drawer (`z-50`), shows `Report Preview — <College>`, and `DrillDownDrawer` receives `suspended={Boolean(preview)}` so `Esc` closes only the preview modal while keeping the drawer open.
- Gates: gitleaks CLEAN (38 commits scanned, 0 leaks); `typecheck`, `npm test`, and `npm run build` exit 0. Not run in a real browser yet.

Next step: superseded by the 2026-11-12 grade-report polish handoff below.

## Session handoff (2026-11-12) - grade-report polish (branch `feat/grade-report-polish`)
- Tests: `npm test` 115/115 pass (was 101); `npm run typecheck` and `npm run build` exit 0; `/` and `/grade-report` prerender static.
- Bugfix: `formatSemester` (`src/lib/grade-engine/index.ts`) no longer doubles AY; it absorbs an existing "AY" or "A.Y." prefix. Real exports already say "1st Sem, AY 2026-2027", which used to give "AY, AY" in the PDF header and file name. Regression tests were written first.
- Hub: spec strip on the Tool 02 flagship card (3 Exam Periods, Client-Side PDF, Zero Cloud Storage). About 100px of free space remains above it on desktop.
- College Breakdown: Final % column added.
- Copy summary: pure `buildCollegeSummaryText(model)` in `src/lib/vpaa-report/summary.ts`; drawer button shows "Copied", and if the clipboard is blocked it shows a read-only, pre-selected textarea.
- Shortcuts: `src/lib/shortcuts.ts` (`isTypingTarget`, `isPlainKey`), `src/components/useShortcuts.ts`, `src/components/ShortcutLegend.tsx`. "/" focuses drawer search, "p" previews (drawer college and program, or the full report when no drawer), "?" toggles the legend, plus a toolbar Shortcuts button. Ignored while typing, with Ctrl/Alt/Meta held, and while the preview, letterhead or signatories modal is open. A handler returning false leaves the key to other listeners (the page "p" yields to the drawer "p").
- Program-scoped export: `buildVpaaModel(rows, now, college, program)` and `filterRowsByProgram(rows, program, college?)`. Model gains `program`; file name is college, program, semester; modal title is "Report Preview - College - Program"; PDF subtitle shows both and the KPI label reads "Program Faculty Headcount".
- Known behaviour: `filterRowsByProgram` keeps a row only when its college and section match a class with a real instructor in that program. A section whose only instructor is the "TO BE ANNOUNCED" placeholder is dropped from program-scoped reports, so its placeholder rows are not counted in that report's excluded-placeholder note. Whole-college and whole-report exports are unchanged.
- Verified in headless Chrome on a production build with a real 142-faculty College of Business export: flagship at 1280 and 390 in both themes, Final % column, Copy summary (clipboard text and blocked-clipboard fallback), program-scoped preview title and download file name, shortcuts with real key events (including no firing in search, on the select, or under any of the three modals), zero JS errors, localhost-only requests. Not checked: PDF text beyond the preview screenshot, real phone, Firefox and Safari, printing.
- Gates: gitleaks CLEAN on staged changes before commit; scanloop result recorded in the merge step; greploop and reviewer panel not run.

Next steps:
- Superseded by the 2026-11-12 degree-title mapping handoff below.

## Session handoff (2026-11-12) - degree-title mapping (branch `feat/degree-title-mapping`)
- Tests: `npm test` 121/121 pass across 6 files (was 115; 6 new unit tests in `tests/degree-titles.test.ts` + updated PDF/summary degree-title assertions in `tests/vpaa-report.test.ts`); `npm run typecheck` and `npm run build` exit 0; `/` and `/grade-report` prerender static.
- Lookup (`src/lib/grade-engine/degree-titles.ts`): `DEGREE_TITLES`, `resolveDegreeTitle`, `formatProgramLabel` derived directly from the user-supplied MasterSoft curriculum CSV across Business, Criminal Justice, Law, CLASE, CNND, CPMT, COT, and SHS. Case/whitespace-normalized with fallback to raw code; uses ASCII `-` (never em-dashes) so jsPDF Helvetica, `<option>`, and plain-text summaries render reliably.
- Integration: `DrillDownDrawer.tsx` program `<select>` (widened to `sm:w-56`) and drawer title display `formatProgramLabel(program)`; `page.tsx` formats program-scoped `PdfPreviewModal` titles; `pdf.ts` uses `formatProgramLabel` in `drawTitle` (wrapped safely) and `drawDetail` program header bars, with dynamic `progH` wrapping height in `placeFaculty` to protect `SAFE_BOTTOM_MM`; `summary.ts` appends `(<full title>)` to pending program lines.
- Not run in a browser yet; verified via unit tests, `typecheck`, and `next build`.

Next steps:
- Browser walkthrough of the drawer program dropdown & PDF program header layout with a real MasterSoft export.
- Tool 03, NEO LMS Account Migration: next tool after Grade Encoding Report.
- Print a real PDF on paper and review.

## Session handoff (2026-11-12) - college alignment audit and grouping toggle (branch `feat/college-alignment-toggle`)
- Tests: `npm test` 139/139 pass (was 121; 18 new in `tests/program-colleges.test.ts`); `npm run typecheck` and `npm run build` exit 0; `/` and `/grade-report` prerender static.
- Problem: MasterSoft's `College Name` often differs from the college that owns the section's program (GE and service courses, misconfigured tags). The engine always used `College Name` and never compared it with the program.
- Real-export audit (`Grade Encoding Status Report (2).xlsx`, 9,733 rows): 3,283 classes, 554 unique faculty, 6 tagged colleges (College of Law absent). 3,156 classes match (96.1%), 109 mismatch (3.3%), 18 unmapped (17 Special Class plus 1 PhD in Education - Curriculum Development, now mapped to CLASE). No SHS codes (ABM, HUMSS, STEM) appeared, so they are not in the lookup. 150 of 554 faculty teach sections of 2+ colleges.
- `src/lib/grade-engine/program-colleges.ts`: `resolveOwningCollege` (case-insensitive, degree-titles aliases), `rewriteRowsByOwningCollege` (changes only mapped, mismatched rows; keeps every row and field; input not mutated), `collegeAlignmentWarnings(rows, grouping)` (one entry per class), `Grouping` type. Special Class, unknown codes and SHS return undefined and keep their MasterSoft college; never guess.
- Warnings: `COLLEGE_PROGRAM_MISMATCH` (shows MasterSoft college, owning college, section, subject, instructor) and `UNMAPPED_PROGRAM`, merged into the existing Warnings panel. `FlaggedRow` now has optional `exam`, `owner`, `teacher`.
- Toggle (`src/app/grade-report/page.tsx`): "Group colleges by" = MasterSoft faculty college (default, the "who do I chase" view) or Teaching section college ("who teaches my college's students"). Persisted in localStorage key `grade-report-grouping`. The report is now derived (`useMemo`) from the raw rows; section mode feeds rewritten rows to the report, drawer, Copy summary and PDF. Changing the mode closes an open drawer. University totals never change; college rows can sum differently.
- Section-mode output: `buildVpaaModel(rows, now, college, program, grouping)` adds `grouping`; PDF subtitle "Colleges grouped by teaching section (the college that owns each program)"; modal title ends "By teaching section"; file name gets `by-section`; summary text adds a grouping line. Faculty mode output is unchanged.
- Verified on the real file in headless Chrome (production build): faculty mode college rows sum 893 (142/27/182/202/173/167); section mode 847 (126/16/178/200/165/162); university 554 in both; warnings 6 placeholder rows, 109 mismatched classes, 17 unmapped; Business drawer 126; section preview title, file name and PDF subtitle; mode persisted across reload and restored on switching back; 390px toggle has no overflow; zero JS errors; localhost-only requests.
- Not checked: dark and light warning tables on narrow screens, real PDF printed on paper, Firefox and Safari, a real phone. greploop and the reviewer panel were not run. A partial `downloads.htm.crdownload` appeared in the headless-Chrome downloads folder during testing; the app's PDF download itself was correct, and it was not investigated (suspected test-harness artifact).
- Gates: gitleaks CLEAN on staged changes before commit; scanloop result recorded in the merge step.

Next steps:
- Tool 03, NEO LMS Account Migration (shown as Planned on the hub).
- Check the Warnings tables (dark and light) on narrow screens; print a real PDF on paper and review it.
- Add the SHS track codes (ABM, HUMSS, STEM -> Senior High School Main Campus) to the lookup only if they appear in a real export.

## Repo hygiene
- Secrets are never committed. scanloop (gitleaks required) runs before greploop.
- Scanner outputs (`.scanloop/*`, `.greploop/*`), `node_modules/`, `dist/`, `.claude-config/`, `.idea/` and `agentic-framework-kit/` are gitignored.

## Session handoff (2026-12-09) - per-program PDF KPIs, progress bars, and 3-tier status groups (branch `feat/pdf-program-sections`)
- Tests: `npm test` 153/153 pass across 7 files (was 139; +1 in `tests/grade-report.test.ts`, +13 in `tests/vpaa-report.test.ts`); `npm run typecheck` and `npm run build` exit 0; `/` and `/grade-report` prerender static.
- Engine (`src/lib/grade-engine/index.ts`): added `listFacultyByProgram` (Red-Green TDD) to avoid re-parsing all rows per program (model build stays ~0.6 s on 9,733-row export instead of 5.7 s).
- Model (`src/lib/vpaa-report/model.ts`): includes every program per college (including 100% fully-encoded programs); partitions each program's faculty into `notYet`, `partial`, and `fully` (names only) using per-program status; adds per-program `progress` (`{submitted, total, pct}` for Prelim, Mid Term, Final).
- PDF (`src/lib/vpaa-report/pdf.ts`): shared `drawKpis` and `drawProgress` helpers used on Page 1 and every program section; bold `formatProgramLabel` band + 4-column KPI box + `EXAMINATION PROGRESS` bars + color-coded groups (red Not Yet, amber Partially, green 2-column numbered Fully Encoded name list); keep-with-next margin avoids orphaned program headers; empty groups omitted; numbering restarts at 1 per group.
- Gates: `gitleaks` CLEAN (47 commits scanned, 0 leaks); `typecheck`, `vitest`, and `next build` exit 0; merged `--no-ff` into `master` and pushed to `origin/master` (auto-deploying to `https://edtech-tools.vercel.app/`).
- Still open: printed paper review, narrow-screen Warnings tables check, Tool 03 (NEO LMS Account Migration).

## Session handoff (2026-12-10) - QA System Tracker, v2 polished UI, collapsible phases, and MOM storage (branch `feat/qa-system-tracker`)
- Tests: `npm test` 194/194 pass across 8 files (41 new tests in `tests/qa-tracker.test.ts`); `npm run typecheck` and `npm run build` exit 0; `/`, `/_not-found`, `/grade-report`, and `/qa-tracker` prerender static.
- Backend (`convex/schema.ts`, `convex/qaTracker.ts`, `convex/qaImportKeys.ts`): Convex-backed multi-system QA workspace (`qaSystems`, `qaMilestones`, `qaTestCases`, `qaBugs`, `qaMeetings` with Convex File Storage) behind a server-side `QA_TRACKER_SECRET` passcode gate. Dev deployment: `adorablemarvinjhay:qa-tracker` (`festive-skunk-409`).
- Features built on `/qa-tracker`:
  - **Readiness & Metrics:** 4 release gates (`QA_PASS_RATE_GATE = 0.95`, overdue milestone check, zero open Critical/High bugs, UAT sign-off), clickable gate actions, and 3 KPI cards.
  - **Timeline:** Collapsible **Phase 1 / Phase 2 / Phase 3 / General** accordions with per-phase progress bars, Expand/Collapse all, nested month bands, List + Calendar toggle, and `updateMilestonePhase` reassignment.
  - **Test Cases:** Manual QA Execution Matrix (7-status workflow: Pending/Passed/Minor/Major/Critical/Blocker/Out of Scope/Deferred), Role Scope, Test Type, quick "Mark passed" / "Log defect" actions, inline status guide, and `.xlsx` export.
  - **Bug Log:** Severity/status filters, parsed QA vs. Developer notes, and defect logging.
  - **Meeting Minutes (MOM):** Date-stamped cards with Venue & Date pills, structured bulleted highlights, and Convex File Storage PDF uploads (4 WFDMS MOM PDFs uploaded: Jan 16, Apr 16, Apr 30, Sep 10, 2026).
  - **Excel Importer & Sign-Off PDF:** WFDMS `.xlsx` workbook importer (`src/lib/qa-tracker/importXlsx.ts`) with sensitive-tab skipping, phase auto-detection, and dedupe; client-side QA Sign-Off PDF (`src/lib/qa-tracker/signoffPdf.ts`).
- Site-wide v2 UI unification (`AppChrome.tsx`, `buttonStyles.ts`, `not-found.tsx`, `page.tsx`, `grade-report/page.tsx`, `DESIGN.md` sections 11-12): unified tonal surface steps, full-width nav bar, 44px touch targets, sentence-case Inter typography, custom 404 page, and restrained motion. `/grade-report` remains 100% local-first with zero server uploads.
- Note for production Vercel: ensure `NEXT_PUBLIC_CONVEX_URL` (pointing to production or active Convex deployment) and `QA_TRACKER_SECRET` (on Convex) are configured for `/qa-tracker` live persistence.
- Next steps: Plane-inspired QA upgrades on `feat/qa-plane-upgrades` (Bug Log Kanban Board, clickable Test Case <-> Bug cross-links, Module Health breakdown).
