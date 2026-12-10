<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Recent changes (read before editing /qa-tracker)

See `docs/handoff-qa-tracker-claude.md` for what changed most recently in the QA System Tracker: the bug log scroll box, drop-up menus, system rename and module health. Two key rules:
- Scroll containers that hold a `QaMenu` need `data-qa-scroll`.
- Changes under `convex/` need `npx convex deploy` for production; Vercel doesn't deploy Convex.
