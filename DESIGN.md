# EdTech Tools UI/UX Master Design System Specification (DESIGN.md)
# Framework: UI-UX-Pro-Max (data-dense-dashboard + dark-mode-oled) & VoltAgent/official-design-md (Linear/Vercel standard)
# Updated: dual theme (light "Swiss paper" / dark OLED) and the BrewedOps-inspired electric-blue accent (sections 7-8).
# The hex values in sections 2-4 describe the DARK theme. The live tokens for both themes are CSS variables in
# src/app/globals.css, exposed as semantic Tailwind colours (bg-surface, text-ink, border-hair, bg-accent ...).

## 1. Visual Vibe & Philosophy
- **Aesthetic:** High-Density Executive Terminal (Linear / Vercel software-craft).
- **Zero AI Slop:** No random purple/violet glow, no colored border outlines on cards, no generic floating bubbly boxes, no gradient soup. Colour is limited to the status signals and the single restrained blue accent (section 8).
- **Micro-Elevation Hierarchy:** Depth is created exclusively via a **Surface Tone Ladder** and crisp **hairline borders (`border-white/[0.08]`)**, never blurred colored drop-shadows.

## 2. Color Palette & Surface Ladder
```css
/* Surface Tone Ladder */
--bg-void:        #000000;       /* 100% OLED Canvas ground */
--surface-subtle:  #08090a;       /* Section backgrounds / table headers */
--surface-base:    #0f1011;       /* KPI Cards / Drawer surfaces */
--surface-hover:   #16181a;       /* Row spotlight hover state */
--surface-active:  #1e2023;       /* Active tab / clicked state */

/* Borders & Dividers */
--border-hairline: rgba(255, 255, 255, 0.08); /* 1px crisp borders */
--border-subtle:   rgba(255, 255, 255, 0.04); /* Sub-row divider */
--border-focus:    rgba(255, 255, 255, 0.25); /* Focus rings / active cards */

/* Text Contrast Ladder */
--text-primary:    #f7f8f8;       /* 100% crisp white headers and display metrics */
--text-secondary:  #8a8f98;       /* Calm mid-gray body copy and table cell text */
--text-tertiary:   #7c818c;       /* Technical labels, table headers, captions. 4.5:1+ on every surface above (4.56 on --surface-hover) */

/* Functional Semantic Signals (Used ONLY on status badges & dots, NEVER as card backgrounds) */
--signal-submitted: #10b981;      /* Emerald Green (Fully Encoded / Submitted) */
--signal-pending:   #f59e0b;      /* Warm Amber Gold (Partially Encoded / Pending) */
--signal-unencoded: #f43f5e;      /* Subdued Rose (Not Yet Encoded) */
--signal-muted:     #4b5563;      /* Muted Slate (N/A / Graduate Studies / Single-Exam) */
```

## 3. Typographic Scale & Rhythm (Scale Ratio: 1.25)
- **Display Metrics:** `text-3xl font-semibold tracking-tight text-[#f7f8f8] font-mono tabular-nums` (30px)
- **Page Titles / H1:** `text-xl font-medium tracking-tight text-[#f7f8f8]` (20px)
- **Section Headers / H2:** `text-base font-medium text-[#f7f8f8]` (16px)
- **Table & Body Text:** `text-sm text-[#8a8f98] leading-relaxed` (14px)
- **Technical Labels / Column Headers:** `text-[11px] font-mono uppercase tracking-wider text-[#7c818c]` (11px)

## 4. Component Craft Rules (UI-UX-Pro-Max Checklist)

### A. KPI Metric Blocks (Executive Analytics)
- Flat, dense cards: `bg-[#0f1011] border border-white/[0.08] p-5 rounded-lg`.
- Top row: 11px uppercase mono label (`text-[#7c818c]`) with clean hairline icon.
- Metric row: Crisp white 30px tabular number (`text-[#f7f8f8] font-mono tabular-nums font-semibold`).
- Bottom row: Subtle count context (`text-xs text-[#8a8f98] font-mono tabular-nums`).
- Interactive state: `hover:border-white/20 hover:bg-[#131416] transition cursor-pointer`.

### B. High-Density Data Tables
- Table Container: `border border-white/[0.08] rounded-lg overflow-hidden bg-[#08090a]`.
- Table Header: `bg-[#0c0d0e] border-b border-white/[0.08] text-[11px] font-mono uppercase tracking-wider text-[#7c818c] py-3 px-4 text-left`.
- Table Rows: `border-b border-white/[0.04] py-3.5 px-4 text-sm text-[#8a8f98] hover:bg-[#16181a] transition-colors`.
- Numeric Cells: `font-mono tabular-nums text-right`.

