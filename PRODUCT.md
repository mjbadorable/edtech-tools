# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **EdTech office staff** at a university who turn MasterSoft gradebook Excel exports into reports, and who QA-test the school's internal systems (e.g. WFDMS). They are the people opening these tools day to day.
- **Readers of the outputs**: the VPAA and college deans receive the A4 grade-encoding PDFs; developers and the EdTech team read the QA tracker (milestones, test cases, defects, meeting minutes).
- _Inferred_: users work on office desktops and laptops, sometimes on phones; not all are technical.

## Product Purpose
A small suite of academic-operations tools. The **Grade Encoding Report** reads MasterSoft exports in the browser and produces VPAA-ready PDFs, showing faculty and college completion. The **QA System Tracker** keeps timelines, manual test matrices, defects and minutes for each system under test. Success means reports get made quickly, and nobody worries about where student data went.

## Positioning
Local-first is the architecture, not a setting: grade files are parsed in the browser and never uploaded, with no accounts and no telemetry. A cloud dashboard can't honestly make that claim.

## Operating Context
- Grade report: raw MasterSoft Excel exports in, A4 PDFs out, with an institutional letterhead (stored in IndexedDB) and signatories (localStorage).
- QA tracker: shared Convex backend, gated by a passcode; data is shared across the team.
- Deployed on Vercel (edtech-tools.vercel.app).

## Capabilities and Constraints
- Grade data never leaves the browser. The QA tracker is the one tool that stores data on a server (Convex), behind a passcode.
- There are **no user accounts**. Never show avatars, sign-in states, or "online" indicators.
- The NEO LMS Account Migration tool is planned, not released.
- Light and dark themes are both supported (user-confirmed 2026-12-10).

## Brand Commitments
- Name: **EdTech Tools**.
- Colors: **crimson and gold**, the official institutional colors of the University of San Agustin (user-confirmed 2026-12-10).
- Voice: plain, factual, and reassuring about privacy. Claims stay truthful: no "Upload" language for grade files.

## Evidence on Hand
- `public/logo.png` (site icon).
- Real product copy: the privacy guarantees on the homepage, and the tool descriptions.
- **Absent, never fabricate**: testimonials, usage numbers, a support contact or help desk, product screenshots for marketing, and a laptop or device illustration.

## Product Principles
1. Privacy is shown, not just claimed: say where data lives, in plain words, right where people decide.
2. Every link goes somewhere real; planned features are labeled as planned.
3. Tools first: the homepage gets people into a tool in one click.
4. Readable by everyone on campus: contrast and size suit older eyes and office monitors.

## Accessibility & Inclusion
- Text contrast at least 4.5:1, interactive targets at least 40px, and reduced motion respected (the hero 3D knot draws a still frame).
