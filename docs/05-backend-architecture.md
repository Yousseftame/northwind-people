# 05 — Backend Architecture

## The layers, with their one job each

```mermaid
flowchart LR
  A[server.ts<br/>listen + shutdown] --> B[app.ts<br/>middleware pipeline]
  B --> C[routes<br/>URL → handler]
  C --> D[controller<br/>HTTP in → HTTP out]
  D --> E[service<br/>business rules]
  E --> F[Prisma<br/>SQL]
  F --> G[(PostgreSQL)]
```

| Layer      | File                                                                               | Does                                                                                                                        | Must NOT                                                              |
| ---------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Entry      | [server.ts](../apps/api/src/server.ts)                                             | Opens the port; on `Ctrl+C`/`SIGTERM` stops accepting requests, finishes in-flight ones, disconnects Prisma                 | contain routes                                                        |
| App        | [app.ts](../apps/api/src/app.ts)                                                   | Builds the Express app: middleware order, mounts routers, docs, 404, error handler                                          | call `listen()` (tests import it; Supertest manages a temporary port) |
| Config     | [config/env.ts](../apps/api/src/config/env.ts)                                     | Validates environment variables once at startup → crash early with a clear message                                          | print secret values                                                   |
| Routes     | [employee.routes.ts](../apps/api/src/modules/employees/employee.routes.ts)         | Map method + path → controller. `/stats` is registered **before** `/:id`                                                    | contain logic                                                         |
| Controller | [employee.controller.ts](../apps/api/src/modules/employees/employee.controller.ts) | Validate `params`/`query`/`body` with the shared Zod schemas, call the service, choose status code (201 + `Location`, 204…) | talk to Prisma                                                        |
| Service    | [employee.service.ts](../apps/api/src/modules/employees/employee.service.ts)       | Search/filter/sort rules, transactions, mapping DB errors to domain errors                                                  | know about `req`/`res`                                                |
| Mapper     | [employee.mapper.ts](../apps/api/src/modules/employees/employee.mapper.ts)         | DB row → public JSON contract (dates to strings)                                                                            | —                                                                     |
| Errors     | [lib/errors.ts](../apps/api/src/lib/errors.ts)                                     | `AppError(status, code, message, details)` + Prisma error translation                                                       | —                                                                     |

**Frontend comparison:** the service is like a custom hook that holds logic and could be reused by a CLI or a cron job; the controller is like a page component that wires inputs to that logic; routes are your router config.

## Why services don't touch `req`/`res`

Because then they're plain async functions: easy to test, reusable from a seed script or a background job, and the HTTP details (status codes, headers) live in one place. If `service.create()` returned `res.status(201)`, you could never call it from anywhere else.

## Express 5 and async errors

In Express 5, if an `async` handler throws (or its promise rejects), Express automatically forwards the error to the error-handling middleware. That's why the controllers have no `try/catch`: `validate()` throws an `AppError`, the service throws `AppError` or a Prisma error, and [errorHandler.ts](../apps/api/src/middleware/errorHandler.ts) turns everything into the consistent JSON shape. (Express 4 needed wrappers for this — a classic source of "the request just hangs" bugs.)

## Middleware, in order, and why each exists

Order matters: each middleware runs top-to-bottom, like nested providers in React.

| #   | Middleware                         | Why                                                                                                                                        |
| --- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | `requestLog` (pino-http)           | Gives each request an id (`X-Request-Id` header) and logs method, path, status, duration — **no bodies, no query strings** (personal data) |
| 2   | `helmet()`                         | Safe default security headers (no MIME sniffing, frame protection, CSP…)                                                                   |
| 3   | `cors({ origin: allowlist })`      | Lets only `http://localhost:5173` call the API from a browser                                                                              |
| 4   | `requireJson`                      | `POST`/`PATCH` must be `Content-Type: application/json`, else **415**                                                                      |
| 5   | `express.json({ limit: "100kb" })` | Parses the body; refuses huge payloads (**413**) and broken JSON (**400**)                                                                 |
| 6   | routers                            | the actual endpoints                                                                                                                       |
| 7   | `notFound`                         | Unknown URL → JSON **404** instead of Express's HTML page                                                                                  |
| 8   | `errorHandler`                     | Last stop: converts any error to `{ error: { code, message, details, requestId } }`; never leaks stack traces                              |

`x-powered-by` is disabled so we don't advertise "Express" to scanners.

## Graceful shutdown

When Docker or a hosting platform stops the app it sends `SIGTERM`. [server.ts](../apps/api/src/server.ts) stops accepting new connections, lets running requests finish, closes the Prisma pool, and force-exits after 10 s if something hangs. Without this, deploys cut requests in half.

## No repository layer, no DI container — on purpose

Prisma _is_ the data-access layer. A `EmployeeRepository` that only forwards to `prisma.employee.*` adds a file to every change and teaches nothing. Add one when there's a real reason (e.g. two storage backends, or complex query reuse). Same for dependency-injection containers: plain `import` is explicit and enough here.

## How a new feature would be added

See the recipe in [02-project-structure.md](02-project-structure.md#adding-a-new-feature-recipe); [16-practical-exercises.md](16-practical-exercises.md) has Department CRUD as the full exercise.
