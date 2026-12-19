# PLAN

**Current phase:** 12 — Deployment (Render + Neon, D-29) · **Status:** config ready; waiting for user OK to commit + push, then accounts + deploy. No write owner.
**Phases 2–9:** done (2026-12-19), run continuously at the user's request.

## Status by phase

| Phase                                                        | Owner                                 | Status      | Evidence                                                    |
| ------------------------------------------------------------ | ------------------------------------- | ----------- | ----------------------------------------------------------- |
| 0–1 Environment, design, Codex review                        | Claude / Codex review                 | done        | docs/01, DECISIONS D-01..D-15                               |
| 2 Workspace, tooling, contracts, Docker DB                   | Claude                                | done        | `npm run check` passes                                      |
| 3 Prisma schema, migration, seed                             | Codex (code) + Claude (applied to DB) | done        | migration applied to dev + test DB; seed idempotent         |
| 4–5, 7 Backend endpoints, validation, errors, OpenAPI, tests | Codex                                 | done        | 33 integration tests pass against PostgreSQL                |
| 4, 6, 7 Frontend (table, filters, forms, dialogs, details)   | Claude                                | done        | 12 web tests; browser E2E checklist passed                  |
| 8 Cross-review                                               | Claude ↔ Codex                        | done        | backend: 1 fix (error logging); frontend: 10 findings fixed |
| 9 README + learning docs 00–16                               | Claude (Codex accuracy review)        | done        | see LOG                                                     |
| 10 Department CRUD challenge                                 | **User**                              | not started | docs/16-practical-exercises.md                              |
| 11 Authentication                                            | Claude (design, web) + Codex (api)    | done        | 47 API + 39 web tests; browser + production smoke checks    |

## Write ownership

Nobody holds write ownership. When the user starts Phase 10, the user owns all files they touch; agents review read-only on request.

## Open items / known limitations

- Route-change focus management not implemented (warm-up exercise). No automated browser E2E.
- `npm audit`: 3 high in Prisma CLI's `effect` dependency (dev only; fix would downgrade Prisma).
- Web bundle 812 kB (242 kB gzip); acceptable for internal tool, see docs/13.
- Codex sandbox cannot reach the DB (D-18): DB-dependent verification is done by Claude.
