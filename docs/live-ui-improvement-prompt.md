# Prompt: UI improvements for the live EdTech Tools site (hub, grade report, 404)

Reviewed on 2026-12-09 at https://edtech-tools.vercel.app/ (desktop 1440px and phone 390px, light and dark). Paste everything below the line into Claude Code (in Antigravity) from the root of the `edtech-tools` project.

---

Improve the UI of the live EdTech Tools app so it matches the polished direction already agreed for the QA tracker (see `docs/qa-tracker-redesign-prompt.md`): one typeface, no monospace labels, no tiny uppercase tracked text, tone steps instead of 1px outlines, fully rounded controls, 44px touch targets, and restrained motion. This is a **UI-only** change. Do not change parsing (`src/lib/grade-engine`), the PDF builder (`src/lib/vpaa-report`), letterhead storage, or anything that sends or stores data. Every privacy claim on the page must stay true.

Files: `src/app/layout.tsx` (header, footer), `src/app/page.tsx` (hub), `src/app/grade-report/page.tsx` and `DrillDownDrawer.tsx`, `src/components/buttonStyles.ts`, `src/app/globals.css`, `tailwind.config.ts`, `DESIGN.md`. Work on a branch, commit in small steps.

## What the review found (fix all of these)

**Site-wide (header, footer, type)**
1. Eleven text elements render at 10–11px, almost all monospace uppercase with letter-spacing: the `v1.0` badge, the hero eyebrow pill, the "No uploads · No accounts · Zero telemetry" line, the `LIVE` / `PLANNED` badges, "3 EXAM PERIODS · CLIENT-SIDE PDF…", "TOOL 02", "COMING NEXT / COMING SOON", the footer line, "← BACK TO OPERATIONS HUB", "[ ACADEMIC REPORTING ]" and ".XLSX OR .XLS · PARSED IN YOUR BROWSER". Make them sentence case in Inter at 13px minimum (14–15px for anything someone needs to read). Keep monospace only for real code. Use `tabular-nums` for figures.
2. The header is a floating glass pill with **no navigation**: the only way to reach a tool is from the hub body. Replace it with a plain full-width bar (`bg-surface`, no blur, no border; separate it with a tone step): wordmark on the left, links to "Grade report" (and "QA tracker" once that route ships) with `aria-current="page"` on the active one, and the theme toggle on the right. Drop the `v1.0` pill from the bar; put the version in the footer.
3. The theme toggle measures **32px**. Make it 44×44 and fully round, with an `aria-label` that names the action ("Switch to dark theme").
4. The footer is one 11px monospace caps sentence that wraps awkwardly on a phone. Make it a short designed close: "EdTech Tools" wordmark, one plain sentence ("Built for university academic operations. Nothing you upload leaves your browser."), a link back to the hub, and the version, in 14px sentence case.
5. Add `src/app/not-found.tsx`. The current 404 is the bare Next.js default ("404 | This page could not be found."). Give it a heading ("This page isn't here"), one sentence, and two buttons: "Back to the hub" and "Open Grade report".

**Hub (`/`)**
6. Hero: remove the eyebrow pill above the headline, and set the headline in one colour. The blue second line ("never leave your browser.") is a styled accent word; let the words carry it. Shorten the paragraph from 3 lines of jargon to 1–2 plain lines a dean or registrar understands, for example: "Turn MasterSoft exports into VPAA-ready reports. Files are read in your browser and never uploaded." Replace the 11px mono trust line with a row of three short items in 14px with small check icons, or fold it into that paragraph. On a phone the two buttons should be the same full width.
7. Tools section: the live Grade Encoding card has a large empty gap between the bullet list and the spec strip on desktop. Tighten it, and turn the outlined spec strip ("3 exam periods · Client-side PDF · Zero cloud storage") into three inline facts without a box. Remove "TOOL 02" (index numbering). Rewrite the jargon bullets in plain words: "zero-cloud blob lifecycle" becomes "Preview the PDF before you download it", and "deterministic" goes.
8. Planned tools say the same thing twice ("PLANNED" badge and "COMING NEXT/SOON" footer). Keep one status line in sentence case ("Coming next"), drop the divider and badge, and make the cards visibly quieter than the live tool (no icon box, `text-ink-2` title is fine). If the QA tracker has shipped by the time you do this, turn the "WFDMS Project Timeline Tracker" card into a live card linking to it; otherwise leave it as planned. `/qa-tracker` currently returns 404.
9. "Built so student data stays put": three identical icon-topped outlined cards. Replace them with a single panel (`bg-surface`, rounded-2xl, no border) holding three columns of heading + sentence, or a two-column layout with the heading on the left and the three guarantees as a list on the right. Keep the copy's facts exactly: parsed in memory, letterhead in IndexedDB, signatories and theme in localStorage, no analytics.

