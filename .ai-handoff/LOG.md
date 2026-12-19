# LOG (append-only)

## 2026-12-19 — Phase 0: environment & agents

- Node v26.14.0 (LTS), npm 11.21.3, Git 2.39.3, macOS 14.1 x86_64. **Missing:** Docker, PostgreSQL (`psql`), Homebrew.
- `ask-codex` found at ~/.local/bin; codex-cli 0.179.0-alpha.5.1. Read-only ping returned "CODEX OK", correct cwd, sandbox `read-only` (~8 s).
- Project folder was empty; no prior Git repo or user work to preserve.
- Version facts: npm `latest` prisma = 8.0.0-rc.45 (RC) → stable 7.10.1; typescript latest 7.1.2 but typescript-eslint peer `<6.1.0`.

## 2026-12-19 — Phase 1: design + Codex review

- Claude drafted docs/01-system-design.md, docs/02-project-structure.md, DECISIONS D-01..D-11, docs/00-learning-roadmap.md, CLAUDE.md, AGENTS.md.
- Handoff: Codex read-only architecture review. Verdict: "Approve with revisions". 2 blockers, 9 should-fix/nice-to-have.
- Accepted all 11 findings after checking them: test-DB guard by exact name + current_database() (D-11); PATCH-without-defaults (D-13); TS pin (verified peer range, D-12); full Prisma 7 build path (D-02); per-operation Prisma error mapping; REPEATABLE READ list+count; tokenized search + literal %/_; explicit native types; 415/503 codes, root-level error path, zero-count stats; contracts wiring via dist exports; lean health/departments layers, loopback binding, no PII in logs (D-15).
- Claude's own change: hire date may be up to 1 year in the future (D-14).
- To verify in Phase 5 with real tests: Prisma `contains` escaping of %/_, P2002/P2003 metadata from the pg adapter.
- No code written; no tests run (nothing to test yet).

## 2026-12-19 — Prerequisite update

- User installed Docker Desktop: docker 29.10.2, Compose v5.8.1, `docker info` OK (8 CPUs). Phase 3 blocker resolved. psql not needed on host (use `docker compose exec`).

## 2026-12-19 — User approved architecture; asked for continuous execution of remaining phases

### Phase 2 (Claude)

- git init (no commits). npm workspaces, TS 5.9.3, ESLint 10 flat config, Prettier, compose.yaml (postgres:18-alpine, 127.0.0.1:5432, init script creates `employee_management_test`).
- `packages/contracts` (Zod 4): request/response schemas, enums, PATCH-without-defaults verified by script.
- npm 11 allowScripts: approved prisma, @prisma/engines, esbuild; scarf left blocked.
- Fixed wrong version guess for zod-to-openapi (9.3.0, not 8.x).

### Phases 3–5, 7 backend (Codex, --write, brief: .ai-handoff/briefs/codex-backend.md)

- Codex sandbox has no network (EPERM to 127.0.0.1:5432) → Codex generated the init migration offline with `prisma migrate diff`; ran generate/typecheck/eslint/build (all passed).
- Claude ran: `db:deploy` (dev) OK; seed twice → 8 departments / 60 employees (idempotent); **33/33 API tests passed first run** against the test DB.
- Claude verified env precedence (.env never overrides test DATABASE_URL) and that the dev DB held no test rows.

### Claude review of Codex backend

- Fixed: 500 errors logged only the error name → now `{ err }` with message + stack (server-side only).
- Improved seed job titles (36 distinct); dev DB employees truncated once (seed-only data) and re-seeded.
- Doc note: status column is named `status` in SQL.

### Frontend (Claude)

- shadcn CLI generated components with a broken `cn` import path and an unneeded `next-themes` dep → fixed/removed.
- React Compiler lint caught a component defined during render (FieldError) → moved to module level.
- Browser E2E (real API + PostgreSQL): list, debounced search (1 request), filters + page reset, sort, create with field errors, 409 on duplicate email (case-insensitive), partial PATCH, details page, delete last row on last page → previous page, invalid id → not found, Swagger UI, persistence across DB + API restart, cURL error cases, CORS allowlist.

### Codex read-only review of frontend (brief: .ai-handoff/briefs/codex-frontend-review.md)

