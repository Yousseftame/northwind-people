# Codex brief — Backend implementation (Phases 3, 4, 5, 7 backend part)

You have WRITE access for this task. Do not call ask-claude or any other agent.

## Project context

Learning-focused Employee Management System (React dev learning backend). npm-workspaces monorepo, already installed:

- `packages/contracts` (`@ems/contracts`, built to dist): Zod 4 schemas + types — the API contract. READ `packages/contracts/src/*.ts` first; use these schemas for validation and as the OpenAPI source. Do NOT redefine them.
- `apps/api` (`@ems/api`): only `package.json`, `tsconfig.json`, `tsconfig.build.json`, `.env`, `.env.test`, `.env.example` exist. You build everything else.
- Design: `docs/01-system-design.md` (contract, error codes, acceptance criteria A1–A10), `docs/02-project-structure.md` (folder layout), `.ai-handoff/DECISIONS.md` (D-01..D-15). Follow them; if you must deviate, explain why in your final answer.
- Postgres 18 runs in Docker at 127.0.0.1:5432 (dev DB `employee_management`, test DB `employee_management_test`). **Your sandbox cannot open network connections**, so you cannot run migrations, seed or the integration tests. Claude will run them after you finish. Write them so they work first time.
- Versions installed: express 5.3, prisma/@prisma/client/@prisma/adapter-pg 7.10.1, pg 8.23, zod 4.6.7, @asteasolutions/zod-to-openapi 9.3, swagger-ui-express 5, helmet 9, cors 2.8, pino 10, pino-http 11, pino-pretty 13, dotenv 18, tsx 4.23, vitest 5.1, supertest 7.3, TypeScript 5.9.3, Node 26. You cannot install packages (no network); if something is truly missing, say so.

## Files in scope (you may create/modify)

- `apps/api/**` EXCEPT `.env`, `.env.test`, `.env.example` (read-only) and the `dependencies`/`devDependencies` of `apps/api/package.json` (you may edit `scripts` and add a `"prisma"` config key only if Prisma 7 needs it).

## Out of scope (do not modify)

`apps/web/**`, `packages/**`, root config files (package.json, eslint.config.js, tsconfig.base.json, compose.yaml), `docs/**`, `.ai-handoff/**`, `CLAUDE.md`, `AGENTS.md`. If the contract needs a change, describe it in your answer instead.

## What to build

1. **Prisma 7**: `apps/api/prisma/schema.prisma` + `apps/api/prisma.config.ts`.
   - generator `prisma-client`, output `../src/generated/prisma` (gitignored), ESM; relative imports in our code use `.js` extensions (NodeNext) — configure the generated client so it compiles with `tsc` (NodeNext) and runs under `tsx` and `node dist/server.js`.
   - Models per ERD in docs/01 §4: `Department` (`departments`), `Employee` (`employees`), enum `EmploymentStatus`. `String @id @default(uuid(7)) @db.Uuid`; FK `departmentId @db.Uuid` with `onDelete: Restrict`; `email @unique` varchar(254); `hireDate DateTime @db.Date`; `createdAt @default(now()) @db.Timestamptz(3)`, `updatedAt @updatedAt @db.Timestamptz(3)`; varchar lengths from docs; `@@index([departmentId])`; department `name @unique`. snake_case table/column names via `@@map`/`@map`.
   - `prisma.config.ts`: schema path, migrations path, seed command (`tsx prisma/seed.ts`), datasource URL from `DATABASE_URL`. If `DATABASE_URL` is already set in the environment it must win (tests rely on this); otherwise load `apps/api/.env`.
   - **Initial migration without a DB**: generate it offline with `prisma migrate diff` (from empty to the schema, `--script`; check `npx prisma migrate diff --help` for Prisma 7 flag names) into `prisma/migrations/<UTC timestamp>_init/migration.sql`, plus `prisma/migrations/migration_lock.toml` (provider = "postgresql").
