# 00 — Learning Roadmap

You already know React. Each phase builds one backend skill on top of that and ends with an exercise and three questions.
Exercises are optional. Say "continue" to move on.

| Phase            | You will be able to…                               | Key concepts                                           | Doc                                                      |
| ---------------- | -------------------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------- |
| 1 Design         | read and critique a system design                  | MVP, ERD, REST contract, status codes                  | [01](01-system-design.md), [02](02-project-structure.md) |
| 2 Setup          | explain how a request reaches Express              | process, port, middleware, env vars, `app` vs `server` | 05, 07                                                   |
| 3 Database       | design tables and write basic SQL                  | PK/FK, constraints, indexes, migrations, seed, Docker  | 03, 04                                                   |
| 4 Vertical slice | trace one request from table row to `<tr>`         | service/controller/route, JSON, query keys             | 07, 09                                                   |
| 5 CRUD backend   | build and test endpoints without a UI              | validation, error mapping, idempotency, Supertest      | 06, 08, 10                                               |
| 6 Frontend       | connect forms and mutations to a real API          | mutations, invalidation, field errors from the server  | 09                                                       |
| 7 Advanced list  | combine search, filters, sort and paging correctly | server-side filtering, `EXPLAIN`, edge cases           | 13                                                       |
| 8 Quality        | review code like a senior                          | security basics, accessibility, debugging              | 11, 12                                                   |
| 9 Deployment     | explain dev vs prod and migrations in deploys      | env config, `migrate deploy`, hosting options          | 14                                                       |
| 10 Challenge     | build Department CRUD alone                        | everything above                                       | 16                                                       |
| 11 Auth          | protect data: who are you, what may you do         | sessions, cookies, hashing, CSRF, roles, rate limits   | 17                                                       |

## Concepts to have in your head before Phase 2

1. **A server is just a long-running program listening on a port.** Your Vite dev server is one. Ours answers with JSON instead of HTML/JS.
2. **HTTP request = method + URL + headers + optional body. Response = status + headers + optional body.** You have used `fetch`; now you write the other side.
3. **Never trust the client.** TypeScript types disappear at runtime. Anything arriving over HTTP must be validated (Zod) and protected by the database (constraints).
4. **The database is the source of truth, not React state.** TanStack Query is a _cache_ of the server, the way a CDN caches a site.
5. **Layers have one job each.** Route (which URL) → controller (HTTP in/out) → service (business rules) → Prisma (SQL).
6. **Status codes are part of your API's contract.** 4xx = the client did something wrong. 5xx = the server did.
