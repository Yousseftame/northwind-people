# 11 — Debugging the Backend

Work **from the outside in**: is the request even arriving? Then follow it layer by layer.

| Symptom                                                  | Check first                                               | Likely cause                                                     |
| -------------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------- |
| UI shows "Cannot reach the server"                       | `curl http://127.0.0.1:4000/api/v1/health`                | API not running, wrong `VITE_API_URL`                            |
| Health returns 503                                       | `docker compose ps`                                       | Database container stopped → `npm run db:up`                     |
| Browser console: "blocked by CORS policy"                | `CORS_ORIGIN` in `apps/api/.env`                          | Web runs on a different origin/port than allowed                 |
| 400 you didn't expect                                    | Response body `error.details`                             | Query/body doesn't match the contract (often a string vs number) |
| 500                                                      | API terminal log (find the `requestId` from the response) | A bug; the log has message + stack                               |
| API crashes on start: "Invalid environment variables: X" | `apps/api/.env`                                           | Missing/invalid variable X (`cp .env.example .env`)              |
| `EADDRINUSE :4000`                                       | `lsof -i :4000`                                           | Another API instance still running                               |
| Prisma: "Can't reach database server"                    | `docker compose ps`, port 5432 free?                      | DB down, or a local PostgreSQL is also using 5432                |
| Types say a Prisma field doesn't exist                   | `npm run prisma:generate -w @ems/api`                     | Generated client is older than `schema.prisma`                   |
| Web: "Cannot find module @ems/contracts"                 | `npm run build:contracts`                                 | Contracts `dist/` not built yet                                  |

## Tools

- **Request id** — every response has `X-Request-Id`; errors include it in the body; the API log line has the same id.
- **Logs** — pretty in development (pino-pretty). Set `LOG_LEVEL=debug` in `apps/api/.env` for more.
- **See the SQL** — add `log: ["query"]` to the `PrismaClient` options in [lib/prisma.ts](../apps/api/src/lib/prisma.ts) temporarily.
- **Inspect data** — `npm run db:studio -w @ems/api` or `psql` ([04](04-sql-fundamentals.md)).
- **Breakpoints** — VS Code: _JavaScript Debug Terminal_ → run `npm run dev -w @ems/api`; breakpoints in `.ts` files work through tsx's source maps.
- **Isolate the layer** — reproduce with `curl` (no React involved) or a Supertest test (no separately running API or browser needed).
- **Frontend** — Network tab (request/response, preflight), TanStack Query Devtools (cache state).

## Habit

Reproduce → read the actual error (not just the status) → form one hypothesis → change one thing → verify → write a test so it can't come back.
