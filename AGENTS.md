<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Context Pointers

- **Naming domain concepts or modules:** read `GLOSSARY.md`.
- **Editing `/qa-tracker` or `/grade-report`:** read `docs/handoff-qa-tracker-claude.md` for scroll-box (`data-qa-scroll`), portal, approval-pipeline, and PDF layout invariants.
- **Changing UI, tokens, or layout:** read `DESIGN.md` ("The Operations IDE") and `PRODUCT.md`.
- **Running `/code-review` or pre-deploy audits:** read `CODING_STANDARDS.md`.
- **Changing `convex/`:** deploy Convex (`npx convex deploy --yes`) before pushing frontend changes to Vercel; Vercel does not deploy Convex.
