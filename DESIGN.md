---
name: EdTech Tools
description: Local-first academic operations tools in a Paradev-style IDE shell (carbon monochrome, burnt-orange accent).
colors:
  carbon-bg: "#111111"
  carbon-s1: "#171717"
  carbon-s2: "#1c1c1c"
  carbon-s3: "#262626"
  carbon-hover: "#2e2e2e"
  carbon-ink: "#fafafa"
  carbon-ink-2: "#d4d4d4"
  carbon-ink-3: "#a1a1a1"
  carbon-ink-4: "#8f8f8f"
  carbon-primary: "#e5e5e5"
  carbon-primary-fg: "#171717"
  carbon-link: "#38bdf8"
  paper-bg: "#ffffff"
  paper-bar: "#fafafa"
  paper-s2: "#f5f5f5"
  paper-s3: "#efefef"
  paper-ink: "#0a0a0a"
  paper-ink-2: "#333333"
  paper-ink-3: "#595959"
  paper-ink-4: "#6a6a6a"
  paper-primary: "#171717"
  paper-primary-fg: "#fafafa"
  paper-link: "#0963c4"
  hair-light: "#e5e5e5"
  hair-dark: "rgba(255, 255, 255, 0.1)"
  brand-orange: "#d25611"
  status-live: "#00bb7f"
  status-in-progress: "#38bdf8"
  status-warning: "#fcbb00"
  status-error: "#ff6568"
typography:
  display:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "2.15rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.6
  mono:
    fontFamily: "Geist Mono, ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.5
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
  xl: "12px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.carbon-primary}"
    textColor: "{colors.carbon-primary-fg}"
    rounded: "{rounded.md}"
    height: "40px"
    padding: "0 16px"
  button-secondary:
    backgroundColor: "{colors.carbon-s1}"
    textColor: "{colors.carbon-ink}"
    rounded: "{rounded.md}"
    height: "40px"
    padding: "0 14px"
  toolbar-control:
    backgroundColor: "{colors.carbon-bg}"
    textColor: "{colors.carbon-ink}"
    rounded: "{rounded.md}"
    height: "36px"
  panel:
    backgroundColor: "{colors.carbon-s1}"
    textColor: "{colors.carbon-ink}"
    rounded: "{rounded.xl}"
    padding: "20px"
  ide-tab-active:
    backgroundColor: "{colors.carbon-s1}"
    textColor: "{colors.carbon-ink}"
    typography: "{typography.mono}"
    height: "40px"
---

# Design System: EdTech Tools

## Overview

**Creative North Star: "The Operations IDE"**

The app is a calm developer-tool workspace for one person running academic operations. It has a 232px explorer sidebar, a 44px tab bar of mono file-style tabs (`overview.hub`, `grade-report`, `qa-tracker`), a canvas up to 1280px wide, and a quiet status bar. Dark carbon is the default and light "Swiss paper" is the alternative. Depth comes from tonal steps and 1px hairlines, never from decoration. One burnt-orange mark tells you where you are. Everything else is monochrome, plus functional status colors.

The world rejects marketing chrome: no hero art, gradients, glows, ribbons or eyebrow badges. The only background texture is `.ide-grid-bg`, a 48px hairline grid on the homepage command header. Claims stay truthful (see PRODUCT.md): no "Upload" wording for grade files, no avatars or sign-in UI, and no live-status claims the app doesn't actually check.

**Key Characteristics:**
- IDE shell: explorer, mono tabs, status bar, and a Ctrl+K Quick Switch palette.
- Carbon monochrome with a single burnt-orange position mark.
- Geist for the UI, Geist Mono for paths, specs, counts and kbd hints.
- 4–12px radii and 1px hairlines; no pills on controls.

## Colors

Carbon and paper neutrals, a near-white or near-black primary, one burnt-orange mark, and status hues kept separate from brand.

