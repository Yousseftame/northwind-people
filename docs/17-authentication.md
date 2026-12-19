# 17 — Authentication and Authorization

Two different questions:

- **Authentication** — _who are you?_ → login, sessions. Failure = **401 Unauthorized** (the name is historical; it means "unauthenticated").
- **Authorization** — _what may you do?_ → roles. Failure = **403 Forbidden** ("I know who you are, and the answer is no").

## The flow

```mermaid
sequenceDiagram
  participant B as Browser (React)
  participant A as Express API
  participant D as PostgreSQL
  B->>A: POST /api/v1/auth/login {email, password}
  A->>D: SELECT user by email
  A->>A: scrypt(password, salt) == stored hash?
  A->>D: INSERT session (token_hash = SHA-256(token))
  A-->>B: 200 {data: user} + Set-Cookie: ems_session=<token>; HttpOnly; SameSite=Lax
  Note over B: JavaScript cannot read the cookie.<br/>The browser attaches it automatically.
  B->>A: GET /api/v1/employees (Cookie: ems_session=<token>)
  A->>D: SELECT session WHERE token_hash = SHA-256(token) AND not expired
  A-->>B: 200 data  (or 401 if no/expired session, 403 if the role is not allowed)
```

## Key ideas (and where they are in the code)

| Idea                                                                           | Why                                                                                                                                                                   | Where                                    |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| **Never store passwords**, only a slow salted hash (scrypt)                    | A DB leak must not reveal passwords. "Slow" = guessing billions of passwords is too expensive. The random **salt** makes identical passwords produce different hashes | `apps/api/src/lib/password.ts`           |
| **Session token = random bytes**, DB stores only its SHA-256                   | A DB leak doesn't give working sessions. A fast hash is fine here because the token is 256 random bits (not guessable like a password)                                | `apps/api/src/modules/auth/`             |
| **httpOnly cookie** instead of `localStorage`                                  | If an XSS bug ever runs JavaScript in our page, it still can't read the token                                                                                         | login route                              |
| **SameSite=Lax + JSON-only writes + Origin check**                             | Stops CSRF: another website making _your_ browser send a DELETE with _your_ cookie                                                                                    | `apps/api/src/middleware/auth.ts`        |
| **Same response for unknown email and wrong password**, and a dummy hash check | Attackers can't find out which emails have accounts (account enumeration), not even by timing                                                                         | `auth.service.ts`                        |
| **Rate limiting** login                                                        | Stops online password guessing                                                                                                                                        | `express-rate-limit` in `auth.routes.ts` |
| **Idle timeout 24 h, absolute 7 days**, logout deletes the row                 | Forgotten sessions die; logout is instant (a JWT can't be revoked like this)                                                                                          | session renewal in `authenticate`        |
| **Roles checked on the server**                                                | Hiding a button is UX, not security: anyone can call the API with curl                                                                                                | `requireRole("ADMIN")`                   |
| **No public sign-up**                                                          | It's HR data: only an admin creates accounts                                                                                                                          | `npm run user:create -w @ems/api`        |

## Frontend side

- `useCurrentUser()` (TanStack Query key `["auth","me"]`): `User` = signed in, `null` = signed out.
- `<RequireAuth>` wraps private routes; `<RequireGuest>` wraps `/login`. They are **UX guards** (no flash of private pages), not security.
- A central `QueryCache`/`MutationCache` `onError` turns any `401 UNAUTHENTICATED` into "signed out" → redirect to `/login?redirect=…` with "Your session has expired".
- `safeRedirect()` only accepts same-site paths: without it, `/login?redirect=https://evil.example` would be an **open redirect** (a phishing helper).
- Logout and login clear all cached employee data, so the next person on a shared computer never sees the previous user's data.
- `usePermissions()` hides Add / Edit / Delete for VIEWER.

## Why same-origin (Vite proxy)?

Cookies belong to a _site_. If the page is on `localhost:5173` and the API on `127.0.0.1:4000`, they are **different sites**, the cookie would be "third-party" and browsers block or restrict those. So the browser only ever talks to `localhost:5173`; Vite forwards `/api/*` to Express. In production Express serves the built React app itself — one origin again (D-23).

## Try it

```bash
# 1. Sign in with curl and keep the cookie in a file
curl -i -c /tmp/ems.cookies -H 'Content-Type: application/json' \
  -d '{"email":"admin@northwind.example","password":"<your password>"}' \
  http://127.0.0.1:4000/api/v1/auth/login
# 2. Use it
curl -b /tmp/ems.cookies http://127.0.0.1:4000/api/v1/auth/me
# 3. Without it → 401
curl -i http://127.0.0.1:4000/api/v1/employees
```

In the browser: DevTools → Application → Cookies → see `ems_session` with **HttpOnly** ✓ and try `document.cookie` in the console: the session is not there.

## Common mistakes

- Storing JWTs in `localStorage` "because the tutorial did".
- Checking roles only in React.
- `bcrypt`/`scrypt` for session tokens (unnecessary) or SHA-256 for passwords (far too fast).
- Different error messages for "no such user" and "wrong password".
- `redirect` parameters used without validation.
- Forgetting to clear cached data on logout.
- `SameSite=None` cookies across two domains in production, then wondering why Safari logs everyone out.
