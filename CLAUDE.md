# Employee Management — project instructions (Claude)

Global team rules in `~/.claude/CLAUDE.md` still apply. This file adds project specifics.

- Read `.ai-handoff/PLAN.md` first. It names the current phase and who owns write access to which files.
- Claude: lead, architecture, frontend (`apps/web`), docs, integration, reviews of Codex work.
- Codex: backend implementation (`apps/api`), backend tests, reviews of Claude work.
- One writer per file set at a time. Log every handoff/review in `.ai-handoff/LOG.md` (append only).
- Record non-trivial decisions in `.ai-handoff/DECISIONS.md`.
- This is a teaching project: keep code simple and explicit; update the matching `docs/` file when behavior changes.
- Never run destructive DB commands against the dev database without the user's approval. Tests use `*_test` DBs only.
- No secrets in Git or in `.ai-handoff/`. Use `.env` (gitignored) and keep `.env.example` current.
- Pause for user review at the end of every phase.
