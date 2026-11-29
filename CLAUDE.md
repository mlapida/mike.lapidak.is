@AGENTS.md

## Claude Code notes

AGENTS.md (imported above) is the single source of truth for this repo, shared with Codex. Put durable guidance there, not here; this file only holds Claude-specific notes.

- Read `docs/design.md` before any copy or visual change. No em-dashes or en-dashes in user-facing copy, ever.
- Never commit to `main`; it auto-deploys to production via Cloudflare Pages. Work on a branch and open a PR (each branch gets a Pages preview).
- Cloud sessions may not reach `cdn.glass.photo`, which `npm run build` needs. If the build fails with `fetch failed` on a Glass URL, run `npx vitest run tests/unit` and rely on the GitHub Actions **Build and test** check for the full build.