### C. Slide-Over DrillDown Drawer
- Overlay: `fixed inset-0 bg-black/80 backdrop-blur-sm z-50`.
- Drawer Body: `bg-[#08090a] border-l border-white/[0.08] shadow-2xl`.
- Filter Pills: `text-xs px-3 py-1.5 rounded border border-white/[0.08] bg-[#0f1011] text-[#8a8f98] hover:text-[#f7f8f8]`.
- Active Pill: `bg-white/[0.10] border-white/30 text-[#f7f8f8] font-medium`.
- Search Bar: `bg-[#0f1011] border border-white/[0.08] text-[#f7f8f8] placeholder-[#7c818c] focus:border-white/30 rounded px-3 py-2 text-sm`.

### D. Primary CTA Button (Tactile Hardware Feel)
- Crisp contrast button: `bg-white text-black font-medium hover:bg-zinc-200 px-4 py-2 rounded-md transition shadow-none active:scale-[0.98]`.
- Secondary Button: `bg-transparent border border-white/[0.08] text-[#f7f8f8] hover:bg-white/[0.04] px-4 py-2 rounded-md transition`.

## 7. Theme Tokens (live values in `src/app/globals.css`)
Light is the `:root` default; `.dark` on `<html>` switches theme (pre-paint script + `ThemeToggle`, key `edtech-tools-theme`).

| Token | Light (Swiss paper) | Dark (OLED) | Tailwind |
|---|---|---|---|
| canvas | `#fafafa` | `#000000` | `bg-canvas` |
| surface (cards, inputs) | `#ffffff` | `#0f1011` | `bg-surface` |
| panel (tables, drawer) | `#ffffff` | `#08090a` | `bg-panel` |
| table header | `#fafafa` | `#0c0d0e` | `bg-thead` |
| row hover | zinc-100 at 70% | `#16181a` | `hover:bg-rowhover` |
| hairline border | `rgba(0,0,0,.08)` | `rgba(255,255,255,.08)` | `border-hair` |
| text primary / secondary | `#09090b` / `#52525b` | `#f7f8f8` / `#8a8f98` | `text-ink` / `text-ink-2` |
| text labels | `#71717a` | `#7c818c` | `text-ink-3` |

Contrast: light labels are 4.63:1 on the canvas and 4.83:1 on white (the table header stays `#fafafa` so labels never sit on a darker tone). Dark labels use `#858a94` (4.97:1 on `#1a1a1a`); the earlier `#7c818c` is only 4.46:1 there and `#717682` only 4.19:1.

## 8. Accent & Primary Actions (BrewedOps-inspired, restrained)
- **Accent:** `--accent` is `#2563eb` in light and `#3b82f6` in dark (`bg-accent`, `text-accent`). Used only for primary actions, active pills, the progress fill, focus rings and dropzone hover. Never as a card background or card outline.
- **Primary button:** `bg-blue-600 text-white hover:bg-blue-700 rounded-lg active:scale-[0.98]`; in dark the hover is `#2e6fef` (4.53:1 with white text). Tailwind's `blue-500` hover would be only 3.68:1, so it is not used for text-bearing buttons. Shared as `BTN_PRIMARY` in `src/components/buttonStyles.ts`.
- **Active pill:** `border border-accent-line bg-accent-soft text-blue-600 dark:text-blue-400` (`PILL_ACTIVE`).
- **Dropzone:** `border-dashed border-hair hover:border-blue-500/50`.

## 9. Ambient Dotted Grid & Floating Capsule Nav
- `.bg-grid-dots` is a fixed, static layer (`pointer-events-none`, behind content) with a radial mask so the dots fade toward the page edges. Dots are `rgba(0,0,0,.07)` in light and `rgba(255,255,255,.08)` in dark. No animation.
- The header is a floating capsule: `sticky top-4 z-50 max-w-4xl`, `rounded-full`, hairline border, translucent surface with `backdrop-blur-md`. It holds the logo, `EdTech Tools`, a `v1.0` pill, the Local-First pill and the theme toggle.
- Motion: interactions are 100-200 ms and respect `prefers-reduced-motion` (global safety net in `globals.css`).

