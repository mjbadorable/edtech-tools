---
name: EdTech Tools
description: Local-first academic operations tools in crimson and gold.
colors:
  crimson: "#a3132b"
  crimson-deep: "#87101f"
  crimson-dark-theme: "#b8182f"
  crimson-dark-theme-hover: "#cc2239"
  hero-from: "#a3172f"
  hero-to: "#6e0c1d"
  hero-from-dark: "#8a1428"
  hero-to-dark: "#4e0b17"
  gold: "#f3c14e"
  gold-on-crimson: "#f7c64f"
  gold-light-fill: "#e8a317"
  gold-ink-light: "#8a5300"
  gold-soft: "#fdf0d2"
  cream: "#fff4e6"
  paper: "#faf6f1"
  paper-raised: "#ffffff"
  paper-s2: "#f6efe7"
  paper-s3: "#eee5da"
  paper-track: "#e6dacd"
  ink: "#1d1113"
  ink-2: "#47383a"
  ink-3: "#5b4a4c"
  ink-4: "#73605f"
  maroon-black: "#0f0a0b"
  maroon-s1: "#1a1213"
  maroon-s2: "#211617"
  maroon-s3: "#291c1e"
  maroon-track: "#352527"
  ink-dark: "#f7f1ee"
  ink-dark-2: "#ddd0cd"
  ink-dark-3: "#b5a4a2"
  ink-dark-4: "#9a8886"
  status-live: "#10b981"
  status-in-progress: "#3b82f6"
typography:
  display:
    fontFamily: "Manrope, Inter, system-ui, sans-serif"
    fontSize: "3.5rem"
    fontWeight: 800
    lineHeight: 1.04
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Manrope, Inter, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Manrope, Inter, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Inter, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.65
  label:
    fontFamily: "Inter, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.4
rounded:
  hero: "28px"
  card: "20px"
  tile: "14px"
  pill: "9999px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "20px"
  lg: "28px"
  section: "64px"
components:
  button-primary:
    backgroundColor: "{colors.crimson}"
    textColor: "{colors.paper-raised}"
    rounded: "{rounded.pill}"
    height: "44px"
    padding: "0 20px"
  button-primary-hover:
    backgroundColor: "{colors.crimson-deep}"
  button-hero:
    backgroundColor: "{colors.cream}"
    textColor: "{colors.hero-to}"
    rounded: "{rounded.pill}"
    height: "48px"
    padding: "0 24px"
  button-secondary:
    backgroundColor: "{colors.paper-s3}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    height: "36px"
    padding: "0 14px"
  card-tool:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "28px"
  badge-planned:
    backgroundColor: "{colors.gold-soft}"
    textColor: "{colors.gold-ink-light}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
---

# Design System: EdTech Tools

## Overview

**Creative North Star: "The Crimson Hall"**

An institutional crimson-and-gold home for academic tools, where the privacy promise is the hero rather than decoration. The homepage leads with a single deep-crimson field holding the headline and a polished gold torus knot. Everything below it sits on calm, warm-tinted surfaces: warm paper in light mode, maroon-black in dark. The tools (Grade report, QA tracker) are Operate surfaces. They inherit the palette as precision rather than spectacle: crimson for the one primary action, gold sparingly, and status colors kept purely functional.

The world rejects the generic SaaS hero: no ribbons, glows, stock device art or eyebrow badges. Claims stay truthful. There's no "upload" language for grade files and no sign-in or avatar chrome, because the product has no accounts.

**Key Characteristics:**
- One committed crimson field per page at most (the homepage hero); elsewhere crimson marks only primary actions and progress.
- Gold is the rare voice: the word "never", check marks, the knot, focus rings and links in dark mode.
- Warm-tinted neutrals in both themes; nothing is pure gray.
- Manrope headings over Inter body; flat surfaces separated by tone and hairlines.

## Colors

A crimson-and-gold institutional palette over warm paper (light) or maroon-black (dark), with status hues kept separate from the brand.

