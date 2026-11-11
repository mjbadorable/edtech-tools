# EdTech Tools — Design & Motion Reference

Engineering guide for UI craft and motion in this repository. It records what was actually learned from the four reference sources, audits the current UI against them, and sets the approved patterns, motion rules and roadmap.

**Status:** research and audit. The palette decision in section 2.1 is resolved (DESIGN.md won), and roadmap items 1–5 and 7 were then implemented on `feat/linear-opendesign-ui`. Items 6, 8 and 9 are still open.
**Audit date:** 2026-11-11.
**Stack under audit:** Next.js 16, React 18, Tailwind CSS 3, Lucide React, Vitest. No animation library is installed.

---

## 0. Read this first: how much of this is sourced

Every claim below is tagged:

- **[Source]** appears in the fetched page text.
- **[Project]** is a decision for this repo, not something a source states.
- **[Unverified]** is general knowledge that the fetched pages did not confirm.

| Source | Fetched? | What was retrievable | What was not |
|---|---|---|---|
| https://21st.dev/ and /components | Yes (HTTP 200). `/components` was truncated partway. | Product description, install flow, full category tree with counts, names of featured components and authors. | How any component works. Hover spotlight and border effects are **not described**; only component names such as "Spotlight Card" appear. No animation library is named. Individual component pages were not fetched. |
| https://motion.dev/ and four docs pages (spring, layout animations, AnimatePresence, `useReducedMotion`) | Yes (HTTP 200) | Spring option defaults, layout animation API and performance notes, AnimatePresence API, `useReducedMotion` guidance. | `MotionConfig reducedMotion="user"` was **not** on the pages read. The react-accessibility page was not fetched. |
| https://brewedops.cloud/motionlibrary/ (`#hero` is a page fragment) | Page returned (HTTP 200) but **content did not render**. | Title, author attribution (Kenneth Villar), that a "Hero sections" category exists, and the UI controls ("Copy code", "Copy full spec (every value)"). | **No easing curves, durations, spring values, hero choreography, depth or blur techniques, or code snippets.** The page is JavaScript-rendered and the counters read "0". Entrance choreography below is therefore **not** derived from this source. |
| https://brewedops.com/resources/ | Yes (HTTP 200, full page) | A list of 15 downloadable AI skills (research, video, parallax hero, teardown and similar). | **No frontend standards, component architecture or anti-overbuild rules are published on this page.** None of the 15 items is a standards document. |

Consequences:

1. The BrewedOps anti-overbuild rules in this repo come from the local protocol file `.claude-config/CLAUDE.md` ("Anti-Overbuild: write the minimum viable code that passes tests") and `memory/MEMORY.md`, not from the website.
2. Hero entrance choreography should not be copied from memory of Kenneth Villar's library. To use it, someone must open the page in a real browser and copy the specific values with its "Copy full spec" button.
3. The spotlight effect below is a **[Project]** design, not a transcription of 21st.dev's "Spotlight Card".

---

## 1. Directory of reference sources

### 1.1 21st.dev — component craft

- **What it is [Source]:** a community registry of "12,000+ hand-crafted React and Tailwind CSS components, templates, and shadcn themes". Code is copied into your repo rather than imported as a package.
- **Relevant categories [Source], with counts:** Grids & Bento (620), Cards (1780), Tables (313), Dialogs / Modals (328), Stats & KPIs (153), Dashboards (400), Progress (375), Tabs (239), Borders (111), Empty States (77).
- **Terms of use [Source]:** browsing is free; copies are limited to 2 per day on the free tier.
- **Lessons for this project:**
  - Component inspiration is cheap to look up. Search Cards, Grids & Bento, Tables and Dialogs before inventing a pattern.
  - Copy the idea, not the dependency. Most entries target shadcn/ui and, per other sources, often pull in an animation library. This repo's rule is Tailwind plus CSS first (section 4).
  - Do not run the 21st.dev CLI or MCP setup here. It adds tooling that this task and the anti-overbuild rule exclude.

### 1.2 motion.dev — springs, layout, presence, reduced motion

