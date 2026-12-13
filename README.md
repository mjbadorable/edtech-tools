# EdTech Tools

**Local-First Academic Operations & Reporting Suite** · University of San Agustin (Iloilo City)

> Zero-upload browser utilities for MasterSoft ERP grade auditing, VPAA executive PDF reporting, and academic workflow automation.

`edtech-tools` is a local-first Next.js toolkit built for Educational Technology operations. Institutional spreadsheets are parsed, validated, audited, and rendered into print-ready A4 VPAA reports entirely inside the browser—no student or faculty export ever leaves the device.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | Next.js 16 (App Router, static `/` and `/grade-report`), React 18, TypeScript, Tailwind CSS |
| **Data & Validation** | SheetJS `xlsx` (in-memory `.xlsx`/`.xls` parsing), Zod schema validation |
| **PDF & Document Engine** | `jsPDF` + `jspdf-autotable` (A4 VPAA report & preview modal), `pdfjs-dist` (PDF letterhead rasterizer) |
| **Local Storage & Privacy** | Browser IndexedDB (`src/lib/letterhead/`) + `localStorage` preferences (`edtech-tools-theme`, `grade-report-grouping`, `vpaa-report-signatories`) — zero server uploads |
| **Design & UI** | `DESIGN.md` Linear/Swiss Paper dual-theme system, `lucide-react`, keyboard shortcuts (`/`, `p`, `?`) |
| **Testing & CI** | Vitest (`139` tests across `7` suites), `tsc --noEmit`, GitHub Actions CI, `gitleaks` |

---

## Core Modules

- **Tool 02 — Grade Encoding Status Report (`/grade-report`):** Drag-and-drop MasterSoft `.xlsx`/`.xls` parser with university & per-college KPIs, Prelim/Midterm/Final progress bars, and `Final %` breakdown.
- **College Alignment Audit & Grouping Toggle:** Cross-checks MasterSoft `College Name` against verified program-to-college mappings (`BSIT`, `BSBA MM`, `BA COM`, `PhD`, etc.), flags mismatches and unmapped codes (`Special Class`), and toggles between **By MasterSoft Faculty College** and **By Teaching Section College**.
- **VPAA Grouped A4 PDF & In-Browser Preview:** Generates A4 portrait PDFs with bundled CICT letterhead (or custom PNG/JPG/PDF letterhead via `LetterheadModal`), configurable signatories (`SignatoriesModal`), color-coded faculty bars, and instant `blob:` modal preview.
- **Drill-Down Drawer & Dean Follow-Up:** Filter faculty by status or program (`degree-titles.ts` full-title mapping), inspect pending classes, and copy plain-text Dean follow-up summaries.

---

## Project Structure

```text
edtech-tools/
├── .github/workflows/
│   └── ci.yml                       # Node 22 CI: typecheck, vitest, next build
├── docs/                            # Design references & curriculum docs
├── memory/
│   └── MEMORY.md                    # Technical session handoffs & invariants
├── public/
│   ├── letterheads/                 # Bundled CICT A4 letterhead
│   └── logo.png                     # Official EdTech Tools mark
├── src/
│   ├── app/
│   │   ├── page.tsx                 # Tools hub (/)
│   │   ├── layout.tsx               # Theme script, metadata, capsule header
│   │   ├── globals.css              # Light (Swiss Paper) & Dark tokens
│   │   └── grade-report/            # /grade-report dashboard & DrillDownDrawer
│   ├── components/                  # Modals (PdfPreview, Letterhead, Signatories), ThemeToggle, Shortcuts
│   └── lib/
│       ├── grade-engine/            # Pure Zod parser, degree-titles, program-colleges, KPIs
│       ├── letterhead/              # IndexedDB storage, validation, PDF-to-image rasterizer
│       ├── vpaa-report/             # Pure report model, jsPDF A4 renderer, signatories, summary
│       └── shortcuts.ts             # Keyboard shortcut helpers
└── tests/                           # 7 Vitest suites (139 tests)
```

---

## System Architecture

### Grade Encoding Report Pipeline (Local-First)

```mermaid
flowchart LR
  X["MasterSoft .xlsx / .xls"] -->|SheetJS in-memory| P["grade-engine (Zod + Alignment)"]
  P -->|Faculty or Section Mode| D["/grade-report Dashboard & Drawer"]
  D -->|buildVpaaModel| M["vpaa-report Model & Summary"]
  M -->|jsPDF + IndexedDB Letterhead| PDF["In-Browser Preview & A4 PDF"]
```

### QA Tracker — Edit Milestone Component & Data Propagation

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/diagrams/qa-edit-milestone-topology-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/diagrams/qa-edit-milestone-topology-light.svg" />
  <img alt="Edit Milestone Component & Data Propagation" src="./docs/diagrams/qa-edit-milestone-topology-light.svg" />
</picture>

*Shows how the portaled Edit Milestone dialog (`TimelineSection.tsx`), custom `QaMenu` pickers (`QaMenu.tsx`), and `QaTrackerClient` connect through `qaApi.updateMilestone` (`convexRefs.ts`) to the passcode-gated Convex `updateMilestone` mutation (`convex/qaTracker.ts`).*

### QA Tracker — Modal, Escape & Convex Save Sequence

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/diagrams/qa-edit-milestone-flow-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/diagrams/qa-edit-milestone-flow-light.svg" />
  <img alt="Modal, Escape & Convex Save Sequence" src="./docs/diagrams/qa-edit-milestone-flow-light.svg" />
</picture>

*Traces opening the portaled dialog above the sticky header, intercepting `Escape` in the capture phase inside nested `QaMenu` dropdowns, and patching `qaMilestones` and `qaSystems.updatedAt` in Convex.*

---

## Run & Verify

```bash
npm install
npm run dev
```

```bash
npm run typecheck
npm test
npm run build
```
