# 12 — Security Fundamentals

> Authentication and authorization are in place (Phase 11). Details and reasoning: [17-authentication.md](17-authentication.md).

## What is already in place

| Protection                                                                                           | Where                                                                                        | Protects against                                                            |
| ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Runtime validation (strict Zod schemas)                                                              | controllers + contracts                                                                      | malformed/malicious input, mass assignment (`id`, `createdAt` can't be set) |
| Parameterised SQL (Prisma)                                                                           | everywhere                                                                                   | SQL injection                                                               |
| `ILIKE` wildcard escaping                                                                            | [employee.service.ts](../apps/api/src/modules/employees/employee.service.ts)                 | users matching everything with `%`                                          |
| DB constraints                                                                                       | schema                                                                                       | integrity even if the app has a bug                                         |
| Body size limit 100 kB, JSON-only writes                                                             | [app.ts](../apps/api/src/app.ts)                                                             | memory exhaustion, content-type confusion                                   |
| CORS allowlist                                                                                       | `CORS_ORIGIN`                                                                                | other websites reading the API from a user's browser                        |
| `helmet` headers, no `x-powered-by`                                                                  | app.ts                                                                                       | clickjacking, MIME sniffing, fingerprinting                                 |
| Generic 500 messages                                                                                 | [errorHandler.ts](../apps/api/src/middleware/errorHandler.ts)                                | leaking stack traces / SQL / internals                                      |
| Env validation, `.env` gitignored                                                                    | [env.ts](../apps/api/src/config/env.ts), `.gitignore`                                        | starting with bad config, committed secrets                                 |
| Logs without bodies or query strings                                                                 | [requestId.ts](../apps/api/src/middleware/requestId.ts)                                      | personal data (names, emails, searches) in logs                             |
| Loopback-only binding                                                                                | `HOST=127.0.0.1`, `compose.yaml`                                                             | other machines on your Wi-Fi reaching the API/DB                            |
| Session cookie auth (httpOnly, SameSite=Lax, `__Host-`/Secure in production), scrypt password hashes | [auth module](../apps/api/src/modules/auth/), [password.ts](../apps/api/src/lib/password.ts) | stolen tokens via XSS, leaked passwords from a DB dump                      |
| Roles checked on the server (ADMIN / VIEWER)                                                         | `requireRole` in [middleware/auth.ts](../apps/api/src/middleware/auth.ts)                    | users doing more than they're allowed                                       |
| Origin check on writes + SameSite + JSON-only                                                        | [middleware/auth.ts](../apps/api/src/middleware/auth.ts)                                     | CSRF                                                                        |
| Login rate limiting, identical errors for unknown email / wrong password                             | [auth.routes.ts](../apps/api/src/modules/auth/auth.routes.ts)                                | password guessing, account enumeration                                      |
| React escapes output                                                                                 | all JSX                                                                                      | XSS from stored names                                                       |

## What production would still need

1. **Finer authorization** — e.g. managers see only their team; field-level rules (salary).
2. **MFA and password-reset by email** (needs an email provider).
3. **Shared rate-limit store** when running more than one API instance.
4. **HTTPS** everywhere (TLS terminated by the host/proxy).
5. **Secrets management** — real DB password from the platform's secret store, never in Git.
6. **Audit log** — who changed what, when (HR data!).
7. **Dependency scanning** — `npm audit`, Dependabot. (Today: 3 "high" advisories in the Prisma **CLI**'s `effect` dependency; dev-tool only, the suggested fix downgrades Prisma — tracked, not applied.)
8. **Backups** and tested restores.

## Common mistakes

- "CORS will protect my API" — no; CORS only affects browsers. `curl` ignores it.
- Trusting `req.body` because "the form validates it".
- Logging full request bodies "for debugging".
- Returning `error.message` from the database to the user.
- Committing `.env`.