- **Springs [Source]:** documented defaults are `bounce` 0.25, `damping` 10, `mass` 1, `stiffness` 1, `duration` 800 ms (standalone `spring()` only). "Time options will be overridden if any physics options are set." `damping: 0` oscillates forever. The homepage example uses `stiffness: 200, damping: 18, mass: 1`, which the docs present as an illustration, not a recommendation.
- **Layout animations [Source]:** `<motion.div layout />`, `layoutId` for shared elements. They run on the CSS `transform` property, "the highest possible performance". Animating `border` "defeats the performance benefits". Border radius and box shadow must be set through `style` or animation props to avoid distortion.
- **Presence [Source]:** `AnimatePresence` plays `exit` animations for unmounting children. Children need unique `key`s. `mode` is `"sync"` by default, with `"wait"` and `"popLayout"` available.
- **Reduced motion [Source]:** `useReducedMotion()` returns true when the OS setting is on. Suggested use: "replacing potentially motion-sickness inducing x/y animations with opacity", and disabling parallax and background video autoplay.
- **Size [Source]:** "Start at 3.2kb with the mini `animate` function."
- **Lessons for this project:**
  - The useful ideas are transform-only animation, exit animation before unmount, and swapping movement for opacity under reduced motion. All three can be done with plain CSS here.
  - The docs' default spring (stiffness 1, damping 10) is not a sensible UI preset. Pick explicit constants (section 3).

### 1.3 brewedops.cloud/motionlibrary — hero choreography (not retrievable)

- **Known [Source]:** "693 live animations and app screens to copy", free for personal and commercial use, authored by Kenneth Villar, with a "Hero sections" category described as "The first screen. Headlines, product shots and openers that set the tone."
- **Not known:** any actual timing, easing or code (see section 0).
- **Lesson:** if a hero entrance is ever wanted for the Hub, fetch values with a real browser first. Until then the Hub should not get one. It is a launcher, not a landing page.

### 1.4 brewedops.com/resources — standards (not published there)

- **Known [Source]:** 15 downloadable skills. The tagline reads "Your stack doesn't have to be the biggest. Your process doesn't have to be the heaviest."
- **Lesson:** the tagline matches the repo's own anti-overbuild stance. The actual standards live locally in `.claude-config/CLAUDE.md`.

---

## 2. Audit of the current repository

### 2.1 Design-system conflict (resolved: DESIGN.md wins)

At audit time, `DESIGN.md` defined a **Linear/Vercel** standard (pure `#000` OLED canvas, `#0f1011` surfaces, white hairline borders `border-white/[0.08]`, neutral grays, white primary button, "no colored border outlines on dark cards"), while the shipped **University Heritage & Gold** theme (merged `eff8bd3`) used navy `#070d18`, slate borders and gold accents.

**Decision:** `DESIGN.md` is the standard. Colour is restricted to functional status badges and dots. The Heritage & Gold theme is retired. Everything below assumes the DESIGN.md tokens.

Contrast fix (applied): DESIGN.md's original tertiary text colour `#555861` was only 2.95:1 on pure black and 2.68:1 on the `#0f1011` cards, below the WCAG AA 4.5:1 minimum for small text. It is now `#7c818c`, which measures 5.38 on `#000`, 4.98 on `#0c0d0e`, 4.88 on `#0f1011`, 4.72 on `#131416` and 4.56 on `#16181a`. The first proposed replacement, `#717682`, reached 4.5:1 only on pure black (4.19 on `#0f1011`, 4.28 on `#0c0d0e`), so it was not used.

### 2.2 Motion and interaction state today

| Area | Current state | Gap |
|---|---|---|
| Hub cards (`src/app/page.tsx`) | `transition-colors duration-200`, arrow nudges `group-hover:translate-x-0.5` | No press feedback. No reduced-motion handling. |
| KPI cards (`grade-report/page.tsx`) | `transition-colors`, hover border, `active:bg-slate-900` | No scale on press (the earlier `active:scale` was dropped in the theme rewrite). |
| Progress bars | `transition-all` on width | Animates `width`, which triggers layout. Use `transform: scaleX` with `origin-left`. |
| College table | Row hover `transition-colors`, whole row clickable, name is a real button | Header is not sticky. No keyboard navigation between rows. Row click is not reachable except through the inner button. |
| Drill-down drawer | Mounts and unmounts instantly. Esc, backdrop click and body scroll lock work. | **No enter or exit transition. No focus trap** even though `aria-modal="true"`. Tab arrow keys are not wired for `role="tablist"`. Focus is not restored to the opener on close. |
| Spinner | `animate-spin` on the upload loader | Not disabled under reduced motion. |
| Reduced motion | **No handling anywhere** | Needs a global safety net (section 3.4). |
| Dependencies | No animation library | Correct. Keep it that way unless section 4 is satisfied. |

### 2.3 Where the upgrades pay off most

1. **Drawer:** the single biggest perceived-quality gap. An instant pop-in feels abrupt next to a polished table.
2. **Accessibility:** focus trap, focus restore and reduced-motion handling are correctness issues, not decoration.
3. **Dense table keyboard use:** this audience scans hundreds of faculty rows. Keyboard navigation saves more time than any animation.
4. **Progress bars:** swap to a transform to remove avoidable layout work.
5. **Hub:** minimal. Three cards do not need choreography.

---

## 3. Approved UI patterns and motion rules

