# 15 — Backend Glossary

| Term                               | Plain meaning                                                         | In this project                        |
| ---------------------------------- | --------------------------------------------------------------------- | -------------------------------------- |
| **API**                            | A set of URLs a program can call to read/change data                  | `/api/v1/*`                            |
| **REST**                           | API style: resources as URLs, actions as HTTP methods                 | `PATCH /employees/:id`                 |
| **Endpoint**                       | One method + path                                                     | `GET /employees/stats`                 |
| **Middleware**                     | Function that runs on every request before/after handlers             | helmet, cors, json parser              |
| **Controller**                     | Turns an HTTP request into a service call and back                    | `employee.controller.ts`               |
| **Service**                        | Business logic, independent of HTTP                                   | `employee.service.ts`                  |
| **ORM**                            | Library mapping tables ↔ objects                                      | Prisma                                 |
| **Migration**                      | Versioned schema change script                                        | `prisma/migrations/*`                  |
| **Seed**                           | Script inserting demo data                                            | `prisma/seed.ts`                       |
| **Primary key**                    | Unique row identifier                                                 | `id` (UUID v7)                         |
| **Foreign key**                    | Column pointing to another table's PK                                 | `department_id`                        |
| **Constraint**                     | Rule the DB enforces                                                  | UNIQUE email, NOT NULL                 |
| **Index**                          | Lookup structure that makes queries fast                              | `employees_department_id_idx`          |
| **Transaction**                    | All-or-nothing group of statements                                    | list + count snapshot                  |
| **Isolation level**                | How much concurrent transactions see of each other                    | `REPEATABLE READ`                      |
| **Connection pool**                | Reused set of open DB connections                                     | inside `PrismaPg`                      |
| **Idempotent**                     | Doing it twice = same result as once                                  | GET, PATCH, DELETE                     |
| **Status code**                    | Number summarising the result                                         | 201, 404, 409                          |
| **CORS**                           | Browser rule for cross-origin requests                                | `CORS_ORIGIN`                          |
| **Preflight**                      | `OPTIONS` request the browser sends before some cross-origin requests | visible in DevTools                    |
| **Payload**                        | The body of a request/response                                        | JSON employee                          |
| **Schema (validation)**            | Runtime description of valid data                                     | Zod in `packages/contracts`            |
| **Contract**                       | Agreed request/response shapes between client and server              | `@ems/contracts`                       |
| **Environment variable**           | Config passed to the process from outside                             | `DATABASE_URL`                         |
| **Stateless**                      | Server keeps no per-user memory between requests                      | our API                                |
| **Graceful shutdown**              | Finish in-flight work before exiting                                  | `server.ts`                            |
| **Race condition**                 | Result depends on timing of concurrent actions                        | duplicate-email test                   |
| **Normalization**                  | Store each fact once, reference it elsewhere                          | departments table                      |
| **Soft delete**                    | Mark as deleted instead of removing                                   | not used (D-05)                        |
| **Offset / keyset pagination**     | Skip N rows / continue after the last seen row                        | offset today ([13](13-scalability.md)) |
| **Monorepo / workspace**           | Several packages in one repo sharing tooling                          | npm workspaces                         |
| **Authentication / Authorization** | Who are you? / What may you do?                                       | login + sessions / ADMIN vs VIEWER     |
| **Session**                        | Server-side record that a browser is signed in                        | `sessions` table                       |
| **httpOnly cookie**                | Cookie JavaScript cannot read                                         | `ems_session`                          |
| **Password hash (scrypt)**         | Slow, salted one-way function; passwords are never stored             | `password.ts`                          |
| **CSRF**                           | Another site making your browser send requests with your cookie       | SameSite + Origin check                |
| **Rate limiting**                  | Capping requests per client per time window                           | login limiter                          |
| **Open redirect**                  | Using a URL parameter to send users to another site                   | `safeRedirect()`                       |
| **Monolith (modular)**             | One deployable app, internally split by feature                       | `modules/employees`                    |