## 10. BreakPointLabs-inspired Premium Dark (hub and workspace)
- **Dark palette:** canvas `#0a0a0a`, surface `#141414`, surface-hover and row hover `#1a1a1a`, panel `#101010`, table head `#111111`, borders `#262626` (soft `#1c1c1c`, strong `#3a3a3a`), ink `#f5f5f5`, ink-2 `#8a8f98` (5.6:1 on cards), ink-3 `#858a94`. These replace the earlier near-black Linear values in section 7. The light theme is unchanged.
- **Brand blue:** `--brand` / `text-brand` is `#3984f6` in dark (5.1:1 on `#141414`) and `#2563eb` in light. It is for text, links and highlighted keywords only. Button fills stay `#2563eb` (white text 5.17:1) because white on `#3984f6` is only about 3.6:1.
- **Capsule:** its fill is the `bg-capsule` token (`rgba(255,255,255,.9)` light, `rgba(10,10,10,.85)` dark), so it follows the canvas.
- **Hero glow:** `.hero-glow` is one static blue radial (8% light, 10% dark) behind the centred hero. No animation.
- **Radii:** cards `rounded-xl` (12px), buttons `rounded-lg`, pills and the capsule full. Icon badges are 40px `rounded-lg` on `bg-panel`; the flagship badge uses the accent tint.
- **Buttons:** `BTN_PRIMARY`, `BTN_PRIMARY_LG` (hero), `BTN_GHOST` (card surface, lifts a level on hover; `BTN_SECONDARY` is an alias). `PILL_ACTIVE` marks live modules, `PILL_PLANNED` marks modules not yet available.
- **Hub layout:** centred hero (eyebrow pill, H1 with the keyword phrase in brand blue, two calls to action, trust line); a 3-column tools grid where Tool 02 spans two columns and two rows beside the two planned modules; a 3-column "Built so student data stays put" section. Every claim there must stay true: parsing is in memory, the letterhead is in IndexedDB, signatories and theme are in localStorage, and there is no analytics.
- **Workspace:** one toolbar card holds the file name and the Preview, Letterhead, Signatories and Upload actions; KPI cards, the period progress card, the table and the notes card share the 12px radius and `border-hair`.

---

## 11. QA Tracker (v2)

The `/qa-tracker` route uses a dedicated tonal design system (`--qa-*` tokens in `src/app/globals.css`, exposed as `qa-*` in `tailwind.config.ts`, shared classes in `src/components/qa/styles.ts`) supporting both Light (`:root`, `#f7f7f5` canvas, white panels) and Dark (`.dark`, `#0a0a0a` canvas, `#121212` panels):

- **Typography:** Inter via `next/font/google` (`--font-inter`), sentence-case labels (13–15px), `tabular-nums` on all metrics/dates, monospace reserved strictly for IDs/codes.
- **Surface Separation:** No 1px bordered cards/buttons; hierarchy is expressed via tonal steps (`qa-bg` → `qa-s1` → `qa-s2` → `qa-s3` / `qa-s3b`), with subtle hairlines only between timeline table rows.
- **Shape & Targets:** `rounded-full` for buttons, chips, inputs, status pills, and segmented controls (`>= 44px` primary, `>= 40px` chips/rows); `rounded-[20px]` panels; `rounded-[14px]` inner tiles.
- **Motion:** Only `transform` and `opacity` (plus hover colour behind `hover-fine` `@media (hover:hover) and (pointer:fine)`): `active:scale-[0.97]` press feedback, 180ms menu entrance (`@starting-style`), 260ms sliding tab indicator, 700ms `scaleX(0→1)` progress bar grow, and global `prefers-reduced-motion` safety net.

---

## 12. Site-Wide v2 Unification (Hub, Grade Report, 404)

The v2 tonal design language now applies site-wide across `/`, `/grade-report`, `/qa-tracker`, and `not-found.tsx` (superseding the earlier floating glass capsule nav and 10–11px monospace uppercase labels in sections 3, 4, and 9):

- **Header & Footer (`AppChrome.tsx`):** Full-width 60px `bg-qa-bar` bar with `EdTech Tools` wordmark, direct `"Grade report"` and `"QA tracker"` links (`aria-current="page"`), and a 44×44 round `ThemeToggle`. Footer shows wordmark, plain privacy sentence, hub link, and `"Version 1.0"` in 14px sentence case.
- **Hub (`/`):** Single-colour headline, 3 check-icon trust points, tonal Live cards for Grade Encoding Report & QA System Tracker, quiet Planned card for NEO LMS Account Migration, and a single 3-column privacy panel.
- **Grade Report (`/grade-report`):** 14px breadcrumb (`Tools › Grade report`), 32px bold H1, 3-step progress row (`1. Upload export → 2. Review progress → 3. Export VPAA PDF`), filled tonal dropzone with Report settings row underneath, 2-column `"How classes are counted"` panel with status dots, and 44px KPI figures.
- **404 (`not-found.tsx`):** Custom `"This page isn't here"` panel with `"Back to the hub"` and `"Open Grade report"` pill buttons.
