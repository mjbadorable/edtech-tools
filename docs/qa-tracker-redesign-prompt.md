# Prompt: implement the QA System Tracker redesign (v2 "polished", dark + light)

Paste everything below the line into Claude Code (in Antigravity's terminal, from the root of the `edtech-tools` project).

---

You are redesigning the **QA System Tracker** page of the EdTech Tools app (Next.js App Router + React + Tailwind 3, `darkMode: 'class'`, data in Convex behind a personal passcode). The visual reference is the "v2 — polished" artboard in this design canvas: https://claude.ai/artifact/5yQXBVXHPetePudKbuU17j. Follow this spec exactly. It is a **UI-only** change: do not change Convex schemas, queries, mutations, the passcode/lock flow, Excel import parsing, JSON export, or the QA Sign-Off PDF generator. Rewire the existing handlers into the new layout.

## 0. Before you start

1. Find the QA tracker route and its components (search for "QA System Tracker", "Bug Log", "Meeting Minutes", "Test Cases"). Read them fully and list every existing handler (add/delete/update milestone, test case, defect, minutes; import Excel; copy summary; JSON; sign-off PDF; lock; new system; switch system; change phase; delete system).
2. Read `DESIGN.md`, `src/app/globals.css`, `tailwind.config.ts`, `src/components/buttonStyles.ts`, `src/components/ThemeToggle.tsx`. Theme switching already exists (`.dark` on `<html>`, key `edtech-tools-theme`). **Reuse it**, don't build a second theme system.
3. Create a branch, `feat/qa-tracker-redesign`. Commit in small steps (tokens → layout → each tab → motion → tests).

## 1. Design rules (non-negotiable)

These come from three skills: tasteskill house rules, Emil Kowalski's design engineering, and UI/UX Pro Max.

- **One typeface:** Inter (already the system stack is fine; add Inter via `next/font` if not loaded). **No monospace** anywhere except real code. Use `tabular-nums` for all numbers.
- **No tiny uppercase letter-spaced labels.** Labels are sentence case, 13–15px.
- **No 1px outlined cards or boxes.** Separate surfaces with background tone steps (surface-1 → surface-2 → surface-3). Hairlines are allowed only between table rows, if at all.
- **No gradients, no glows, no glass/backdrop-blur, no floating pill nav, no emoji, no index numbering (01, 02…).**
- Shadows only on things that truly float (the Share menu).
- **One shape language:** every button, chip, input, segmented control and status pill is fully rounded (`rounded-full`). Panels are `rounded-[20px]`, inner tiles and notes `rounded-[14px]`/`rounded-xl`.
- **Touch targets ≥ 44px** for primary controls; chips and row controls ≥ 40px.
- Text contrast ≥ 4.5:1 in both themes. Visible `:focus-visible` ring (2px, offset 2px, link colour) on everything interactive. Icon-only buttons get `aria-label`.
- Icons: `lucide-react` (already a dependency), stroke 2.

## 2. Tokens

Add these CSS variables to `globals.css` (`:root` = light, `.dark` = dark) and expose them in `tailwind.config.ts` under `theme.extend.colors` with a `qa-` prefix (e.g. `bg-qa-s1`, `text-qa-ink`). Keep the existing tokens untouched for other pages.

| Token | Dark | Light | Use |
|---|---|---|---|
| `--qa-bg` | `#0a0a0a` | `#f7f7f5` | page canvas; also text on inverted (active) chips |
| `--qa-bar` | `#111111` | `#ffffff` | top bar |
| `--qa-s1` | `#121212` | `#ffffff` | panels, cards, table container |
| `--qa-s2` | `#181818` | `#f4f4f5` | tiles inside panels, month group bands, notes |
| `--qa-s3` | `#1a1a1a` | `#ececee` | secondary buttons, inputs, idle chips |
| `--qa-s3b` | `#1f1f1f` | `#ececee` | neutral status pill bg, tertiary buttons |
| `--qa-hov` | `#262626` | `#e2e2e6` | hover for s3 controls |
| `--qa-rowh` | `#161616` | `#f7f7f8` | table row hover |
| `--qa-track` | `#232323` | `#e4e4e7` | progress tracks, future phases |
| `--qa-seg` | `#2e2e2e` | `#ffffff` | selected item inside a small segmented control |
| `--qa-menu` | `#1c1c1c` | `#ffffff` | dropdown menu surface |
| `--qa-shadow` | `rgba(0,0,0,.6)` | `rgba(15,15,20,.14)` | menu shadow `0 20px 48px` |
| `--qa-ink` | `#f5f5f5` | `#09090b` | headings, primary text; also bg of active chips/tab |
| `--qa-ink2` | `#d4d4d8` | `#3f3f46` | strong secondary text |
| `--qa-ink3` | `#a1a1aa` | `#52525b` | body/secondary text |
| `--qa-ink4` | `#8a8a93` | `#71717a` | placeholders, future phase labels |
| `--qa-link` | `#60a5fa` | `#2563eb` | links, current phase bar, focus ring |
| `--qa-blue-t` / `--qa-blue-b` | `#93c5fd` / `#0f1f3d` | `#1d4ed8` / `#dbeafe` | "In progress" pill, "QA:" note label |
| `--qa-green-t` / `--qa-green-b` | `#6ee7b7` / `#06281d` | `#047857` / `#d1fae5` | Done / Closed / Passed, gate met |
| `--qa-red-t` / `--qa-red-b` | `#fda4af` / `#3a0d16` | `#be123c` / `#ffe4e6` | Open / Blocked / Overdue, gate failed |
| `--qa-violet-t` / `--qa-violet-b` | `#c4b5fd` / `#1f1638` | `#6d28d9` / `#ede9fe` | Retest |
| `--qa-amber-t` | `#fcd34d` | `#b45309` | severity text |

Fixed in both themes: primary fill `#2563eb` (hover `#1d4ed8`, text white), status dots/bars `#10b981` green, `#3b82f6` blue, `#f43f5e` rose, `#71717a` neutral; test-result dots: Pending `#71717a`, Passed `#10b981`, Minor `#eab308`, Major `#f97316`, Critical `#ef4444`, Blocker `#e11d48`, Out of scope `ink3`, Deferred `#818cf8`.

Motion tokens (CSS): `--ease-out: cubic-bezier(.23,1,.32,1)`, `--ease-in-out: cubic-bezier(.77,0,.175,1)`.

Create shared class strings in `src/components/qa/styles.ts` (like `buttonStyles.ts`): `QA_BTN_PRIMARY`, `QA_BTN_SECONDARY`, `QA_BTN_ICON`, `QA_CHIP(active)`, `QA_STATUS_PILL(status)`, `QA_PANEL`, `QA_TILE`, `QA_INPUT`.

## 3. Layout (top to bottom), max-width 1240px, side padding 24px, section gap 40px

1. **Top bar** (`bg-qa-bar`, 60px tall, full width, no border): "EdTech Tools" wordmark (16px bold); nav links "Grade report", "QA tracker" (current = `bg-qa-s3b` pill, `aria-current="page"`); right side: green dot + "Saved to Convex" (show "Saving…" / "Offline" from the real sync state if available), then the existing ThemeToggle restyled as a 44px round `bg-qa-s3` button.
2. **Title row** (flex-wrap, bottom aligned):
   - Left: breadcrumb `QA tracker › {system code}`; **H1 = full system name** (`clamp(26px,3.2vw,40px)`, bold, tracking −0.03em, leading 1.05); beside it a "Switch system ▾" round button (opens the existing system switcher, with "New system" inside it); one sentence below: "Owned by {owner}. Currently in {phase}, next up is {next phase}."
   - Right: `Import Excel` (secondary) · `Share ▾` (secondary, opens menu) · `QA sign-off PDF` (primary) · Lock (icon button) · `⋯` (icon button: Rename, Archive, **Delete system** in red with a confirm dialog). The old standalone trash icon next to the phase dropdown is removed.
   - **Share menu** (`role="menu"`, `bg-qa-menu`, radius 14px, shadow): three items, each a title plus one line of help: "Copy status summary / Ready to paste into email or chat", "Export test cases / Excel file for developers and testers", "Download backup / All data for this system as JSON". Close on Escape, outside click, and selection; return focus to the trigger.
3. **Phase track**: 5 equal columns (Planning, Development, In QA, UAT, Released): each a 6px rounded bar + label below. Past = `#2563eb`, current = `qa-link` with bold `qa-ink` label, future = `qa-track` with `qa-ink4` label. Clicking a phase changes the phase (replaces the old "Phase:" dropdown), with a confirm for moving backwards.
4. **Readiness + metrics** (flex-wrap; left `flex: 999 1 600px`, right `flex: 1 1 340px`, gap 16px):
   - Left panel (`bg-qa-s1`, radius 20, padding 32): H2 "Not ready for UAT yet" (28px bold) or "Ready for UAT" when all gates pass; a sentence "{n} of 4 release gates met. …". Then 4 **gate rows** (`bg-qa-s2`, radius 14, padding 16×18): a 36px round icon (✓ green / ! red / … neutral), title + one-line reason, a 20px bold value, and an action button:
     - Test pass rate ≥ 95%: value = pass %, reason "{passed} of {total} passed. {pending} not run.", action "Run tests" → Test cases tab filtered to Pending.
     - All milestones done: value `{done}/{total}`, reason names the **oldest overdue milestone** and its date, action "See overdue" → Timeline filtered to Overdue.
     - No open critical or high bugs: value = count, reason "{unresolved} unresolved, all medium or lower.", action "Triage bugs" → Bug log filtered to Unresolved.
     - UAT sign-off received: neutral until done; no action.
     - Put the 95% threshold in one constant (`QA_PASS_RATE_GATE = 0.95`).
   - Right column: 3 metric cards (`bg-qa-s1`, radius 20, padding 24): label + context on one line ("Test pass rate · 1 of 12"), a 48px bold number (tracking −0.04em), an 8px progress track (Unresolved bugs uses a 3-segment bar: open rose, in progress blue, closed green), and a breakdown line ("9 open · 15 in progress · 33 closed").
   - Fix the old mismatch: "Open bugs 24" was really unresolved (open + in progress). Label it **Unresolved bugs**.
5. **Tabs**: a segmented control (`bg-qa-s1`, rounded-full, padding 4, max-width 680px, 4 equal columns): Timeline, Test cases, Bug log, Minutes, each with its count. A single sliding indicator (`bg-qa-ink`) moves with `transform: translateX(index*100%)`; the active label is `text-qa-bg`. Use proper `role="tablist"/"tab"/"tabpanel"`, arrow-key navigation, and sync the active tab and filter to the URL (`?tab=bugs&filter=unresolved`) so links work.
6. **Timeline tab**:
   - Toolbar: filter chips `All 50 · Overdue · Not started 44 · In progress 0 · Blocked 0 · Done 6` (active chip = `bg-qa-ink text-qa-bg`); search input (rounded-full, `bg-qa-s3`, with a visually hidden label); List / Calendar segmented toggle (keep the existing calendar view); primary "Add milestone".
   - Table inside a `bg-qa-s1` radius-20 container with `overflow-x-auto` (min-width 820px). Columns: Milestone · Responsible · Target date · Status · ⋯. **No # column.** Rows grouped by month: a `bg-qa-s2` rounded band "July 2024 · 3 of 4 done". Under each date show "Completed" (ink3) or **"Overdue"** (red, semibold) when not done and the date has passed. Status is a 40px rounded pill button (bg/text from the status tokens, coloured dot, chevron) that opens the status menu. Row actions (edit, delete with confirm) live in the ⋯ menu. Row hover = `bg-qa-rowh`. Footer: "Showing X of N milestones", plus "Show more" if paginated.
7. **Test cases tab**:
   - Filter chips double as the legend: each chip has a coloured dot for its result plus its count; `title` = description. A "What do these mean?" link toggles an inline guide panel (two-column list "**Minor**: UI design or grammar issue", etc. plus one sentence explaining the types UI / Functional / Negative / Exploratory). The always-visible legend block is removed.
   - Each test case is a card (`bg-qa-s1`, radius 20, padding 24, flex-wrap): left = "ADM-001-02 · Login page · Functional", 20px title, **numbered steps** (split the stored steps text on "1. 2. …" into an `<ol>`), and two `bg-qa-s2` tiles: Expected / Actual. Right = full-width result pill (opens the result menu), and **for pending cases two quick buttons: "Mark passed" (green tint) and "Log defect" (red tint)**. Log defect opens the defect form prefilled with the test ref and title. Then "Tester: …, date".
   - Keep "Export .xlsx" inside the Share menu (and optionally as a secondary button here).
8. **Bug log tab**: chips `All 57 · Unresolved 24 · Open 9 · In progress 15 · Retest 0 · Closed 33`; search; primary "Log defect". Each defect is a card (`bg-qa-s1`, radius 16): meta line "ADM-001 · {area} · **Medium severity**" (amber text), 17px title, then notes as `bg-qa-s2` tiles prefixed **"QA:"** (blue) or **"Developer:"** (ink bold). Split the existing remarks into QA and Dev notes (the current data has a "Dev: Note:" prefix; parse that). "Add a note" link when empty. Status pill on the right.
9. **Minutes tab, empty state**: two columns. Left panel: H2 "No meeting minutes yet", one sentence of purpose, primary "Add meeting minutes" and secondary "Upload a document". Right: "Completed meetings without minutes": list the **Done milestones whose title starts with "Meeting"** and have no minutes, each with "Add minutes" (prefills date and title). When minutes exist, show them as cards: date, title, summary, attendees, document link.

## 4. Motion (Emil Kowalski rules)

- Only animate `transform` and `opacity` (plus colour on hover). Never `transition: all`.
- Press feedback on every button, chip and pill: `active:scale-[0.97]`, `transition-transform duration-150 ease-[cubic-bezier(.23,1,.32,1)]`.
- Hover styles only on pointer devices: add a Tailwind variant or plugin for `@media (hover:hover) and (pointer:fine)` (e.g. `addVariant('hover-fine', '@media (hover:hover) and (pointer:fine) { &:hover }')`).
- Share menu and every dropdown: enter from `opacity:0; scale(.96) translateY(-4px)` to rest in **180ms ease-out**, `transform-origin` at the trigger corner (top right). Exit faster (120ms). Use `@starting-style` with a `data-state` fallback.
- Tab indicator slides in **260ms** with `cubic-bezier(.77,0,.175,1)`; label colour crossfades in 200ms.
- Tab panel content enters with a stagger: children fade up from 10px over 300ms, 50ms apart, capped at 200ms. It plays on tab change only, not on every re-render. Content must stay visible if JS fails.
- Progress bars grow with `scaleX(0→1)`, `transform-origin:left`, 700ms ease-out, 150ms delay, once on mount.
- Theme switch: background and text colour transition 200ms.
- No animation on keyboard-driven actions (arrow keys between tabs switch instantly; the indicator may still slide).
- `prefers-reduced-motion: reduce` → remove all movement (the global safety net in `globals.css` already exists; make sure nothing new bypasses it).

## 5. Light theme

Both themes must look intentional, not inverted. Check in light: white panels on a `#f7f7f5` canvas, tiles `#f4f4f5`, status pills are pastel backgrounds with dark text (see tokens), the active chip/tab is near-black with light text, primary stays `#2563eb`. Verify that every text/background pair meets 4.5:1 in both themes (write a tiny script or use the existing contrast notes in `DESIGN.md`).

## 6. Done means

- `npm run typecheck`, `npm test` and `npm run build` pass.
- Add/adjust Vitest tests for the pure helpers you create: gate calculation (pass rate, overdue detection relative to today, unresolved count), month grouping, steps-splitting, remarks QA/Dev parsing.
- Manually verify at 1440, 768 and 390px wide in **both themes**: nothing overflows horizontally except the timeline table inside its own scroll box; the title wraps cleanly; toolbars wrap; touch targets are ≥ 44px.
- Keyboard only: you can reach and operate every control, menus trap and return focus, Escape closes them, the focus ring is visible on both themes.
- Update `DESIGN.md` with a new section "11. QA Tracker (v2)" summarising the tokens and rules above.
- Do not commit secrets, and do not change data behaviour. Summarise what you changed and any handler you could not map.