- 10 findings (3 bug, 6 should-fix, 1 nit); all accepted after verification and fixed: search reset race, DELETE 404 cache cleanup, dismiss-while-pending, placeholder interactivity, department load error, select refs, focus restoration (+ dropdown trigger tracing), api-client 204/abort handling, strict ISO dates in response contract, deep-link page size.
- Added api-client tests; re-verified race fix and focus restore in browser.

### Phase 9 (Claude)

- README + docs 03–16 written; docs 01/02/DECISIONS synced with implementation (D-16..D-20).
- `npm run check` → exit 0: typecheck, lint, 33 API + 12 web tests, builds.

### Codex read-only docs accuracy review

- 12 findings, all verified and fixed. Most important: fresh clone could not seed/run because the Prisma client and contracts dist are gitignored → added root `npm run setup` (also runs before `dev` and `test`); a `postinstall` was rejected because `prisma generate` fails without DATABASE_URL (verified).
- Others: required env vars (no defaults), preview port 4173 needs CORS, blank search semantics, provider location, migrate command, Supertest does open a loopback port, POST idempotency wording, staleTime vs gcTime, compilable test example, stats query count, deployment artifacts.
- Fresh-setup simulation (deleted generated client + contracts dist → setup → deploy → seed) passed. Only `.env*.example` files are trackable by Git.

## 2026-12-19 — Phase 11 Authentication started (user: "Add login first, then deploy… make sure it will be perfect in front and back")

- Claude: design D-21..D-27; contracts `auth.ts` + 4 error codes; installed cookie-parser, express-rate-limit, @types/cookie-parser (Codex has no network).
- Handoff → Codex (--write, apps/api only): `.ai-handoff/briefs/codex-auth-backend.md`.

### Phase 11 — Codex backend implementation (--write, apps/api)

- Codex: schema + offline migration (`--from-schema/--to-schema`, Prisma 7 needs a shadow DB for `--from-migrations`), auth module, scrypt, middleware, rate limits, SPA serving, OpenAPI tags + cookie scheme, seed users, CLIs, tests. Offline typecheck/eslint/build passed; DB tests not runnable in its sandbox.
- Claude ran: migration on dev (additive: users, sessions), seed (2 demo users from gitignored SEED_* passwords), **47/47 API tests passed first run**.
- Claude review of backend: correct overall (Codex also handled a login-vs-password-reset race with SELECT … FOR UPDATE). 1 fix by Claude: SPA fallback served index.html for missing asset files (/assets/old.js → 200 HTML) → now 404; test added.

### Phase 11 — Claude frontend

- Vite proxy + relative API URL (same origin), auth API/hooks, RequireAuth/RequireGuest, login page, user menu, role-based UI, global 401 handling, safeRedirect (open-redirect protection). Moved Query Devtools button (covered the user menu).

### Codex read-only review of frontend auth

- 6 findings (3 bug, 3 should-fix), all valid and fixed (D-28): cross-tab identity, logout failure honesty, stale 401 after re-login, password in mutation cache, private data after expiry, sticky logout reason.

### Verification

- Browser (dev): redirect to login, wrong password, admin login, httpOnly cookie not readable by JS, logout → clean /login, deep link → login → back to target, viewer read-only UI, viewer DELETE via fetch → 403, no cookie → 401, foreign Origin → 403, session revoked in DB → "Your session has ended", cross-tab sign-out.
- Production smoke (NODE_ENV=production, API serving web/dist): SPA renders under helmet CSP, `__Host-ems_session; HttpOnly; Secure; SameSite=Lax; Max-Age=604800`, immutable asset caching, missing asset 404, RateLimit headers.

## 2026-12-19 — Phase 12 Deployment started (user: "now i want to deploy front and back")

- Project moved by the user to ~/projects/employee-management (app copy skipped .env files and .git; Claude copied the 3 .env files; nothing had been committed, so no history lost; `git init` re-run, still no commit).
- User chose Render + Neon free (D-29). Claude wrote `render.yaml`, docs/14 step-by-step, README pointer.
- Rehearsal (Claude): clean copy of trackable files only → `npm ci --include=dev && npm run build && db:deploy` (test DB) → exit 0; production start served SPA + API; `DATABASE_URL=… user:create` wrote only to the named DB.
- No Codex handoff: config + docs only (Claude's area), no application code changed.
