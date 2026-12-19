# Brief for Codex — Phase 11 backend authentication (write access: apps/api only)

You are implementing authentication for an existing, working Express 5 + Prisma 7 + PostgreSQL API in an npm-workspaces monorepo (`apps/api`, `apps/web`, `packages/contracts`). This is a TEACHING project for a React developer learning backend: code must be simple, explicit, well-named, with short comments that explain WHY (not what). Match existing style (ESM, `.js` import suffixes, strict TS, Prettier printWidth 110).

READ FIRST: `.ai-handoff/DECISIONS.md` entries D-21..D-27 (the design — follow it exactly), `packages/contracts/src/auth.ts` and `common.ts` (already written by Claude: `loginSchema`, `newPasswordSchema`, `userSchema`, `authUserResponseSchema`, `ROLES`, new error codes UNAUTHENTICATED / INVALID_CREDENTIALS / FORBIDDEN / TOO_MANY_REQUESTS). Existing code to follow: `apps/api/src/app.ts`, `lib/errors.ts`, `middleware/validate.ts`, `modules/employees/*`, `docs/openapi.ts`, `tests/*`.

## Constraints

- Write ONLY inside `apps/api/` (+ you may add `apps/api/scripts/`). Do NOT edit `packages/contracts` (if you think a contract is wrong, say so in your report) or `apps/web`.
- Packages are ALREADY INSTALLED: `cookie-parser`, `@types/cookie-parser`, `express-rate-limit`. Do not add other dependencies. Use `node:crypto` scrypt for hashing (no bcrypt/argon2).
- Your sandbox has NO network/DB access. Create the migration offline: `npx prisma migrate diff --from-migrations prisma/migrations --to-schema prisma/schema.prisma --script` (check flags for Prisma 7.10 with `--help`) and save as `prisma/migrations/<timestamp>_auth/migration.sql`. Claude will apply it and run the DB tests. Run offline checks yourself: `npm run typecheck -w @ems/api`, `npx eslint apps/api`, `npm run build -w @ems/api`.
- Never put real secrets in committed files. `.env.example` gets placeholders; Claude manages the gitignored `.env` files.
- Do not call ask-claude or any other agent.

## 1. Schema (prisma/schema.prisma)

- `enum Role { ADMIN VIEWER @@map("user_role") }`
- `User` → table `users`: `id` uuid(7), `email` unique varchar(254) (stored lowercase), `name` varchar(100), `passwordHash` → `password_hash` varchar(255), `role` Role default VIEWER, `createdAt`, `updatedAt` (timestamptz(3), same pattern as Employee), relation `sessions`.
- `Session` → table `sessions`: `id` uuid(7), `tokenHash` → `token_hash` char(64) UNIQUE, `userId` → `user_id` uuid FK → users ON DELETE CASCADE, `createdAt`, `expiresAt` → `expires_at` timestamptz(3), `lastUsedAt` → `last_used_at` timestamptz(3); index on `user_id`.

## 2. Config (src/config/env.ts) — add, all validated by Zod

- `TRUST_PROXY`: default `0`; accepts a non-negative integer (number of proxy hops) → `app.set("trust proxy", n)` when > 0.
- `WEB_DIST_DIR`: optional path; when set, serve the built SPA (section 6).
- `SEED_ADMIN_PASSWORD`, `SEED_VIEWER_PASSWORD`: optional (used only by seed).
- Cookie name/secure derive from `NODE_ENV` (D-27): production → `__Host-ems_session` + Secure; otherwise `ems_session`, not Secure.
- Update `.env.example` and `.env.test.example` with commented placeholders (SEED_* lines commented out with a note "set locally, never commit").

## 3. Auth library (src/lib/password.ts, src/modules/auth/*)

