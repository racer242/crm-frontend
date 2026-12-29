Each iteration WITH NEW FUNCTIONALITY commit the changes to Git with a short English message in one line using `git add .`.
Never read `.skip-read` folder content anywhere.
Always use LF (\n) line endings. Never output CRLF (\r\n).
Create log files inside `logs/` folders.
Create temp files inside `tmp/` folders.
If you started a dev server for testing or debugging, kill its process when your work is done — never leave a running server behind.
Keep `docs/protocol` in sync: every add/change/delete/rename of core queries or page layouts must be mirrored into the protocol in the same iteration — `queries/*.yml` via `node tmp/gen-dump-queries.js`, `layouts/*.json` (auto-updated by `tmp/gen-import-layouts.js` on import), plus a changelog entry in `docs/protocol/README.md`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