### 3.1 Tactile card hover spotlight (hairline focus)

**[Project]** pattern, inspired by the existing "Spotlight Card" name on 21st.dev but not copied from it. The spotlight appears only on the 1px border, so there is no glow behind the card.

Use for the Hub's active card and the KPI cards only. Not for table rows.

```tsx
// SpotlightCard: sets --mx/--my on pointer move; CSS draws a border-only highlight.
'use client';
import { type ReactNode, type PointerEvent } from 'react';

export function SpotlightCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
  };
  return (
    <div onPointerMove={onMove} className={`spotlight relative rounded-xl border border-slate-800/80 bg-surface ${className}`}>
      {children}
    </div>
  );
}
```

```css
/* globals.css: 1px border highlight only, via mask; transform/opacity-free, no layout cost. */
.spotlight::before {
  content: '';
  position: absolute;
  inset: -1px;
  border-radius: inherit;
  padding: 1px;
  background: radial-gradient(160px circle at var(--mx, 50%) var(--my, 50%), rgba(255, 255, 255, 0.25), transparent 70%);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  opacity: 0;
  transition: opacity 150ms ease-out;
  pointer-events: none;
}
.spotlight:hover::before { opacity: 1; }
@media (hover: none) { .spotlight::before { display: none; } }
```

Notes: this uses a radial gradient, but only as a 1px masked border highlight in neutral white, which fits DESIGN.md's "no colored card outlines". A fill gradient behind content stays banned (section 5).

### 3.2 High-density data table

Rules for the College Breakdown table and the drawer table:

- **Sticky header:** `sticky top-0 z-10` with an opaque background. The drawer already does this. Add it to the college table when its container gets a max height.
- **Row rhythm:** keep `py-3.5 px-4`, `border-b border-slate-800/60`, `hover:bg-slate-800/40 transition-colors`.
- **Numerics:** `font-mono tabular-nums text-right`.
- **Keyboard (proposed, **[Project]**):**

| Key | Action |
|---|---|
| `/` | Focus the drawer search box |
| `↑` / `↓` | Move row focus (rows get `tabIndex={0}`, roving) |
| `Enter` | Open the focused college row |
| `1`–`4` | Switch the drawer status tab (All, Fully, Partially, Not Yet) |
| `←` / `→` | Move between tabs when a tab has focus (the standard `tablist` pattern) |
| `Esc` | Close the drawer and return focus to the opener |

Ignore single-key shortcuts while an input or textarea has focus.

### 3.3 Slide-over drawer with backdrop blur

Keep the current visual spec (`bg-slate-950/80 backdrop-blur-sm` overlay, `bg-[#0c1322]` panel). Add:

- **Enter:** panel `translateX(100%) → 0`, backdrop `opacity 0 → 1`, 200 ms.
- **Exit:** reverse over 150 ms, then unmount on `animationend`.
- **Focus:** trap Tab inside the dialog, focus the close button on open, restore focus to the opener on close.
- **Blur cost:** keep `backdrop-blur-sm` (4px). Do not raise the blur radius. It is the most expensive property on the screen.

CSS-only version (no dependency):

```css
@keyframes drawer-in  { from { transform: translateX(100%); } to { transform: translateX(0); } }
@keyframes drawer-out { from { transform: translateX(0); }   to { transform: translateX(100%); } }
@keyframes fade-in    { from { opacity: 0; } to { opacity: 1; } }
@keyframes fade-out   { from { opacity: 1; } to { opacity: 0; } }

.drawer-panel[data-state='open']   { animation: drawer-in 200ms cubic-bezier(0.22, 1, 0.36, 1) both; }
.drawer-panel[data-state='closed'] { animation: drawer-out 150ms cubic-bezier(0.4, 0, 1, 1) both; }
.drawer-scrim[data-state='open']   { animation: fade-in 200ms ease-out both; }
.drawer-scrim[data-state='closed'] { animation: fade-out 150ms ease-in both; }
```

The component keeps a `closing` state, sets `data-state="closed"`, and calls `onClose` from the panel's `onAnimationEnd`. Under reduced motion the transform keyframes are removed (3.4), so the drawer appears with a plain fade.

### 3.4 Motion guidelines

**Spring constants.** **[Project]** default for any spring-driven motion: `stiffness: 300, damping: 30, mass: 1`. For reference, critical damping for stiffness 300 and mass 1 is about 34.6, so these values are slightly under-damped (ratio about 0.87) and settle with a barely visible overshoot. Use `damping: 35` for zero overshoot. These numbers are a project choice, not something the motion.dev docs prescribe.

**No dependency needed.** Plain CSS covers every approved pattern here. If a spring is ever required, a CSS `linear()` easing approximation [Unverified] gives a spring feel without JavaScript. Adding the `motion` package is gated by section 4.