- `hashPassword(plain)` / `verifyPassword(plain, stored)` with scrypt params from D-22, PHC-style string, `timingSafeEqual`, promisified scrypt with explicit `maxmem` large enough. `verifyPassword` returns false (never throws) for malformed stored hashes. Export a precomputed-at-startup `DUMMY_HASH` (lazily computed once) for the unknown-email path.
- Session tokens: `randomBytes(32).toString("base64url")`; store `sha256` hex. Constants: idle 24 h, absolute 7 days, renew `expiresAt` (= min(now+idle, createdAt+absolute)) only when `lastUsedAt` is older than 1 h.
- `auth.service.ts`: `login(email, password)` → user or throws 401 INVALID_CREDENTIALS (message "Invalid email or password"); creates session, also deletes that user's expired sessions; `logout(token)`; `findSession(token)` (returns null if missing/expired; expired rows may be deleted); `toPublicUser(user)` returns exactly `{ id, email, name, role }`.
- `auth.routes.ts` mounted at `/api/v1/auth`:
  - `POST /login` — body validated with `loginSchema` (via existing `validate`). If the request already carries a valid session cookie, revoke that session first (session fixation). Success: 200 `{ data: user }` + Set-Cookie (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age` 7 days, Secure in production). Rate limited per D-26 (`express-rate-limit`: limiter 1 keyed on `ip + ":" + normalized email` with `skipSuccessfulRequests: true`, 10 per 15 min; limiter 2 per IP, 100 per 15 min; use `ipKeyGenerator` helper for IPv6 as express-rate-limit v8 requires; `standardHeaders: "draft-8"`, `legacyHeaders: false`; handler throws/returns the standard error body with 429 TOO_MANY_REQUESTS and keeps `requestId`). Limiters must be created INSIDE `createApp()` (fresh store per app instance, so tests are isolated).
  - `POST /logout` — 204 always (idempotent), deletes the session if any, clears the cookie with the same attributes.
  - `GET /me` — 200 `{ data: user }` or 401 UNAUTHENTICATED.
- Log `info` "Login succeeded" with `userId`, `warn` "Login failed" WITHOUT the email or password. Never log cookies/tokens/passwords.

## 4. Middleware (src/middleware/auth.ts)

- `authenticate`: reads cookie (cookie-parser), loads session + user, sets `req.user` (augment Express `Request` type in a `.d.ts` or module declaration) and `req.sessionId`; otherwise throws 401 UNAUTHENTICATED "Please sign in". Renewal per section 3.
- `requireRole("ADMIN")`: 403 FORBIDDEN "You do not have permission to do this".
- `originCheck` (D-25): for POST/PUT/PATCH/DELETE, if `Origin` header is present and is not the request's own origin (`${req.protocol}://${req.get("host")}`) and not in `env.CORS_ORIGIN` → 403 FORBIDDEN "Cross-site request blocked". Missing Origin → allow (non-browser clients). Apply globally before routes.
- Protect: `/api/v1/departments` and `/api/v1/employees/*` require `authenticate`; employee POST/PATCH/DELETE additionally `requireRole("ADMIN")`. `/api/v1/health`, `/api/v1/auth/*`, `/api/docs`, `/api/openapi.json` stay public.

## 5. Users: seed + CLI

- `prisma/seed.ts`: after departments/employees, if `NODE_ENV !== "production"` and the SEED_* passwords are set, upsert `admin@northwind.example` ("Avery Admin", ADMIN) and `viewer@northwind.example` ("Vic Viewer", VIEWER) with `update: {}` (never overwrites). Validate passwords with `newPasswordSchema`. If not set, print a one-line hint and skip. Never print passwords.
- `scripts/create-user.ts` (`npm run user:create -- --email a@b.c --name "Full Name" --role ADMIN|VIEWER`) and `scripts/set-password.ts` (`npm run user:set-password -- --email a@b.c`, which also deletes ALL that user's sessions). Parse args with `node:util` `parseArgs`. Read the password twice from the terminal WITHOUT echo (node:readline; mute output while typing), or from stdin when not a TTY (one line) so it can be scripted. Validate with `newPasswordSchema` / email with contracts. Run with `tsx --env-file-if-exists=.env`. Clear errors (e.g. "A user with this email already exists").

## 6. Serving the SPA (D-23)

- When `WEB_DIST_DIR` is set: `express.static(dir, { index: false })` with long-term immutable caching for `/assets/*` (hashed filenames) and `no-cache` for `index.html`; any other `GET`/`HEAD` that does not start with `/api` and accepts HTML → send `index.html`. `/api/*` unknown routes must still return the JSON 404. Helmet's default CSP must still work with the Vite build (scripts/styles/fonts from 'self').

## 7. OpenAPI (src/docs/openapi.ts)

- Register a cookie security scheme (`apiKey`, in: cookie, name `ems_session`, description mentioning `__Host-ems_session` in production); document the 3 auth endpoints; mark protected paths with `security`, add 401/403/429 responses where relevant. Use tags `Auth`, `Employees`, `Departments`, `Health` so Swagger groups them.

## 8. Tests (Vitest + Supertest, real test DB; keep all 33 existing tests passing, adapted)

- `tests/setup.ts`: truncate `sessions, users, employees, departments` (keep the guard exactly as is).
- Add a helper (e.g. `tests/auth.ts`) that creates a user + session DIRECTLY in the DB (fast, no scrypt per test) and returns the `Cookie` header; existing tests use an ADMIN cookie.
- New tests (separate file `tests/auth.test.ts` is fine): login success (200, body = public user only, Set-Cookie has HttpOnly + SameSite=Lax + Path=/ and the right Max-Age; DB stores a 64-char hash ≠ token); email case-insensitive; wrong password and unknown email → identical 401 bodies (except requestId); login validation 400; 415 non-JSON; `/me` with/without cookie; logout → 204, cookie cleared, old cookie now 401; logout without cookie → 204; expired session (idle and absolute) → 401; renewal updates `expiresAt` when lastUsedAt > 1 h old; existing valid cookie on login is revoked; VIEWER: GET employees 200, POST/PATCH/DELETE → 403 and nothing changed in DB; no cookie → 401 on departments/employees/stats; health/docs json stay public; foreign `Origin` on POST → 403, own origin & no origin OK; rate limit → 429 after the 10th failed attempt for the same email (and a different email still works); `hashPassword`/`verifyPassword` unit tests (round-trip, wrong password, malformed hash → false, two hashes of the same password differ); SPA serving with a temp dir containing index.html + assets file (fallback works, `/api/v1/nope` still JSON 404, `/assets/x.js` served with immutable cache header).

## Definition of done

- Offline checks pass (typecheck, eslint, build). Migration SQL file exists. Report: files changed, how each D-21..D-27 point is implemented, anything you could not do or think is wrong in the design/contracts, and the exact commands Claude should run (migrate, seed, tests). Max ~400 words.