### Primary
- **Crimson** (#a3132b light / #b8182f dark): primary buttons, active progress bars, completed phase steps, tool icon discs, and links in light mode. White text on it is 7.8:1 (light) and 6.5:1 (dark).
- **Crimson Deep** (#87101f light / #cc2239 dark): hover state of primary actions.
- **Hero Field** (radial #a3172f → #6e0c1d light; #8a1428 → #4e0b17 dark): the homepage hero background only.

### Secondary
- **Gold** (#f3c14e; #f7c64f on crimson): emphasis word, trust checks, the 3D knot, focus rings, links and gold-ink text in dark mode (11:1 on maroon surfaces). Use gold as *text* only on dark or crimson grounds.
- **Gold Ink** (#8a5300 on light): gold-colored text on light surfaces (5.9:1). **Gold Soft** (#fdf0d2 light / #3a2a0c dark) is its badge and highlight fill.
- **Cream** (#fff4e6): the hero's primary button fill, with crimson text (8.5:1).

### Neutral
- **Warm Paper** (#faf6f1) page background, with **raised** (#ffffff), **s2** (#f6efe7), **s3** (#eee5da) and **track** (#e6dacd) surfaces.
- **Maroon-Black** (#0f0a0b) dark background, with **s1** (#1a1213), **s2** (#211617), **s3** (#291c1e) and **track** (#352527).
- **Ink ladder, light:** #1d1113, #47383a, #5b4a4c, #73605f (the lightest is 5.5:1 on paper). **Dark:** #f7f1ee, #ddd0cd, #b5a4a2, #9a8886 (the lightest is 5.5:1 on s1).

### Named Rules
**The Status Is Not Brand Rule.** Status colors (green "Live" and "Done", blue "In progress", rose for "Open" and errors) never take on brand crimson or gold, and brand colors never signal status.

**The Gold Scarcity Rule.** Gold appears in only a few small places per screen. It never fills large areas and is never used as text on light backgrounds (use Gold Ink).

## Typography

**Display Font:** Manrope (600, 700, 800; self-hosted by next/font), falling back to Inter.
**Body Font:** Inter, with system fallbacks.

**Character:** Manrope's rounded geometric weight gives headings an institutional confidence; Inter carries every label, table and form.

### Hierarchy
- **Display** (800, 2.5rem → 3.5rem, line-height 1.04, -0.03em): the homepage hero headline only.
- **Headline** (700, 1.5–1.75rem, -0.02em): section headings ("Tools", page titles).
- **Title** (700, 1.25rem): card and panel headings. All h1–h3 use Manrope globally.
- **Body** (400, 14–16px, line-height 1.6–1.7): descriptions and guarantees, capped around 65ch.
- **Label** (600, 12px): badges and meta lines. Never below 12px.

## Layout

A centered column up to 1240px with 24px gutters (16px on phones). The homepage stacks a hero, tools and "About your data" with 56–64px between sections. Tool cards sit in a 1 → 2 → 3 column grid with 20px gaps. The hero is two columns at 1024px and wider (text 1.15fr, knot 0.85fr) and a single centered column below that. The 3D knot loads only at 1024px and wider. The QA tracker uses one 36px toolbar row above each list, with the status filter inside the list box header.

## Elevation & Depth

Depth comes from tone, not shadow. Surfaces step up the warm neutral ladder and separate with 1px warm hairlines (`ring-inset` at `--hair`). The few shadows are functional: menus (`0 20px 48px var(--qa-shadow)`), the hero's cream button (`0 8px 24px -12px rgb(0 0 0 / .5)`), and the hero's inner bevel (`inset 0 1px 0 rgb(255 255 255 / .08)`).

### Named Rules
**The Flat Card Rule.** Cards are flat tonal panels with a hairline. No drop shadows at rest and no nested cards.

## Shapes

Generous, friendly radii on a strict ladder: hero 28px, cards 20px, tiles and inner panels 14px, and pills (buttons, badges, segmented controls) fully rounded. Icon discs are circles: 48px on homepage cards, 44px for icon buttons.

## Components

- **Primary button:** a crimson pill, 44px tall (36px in compact toolbars), white label; hover deepens; press scales to 0.97.
- **Hero button:** a cream pill with crimson text, 48px; the secondary hero action is a ghost pill with a white 35% inset ring.
- **Tool card:** a flat raised panel with a crimson icon disc, a Manrope title, gold-ink check bullets, and an "Open tool" pill that fills crimson on card hover. Planned tools use the s2 surface, a muted disc and a gold-soft "Coming next" badge, with no link.
- **Badges:** "Live" is a green dot on s2 with ink-2 text; "Coming next" is gold-soft with gold ink.
- **QA toolbar:** segmented controls (s3 track with a raised selected segment), the Category dropdown, search, view switch, and a primary action; focus rings use `--qa-link` (crimson in light, gold in dark).
- **Hero knot:** a polished gold metal torus knot (metalness 1, roughness 0.2, light iridescence) lit by RoomEnvironment. It floats, turns toward the pointer, and draws a still frame under reduced motion.

## Do's and Don'ts

**Do**
- Use crimson for the single primary action in a region, and for progress.
- Keep gold rare: one emphasis word, checks, focus, and the knot.
- Check every text pair at 4.5:1 or better, in both themes.
- Keep claims truthful: "Open Grade report", "read in your browser", and "Coming next" for unreleased tools.

**Don't**
- Don't add ribbons, glows, gradient text, stock device art, or eyebrow badges above headings.
- Don't show avatars, sign-in states or "online" indicators; there are no accounts.
- Don't use "Upload" in grade-file marketing copy, or link to destinations that don't exist (Quick Access, Contact).
- Don't recolor status pills with brand crimson or gold.