**Grade report (`/grade-report`)**
10. Header: replace the tiny mono "← BACK TO OPERATIONS HUB" with a 14px breadcrumb ("Tools › Grade report"), and remove the "[ ACADEMIC REPORTING ]" bracket tag. Make the H1 larger (28–32px, bold, tracking −0.02em).
11. Add a three-step progress row under the title: **1 Upload export → 2 Review progress → 3 Export VPAA PDF**. Highlight the current step and enable later steps once the data is ready. People should see what happens before they drop a file.
12. Dropzone: swap the thin dashed outline for a filled `bg-surface` panel that gets an accent tint and ring on drag-over, with a 48px icon, a 16px instruction, a 14px plain hint ("Excel .xlsx or .xls. It's read in your browser and never uploaded."), and the "Choose file" button at 44px height, fully rounded. Add the keyboard path: the button opens the picker, and the whole zone is not a fake button. Announce parse errors next to the dropzone in plain words with `role="alert"`.
13. Put "Letterhead" and "Signatories" setup where people can find them before uploading: a small "Report settings" row under the dropzone showing their current state ("Letterhead: not set · Signatories: 2 set") with Edit buttons, since the PDF needs them.
14. "How classes are counted" is good content in a weak container. Make its heading 16px semibold, keep the text, and use a two-column layout on desktop (rules on the left, status definitions on the right with the same coloured dots the report uses for Fully / Partially / Not yet encoded).
15. After upload (KPI cards, table, drawer), apply the same rules: sentence-case labels, 40–48px KPI numbers, tone steps instead of hairline outlines, fully rounded filter pills at ≥40px, status pills with dots, row hover, and the table in its own horizontal scroll box on a phone.

## Motion (Emil Kowalski rules)
- Press feedback `active:scale-[0.97]` (150ms, `cubic-bezier(.23,1,.32,1)`) on every button and link-button. Hover styles only under `@media (hover:hover) and (pointer:fine)`.
- Dropzone drag-over: background and ring change in 150ms. Progress bars and KPI numbers appear with a 300ms fade-up, staggered 50ms, once.
- The drawer and the PDF preview modal: 240ms ease-out in, 160ms out; the drawer slides with `translateX(100%)` and the modal scales from 0.96 at centre.
- Only animate `transform` and `opacity`. Keep the existing `prefers-reduced-motion` safety net in `globals.css` working.

## Done means
- `npm run typecheck`, `npm test` and `npm run build` pass.
- Checked at 1440, 768 and 390px in **light and dark**: no horizontal page overflow, the headline is two lines or fewer at desktop, every control is ≥44px (≥40px for chips), and no text is under 13px.
- Every text/background pair is ≥4.5:1 in both themes.
- Keyboard only: you can reach the nav, theme toggle, dropzone button, steps, drawer and modal, Escape closes overlays, and focus returns to the trigger.
- `DESIGN.md` is updated. Sections 3, 4 and 9 still describe mono uppercase labels and the floating capsule nav, so rewrite them to match this change.
- Report what changed, with before/after screenshots of the hub and grade report at desktop and phone width.