2. **Seed** `prisma/seed.ts`: 8 departments (Engineering, Product, Design, Marketing, Sales, Customer Success, Finance, People Operations) and ~60 realistic, diverse, fictional employees (domain `northwind.example`), mixed statuses (~80% ACTIVE), hire dates 2015–2026, a few with null phone, a couple of future hire dates. Deterministic (no randomness, no faker). **Idempotent and non-destructive**: upsert departments by name and employees by email; never delete. Print a short summary.
3. **API code** under `apps/api/src/` following docs/02:
   - `config/env.ts`: Zod-validated env (NODE_ENV development|test|production, HOST default 127.0.0.1, PORT default 4000, CORS_ORIGIN comma list, LOG_LEVEL, DATABASE_URL required). Fail fast with a clear message that never prints secret values.
   - `lib/prisma.ts` (single PrismaClient with `PrismaPg` adapter), `lib/logger.ts` (pino; pretty in development only), `lib/errors.ts` (`AppError` with status/code/message/details + helpers).
   - `middleware/`: request id (new UUID per request, `X-Request-Id` response header), pino-http request logging **without bodies or query strings** (log method, path, status, duration, requestId), `validate` (params/query/body using contract schemas; Express 5 `req.query` is read-only — store parsed values in a typed way without `any`), 415 check for POST/PATCH without JSON content type, notFound, central errorHandler (body-parser JSON syntax → 400 INVALID_JSON, too large → 413, AppError → its status, everything else → 500 INTERNAL_ERROR with generic message; never send stack traces or DB details; include `requestId`).
   - `app.ts` exports `createApp()` (no listen): `x-powered-by` off, helmet, cors (allowlist from env, expose `Location` and `X-Request-Id`), `express.json({ limit: "100kb" })`, routes under `/api/v1`, Swagger UI at `/api/docs` and raw spec at `/api/openapi.json` (relax helmet CSP only for the docs route if needed).
   - `server.ts`: listen on HOST:PORT, log URLs; graceful shutdown on SIGINT/SIGTERM (stop accepting, close server, `$disconnect`, force-exit after 10 s).
   - `modules/health/health.routes.ts`: `GET /health` → `SELECT 1`; 200 `{status:"ok",db:"ok"}` or 503 SERVICE_UNAVAILABLE.
   - `modules/departments/` routes + service: `GET /departments` sorted by name.
   - `modules/employees/` routes → controller → service + `employee.mapper.ts`:
     - list: tokenized search exactly as docs/01 §5 (every whitespace token matches firstName OR lastName, case-insensitive; OR whole term in email). Verify whether Prisma `contains` treats `%`/`_` literally; escape if not. Filters, sort mapping (`department` → department.name), always secondary `id asc`, `findMany` + `count` in one `$transaction` with `isolationLevel: RepeatableRead`. meta.totalPages = ceil(total/limit) (0 when total is 0).
     - get by id (null → 404), create (201 + `Location` header), patch (only provided fields; never defaults), delete (204).
     - Write scalar `departmentId` (no nested connect). Map Prisma errors **per operation**: P2002 on email → 409 EMAIL_TAKEN (other P2002 → rethrow); P2003 on department FK → 400 VALIDATION_ERROR with detail path `departmentId`; P2025 on update/delete → 404. With the pg driver adapter, error `meta` may be shaped differently from the classic engine (e.g. under `meta.driverAdapterError`): make the detection robust to both and keep it in one small helper.
     - stats: total, byStatus (all 3 keys, zero-filled), byDepartment (every department incl. zero, sorted by name) — use `groupBy`, not loading all rows.
     - Register `/employees/stats` BEFORE `/employees/:id`.
   - `docs/openapi.ts`: OpenAPI 3.1 document generated with zod-to-openapi v9 from the contract schemas: all 8 endpoints, params, query, bodies, responses and error responses.
4. **Tests** `apps/api/tests/` + `apps/api/vitest.config.ts`:
   - Load `.env.test`; `fileParallelism: false`.
   - Global setup safety guard (D-11): parse DATABASE_URL, require db name exactly `employee_management_test`, then confirm `SELECT current_database()`; abort otherwise. Then apply migrations to the test DB (`prisma migrate deploy` with that env). Truncate tables between tests (guarded). Seed minimal fixtures per test via Prisma.
   - Cover at least: health; departments list; create valid (201, Location, normalised email, default ACTIVE, persisted in DB); invalid input (per-field details); unknown fields; invalid JSON; 415; duplicate email (incl. different case) → 409; **concurrent duplicate** (Promise.all of two POSTs → exactly one 201 and one 409); unknown departmentId → 400 on `departmentId`; get one; malformed id → 400; missing id → 404; full update; partial update; **PATCH on a TERMINATED employee changing only firstName keeps TERMINATED**; phone cleared with null; empty PATCH → 400; PATCH duplicate email → 409; delete → 204 then 404; delete missing → 404; search (single token, two tokens "first last", email, case-insensitive, literal `%`); filter by department; filter by status; combined filters + search; sorting asc/desc incl. `department` and tie-break determinism; pagination meta (total, totalPages, page beyond last, totalPages 0); invalid pagination (limit 0, 101, page "abc", repeated param, unknown sortBy) → 400; stats accuracy incl. zero-filled; `/employees/stats` not captured by `/:id`; 404 JSON for unknown route.
5. Keep code beginner-readable: small functions, short comments explaining _why_, no `any`, no repository layer, no DI container.

## Verification you must run (and report honestly: passed / failed / not run)

- `npm run prisma:generate -w @ems/api`
- `npm run typecheck -w @ems/api`
- `npx eslint apps/api` (from repo root)
- `npm run build -w @ems/api`
- The migrate-diff command you used.
  Tests/migrations/seed need the DB → mark them "not run (sandbox)".

## Expected output (final answer)

1. Files created (one line each). 2. Commands run + results. 3. Deviations from the design and why. 4. Anything you are unsure about that Claude should check first when running the DB tests (e.g. adapter error metadata). Keep it under 600 words.
