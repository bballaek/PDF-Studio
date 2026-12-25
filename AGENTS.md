<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Project rules

## Working on it

- Use `pnpm` only. Don't run `npm install`.
- Before saying a change is done, run `pnpm check` (types, lint, tests, production build).
- Preview with the `pdf-dev` config in `.claude/launch.json`, which attaches to the owner's `pnpm dev` on port 3000 and updates without a restart. Use `pdf-dev-start` only if nothing is listening there. Use `pdf-prod` only to check a finished build.
- Open your own browser tab for tests. The owner is often using the one that's already open.

## Interface

- Interface copy is in English. Keep the Thai fonts and Thai text support, including Thai numerals and Thai text in exported PDFs.
- Content on every page is at most 900px wide with 24px side padding. Once a file is open, every tool is a full-screen editor (`EditorShell` in `app/page-function/editorParts.tsx`, page previews from `pageViewer.tsx`) with its settings and action in a drawer. QR Code Generator opens straight into it.
- A change to something several pages share applies to all of them, unless the request says "this page" or names one. Then change only that page and say which others share it.
- All primary actions share one style (black with rounded corners, the `--color-action-*` tokens). When one changes, change the others with it.
- The owner has repeatedly removed extra card boxes, divider lines and hover borders. Don't add new ones unasked.
- Design tokens (colour, type, spacing, radius, shadow, motion) live in `app/tokens.css`, copied from the `w-components` project. Use them instead of literal values.
- Icons the owner supplies as SVG go in `app/page/FileIcons.tsx`, drawn with `currentColor`.
