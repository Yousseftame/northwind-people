# Employee Management — project instructions (Codex)

- Read `.ai-handoff/PLAN.md` first. Only edit files your current task lists as in scope.
- Codex owns backend implementation (`apps/api`) and backend tests; Claude owns `apps/web`, docs and architecture.
- Never call `ask-claude` from inside a task Claude delegated to you (no recursive delegation).
- Follow the contract in `docs/01-system-design.md` and decisions in `.ai-handoff/DECISIONS.md`. If you disagree, say so in your final answer instead of silently deviating.
- Tests must only ever use a database whose name ends in `_test`.
- Keep code explicit and beginner-readable: no repository layer, no DI containers, no clever generics.
- Before reporting done: run typecheck, lint and the relevant tests, and report real results (passed / failed / not run).
- Append a short entry to `.ai-handoff/LOG.md` describing what you changed and verified.
- No secrets in any committed file.