**Duration budget (all micro-interactions ≤ 200 ms):**

| Interaction | Duration | Easing |
|---|---|---|
| Hover colour or border | 120–150 ms | `ease-out` |
| Press feedback | 100 ms | `ease-out` |
| Drawer enter | 200 ms | `cubic-bezier(0.22, 1, 0.36, 1)` |
| Drawer exit | 150 ms | `cubic-bezier(0.4, 0, 1, 1)` |
| Progress bar fill | 200 ms | `ease-out` |
| Tab or pill state change | 120 ms | `ease-out` |

**Press feedback:** `active:scale-[0.98]` on buttons, KPI cards and hub cards, with `transition-transform duration-100`. Never scale table rows.

**Animate only `transform` and `opacity`.** This is the performance rule motion.dev states for layout animation [Source], and it applies to CSS too. Replace `transition-all` on the progress bar with `origin-left` plus `transform: scaleX(p)`.

**Reduced motion (strict).** Add this global safety net, then use Tailwind's `motion-reduce:` variants for anything that needs a deliberate fallback:

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

Follow motion.dev's guidance [Source]: where movement is removed, keep a fade so state changes stay visible. The drawer should fade, not slide. Add `motion-reduce:animate-none` to the upload spinner and show static "Reading workbook…" text.

---

## 4. Dependency policy for motion

1. Default to Tailwind utilities and CSS keyframes. They cover everything in sections 3.1 to 3.4.
2. Do **not** add `motion`, `framer-motion`, a dialog library or a drawer library without explicit approval.
3. If approved later, import only the smallest entry point. motion.dev states the mini `animate` function starts at 3.2 kb [Source].
4. Any new dependency needs a one-line justification in the PR: what CSS could not do.

---

## 5. Anti-patterns ("Anti-AI-slop")

- No looping or bouncing badges, pulsing dots on static content, or spinning or rotating borders. The only continuous animation allowed is a spinner during active loading.
- No animation that delays data. Everything must be usable immediately, and no interaction exceeds 200 ms (section 3.4).
- No stagger that delays the first row of a table. If rows stagger at all, cap the total at 120 ms.
- No fill gradients, glows, coloured drop shadows or decorative blobs. The spotlight (3.1) is a 1px border highlight only.
- No indigo, violet or purple anywhere (also enforced in the current theme).
- No third-party UI library when Tailwind plus CSS handles it cleanly.
- No hover-only information. Every hover affordance needs a visible keyboard focus state (`focus-visible:outline`).
- No animating `width`, `height`, `top` or `left`. Use transforms.
- No motion that cannot be turned off by `prefers-reduced-motion`.
- No copying component code verbatim from a registry without reviewing it against the tokens and the anti-overbuild rule.

---

## 6. Implementation roadmap

Ordered by value over effort. Each item stays within the "no new dependency" policy. Nothing here has been started.

| # | Upgrade | Area | Effort | Why |
|---|---|---|---|---|
| 0 | Decide DESIGN.md vs Heritage & Gold (section 2.1) | Docs | Small | **Done: DESIGN.md wins.** |
| 1 | Global `prefers-reduced-motion` safety net and `motion-reduce:animate-none` on the spinner | Global | Small | **Done.** |
| 2 | Drawer focus trap, focus restore, tab arrow-key support | Grade report | Small–medium | **Done.** Focus is restored by the page, to the card or row button that opened the drawer. |
| 3 | Drawer enter and exit transition (CSS, 200 ms slide) | Grade report | Small | **Done.** Exit is also 200 ms (the 150 ms in 3.3 was not used) and is instant under reduced motion. |
| 4 | Press feedback `active:scale-[0.98]` on buttons, KPI cards and hub cards | Both | Small | **Done.** |
| 5 | Progress bars on `scaleX` instead of `width` | Grade report | Small | **Done.** |
| 6 | Keyboard shortcuts (`/`, arrows, `Enter`, `1`–`4`, `Esc`) | Grade report | Medium | Open. Only `Esc` and tab arrow keys exist so far. Highest remaining value for the dense-table audience. |
| 7 | Sticky header on the College Breakdown table | Grade report | Small | **Done**, inside a `max-h-[32rem]` scroll container so the sticky header has something to stick within. |
| 8 | Hairline spotlight on KPI cards and the active hub card | Both | Small–medium | Open. Polish, do last. |
| 9 | Hub hero or entrance choreography | Hub | Medium | **Do not start** until values are copied from a rendered brewedops.cloud page. Low value for a three-card launcher. |

Each upgrade should ship on its own branch with: typecheck exit 0, tests passing, build exit 0, and a manual check under the OS reduced-motion setting.