### Primary
- **Carbon Primary** (#e5e5e5 dark / #171717 light, `--qa-accent`): the primary button and selected states, with `--qa-primary-fg` text on it (#171717 / #fafafa, 14–17:1). Never hard-code `text-white` on `bg-qa-accent`.

### Secondary
- **Burnt Orange** (#d25611, `--qa-brand`): **marks only**. It's used for the active tab's top edge, the active explorer item's left rule, and small dots. Never use it as text: it's 4.1:1 on white and 4.3:1 on dark panels.
- **Link** (#38bdf8 dark / #0963c4 light, `--qa-link`): links, focus rings, and "Collapse all"-style text actions.

### Neutral
- **Carbon** (dark): background #111111, s1 #171717, s2 #1c1c1c, s3 #262626, hover #2e2e2e. Ink ladder #fafafa, #d4d4d4, #a1a1a1, #8f8f8f (the lightest is at least 4.68:1 on every dark surface).
- **Paper** (light): background #ffffff, bar #fafafa, s2 #f5f5f5, s3 #efefef. Ink ladder #0a0a0a, #333333, #595959, #6a6a6a (the lightest is at least 4.54:1 on every light surface).
- **Hairlines:** #e5e5e5 light / `rgba(255,255,255,.1)` dark.

### Named Rules
**The One Mark Rule.** Burnt orange marks *where you are* (active tab and nav item) and nothing else. It never fills buttons or colors text.

**The Status Is Not Brand Rule.** Green (#00bb7f) means live or done, blue means in progress, amber (#fcbb00 dark / #856400 light) means a warning or a low completion value, and rose (#ff6568) means open or an error. Brand colors never signal status.

## Typography

**UI Font:** Geist (self-hosted via `next/font`; `font-sans` and `font-display`)
**Mono Font:** Geist Mono (`font-mono`)

**Character:** a precise, technical sans with a matching mono. The mono carries the IDE flavor (tab names, specs, counts, kbd hints) without becoming a costume for body text.

### Hierarchy
- **Display** (700, about 2.15rem, -0.03em): the homepage command-center title only.
- **Headline** (700, 1.5–2rem): page titles.
- **Title** (600, 1rem): panel and card headings.
- **Body** (400, 14px, line-height 1.6): descriptions and table text.
- **Mono label** (500, 12px): tabs, specs, counts, status bar. **Nothing below 12px.**

## Layout

At 1024px and wider: a fixed 232px explorer, then the main column with a sticky 44px tab bar, a canvas capped at 1280px (padding 16, 24 and 32px), and a status bar at the bottom. Below 1024px the explorer becomes a slide-over drawer (a 260px modal dialog). Anything that sticks or floats over the canvas, such as the Grade report export bar, sits at `top-11` and starts at `lg:left-[232px]`. The QA tracker uses one 36px toolbar row with the status filter inside the list box header.

## Elevation & Depth

Flat by default: depth is the s1, s2 and s3 tonal ladder plus 1px hairlines. Shadows appear only on floating layers: menus (`0 20px 48px var(--qa-shadow)`), toasts, the command palette, and dialogs (`shadow-2xl`).

### Named Rules
**The Hairline Rule.** Panels are `rounded-xl border border-hair bg-qa-s1`. Separate regions with a hairline, not a shadow.

## Shapes

Radii stay between 4 and 12px: badges at 4px, controls and pills at 6px (`rounded-md`), tiles at 8px, panels and dialogs at 12px. `rounded-full` is reserved for real circles: status dots, progress bars and color swatches.

## Components

- **Primary button:** a carbon-primary fill with `qa-primary-fg` text, `rounded-md`, 40px (36px in toolbars).
- **Secondary button and toolbar control:** a hairline border on s1, 36–40px, hover steps to s3.
- **IDE tab:** Geist Mono 12px; when active it's s1 with side hairlines and a 2px burnt-orange top edge.
- **Explorer item:** 36px; when active it's s3 with a 2px orange left rule and a mono "Live" or "Planned" badge.
- **Quick Switch (Ctrl+K):** a modal combobox and listbox. Arrow keys choose a result, Enter runs it, Escape or a backdrop click closes it, Tab stays inside, and the page doesn't scroll behind it. It never opens over another dialog.
- **Status pill:** mono 12px, `rounded-md`, a tinted background with a 20% border of its own hue.
- **Toast:** a menu-surface card with a status dot, `role="status"`, closes itself after a few seconds.
- **Status bar:** static facts only (for example "Local-first grade engine · files never uploaded"). No deployment names or "Connected" claims.

## Do's and Don'ts

**Do**
- Use `bg-qa-accent` with `text-qa-primary-fg` for primary actions.
- Keep orange to position marks; use the link color for text actions.
- Check new text pairs at 4.5:1 or better in both themes, and keep labels at 12px or larger.
- Offset floating UI for the 44px tab bar and the 232px explorer.

**Don't**
- Don't show internal system or deployment names (system codes, Convex deployment names) before the passcode is entered.
- Don't add gradients, glows, hero art, pill-shaped controls or eyebrow badges.
- Don't use "Upload" wording for grade files, avatars, or live-status claims the app doesn't check.
