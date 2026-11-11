# EdTech Tools UI/UX Master Design System Specification (DESIGN.md)
# Framework: UI-UX-Pro-Max (data-dense-dashboard + dark-mode-oled) & VoltAgent/official-design-md (Linear/Vercel standard)

## 1. Visual Vibe & Philosophy
- **Aesthetic:** High-Density Executive Terminal (Linear / Vercel software-craft).
- **Zero AI Slop:** No random purple/violet glow, no colored border outlines on dark cards, no generic floating bubbly boxes, no gradient soup.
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
