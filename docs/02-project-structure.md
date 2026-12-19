# 02 — Project Structure

```text
employee-management/
├── apps/
│   ├── api/                         # Express + Prisma backend
│   │   ├── prisma/
│   │   │   ├── schema.prisma        # database tables, written as Prisma models
│   │   │   ├── migrations/          # generated SQL history (committed to Git)
│   │   │   └── seed.ts              # fictional demo data
│   │   ├── prisma.config.ts         # Prisma 7 config (schema path, datasource URL)
│   │   ├── src/
│   │   │   ├── config/env.ts        # reads + validates environment variables once
│   │   │   ├── generated/prisma/    # Prisma 7 generated client (gitignored, `prisma generate`)
│   │   │   ├── lib/
│   │   │   │   ├── prisma.ts        # the one shared PrismaClient
│   │   │   │   ├── logger.ts        # pino logger
│   │   │   │   ├── errors.ts        # AppError classes + Prisma error mapping
│   │   │   │   └── password.ts      # scrypt hash/verify
│   │   │   ├── middleware/          # validate (+ requireJson), errorHandler, notFound, requestId (pino-http),
│   │   │   │                        # auth (authenticate, requireRole, originCheck)
│   │   │   ├── modules/
│   │   │   │   ├── employees/
│   │   │   │   │   ├── employee.routes.ts
│   │   │   │   │   ├── employee.controller.ts
│   │   │   │   │   ├── employee.service.ts
│   │   │   │   │   └── employee.mapper.ts   # Prisma row → public API shape
│   │   │   │   ├── auth/            # login / logout / me routes + session service
│   │   │   │   ├── departments/     # routes + service (one read-only handler: no controller needed yet)
│   │   │   │   └── health/          # one route file
│   │   │   ├── docs/openapi.ts      # OpenAPI document built from the Zod schemas
│   │   │   ├── app.ts               # builds the Express app (no listen)
│   │   │   └── server.ts            # listen + graceful shutdown
│   │   ├── scripts/                 # user:create, user:set-password CLIs
│   │   └── tests/                   # Vitest + Supertest integration tests (guard, globalSetup, setup, api.test)
│   └── web/                         # React + Vite frontend
│       └── src/
│           ├── app/                 # router + app layout (providers are mounted in main.tsx)
│           ├── components/ui/       # shadcn/ui generated components
│           ├── components/shared/   # EmptyState, ErrorState
│           ├── hooks/               # cross-feature hooks (useRestoreFocus)
│           ├── features/
│           │   ├── employees/{api,components,hooks}/
│           │   ├── departments/         # departments.api.ts + use-departments.ts
│           │   └── auth/                # login/logout/me, session sync, route guards, user menu
│           ├── lib/                 # api-client (the only fetch), query-client, format, env, utils
│           ├── pages/               # employees-page, employee-details-page, not-found-page
│           └── main.tsx
├── packages/
│   └── contracts/                   # private ESM package: shared Zod schemas + types, built by tsc to dist/
│                                    # exports → dist/index.js + dist/index.d.ts; imported by package name only
├── docs/                            # learning center
├── .ai-handoff/                     # shared agent memory
├── compose.yaml                     # PostgreSQL for dev + test
│                                    # env templates live in apps/api/.env*.example and apps/web/.env.example
└── package.json                     # npm workspaces + root scripts
```

## Why these choices

- **Feature-based folders** (`modules/employees`, `features/employees`). Everything for one feature sits together,
  like a co-located React component folder. Adding "departments CRUD" later means adding one folder, not touching five layer folders.
- **No `employee.schema.ts` in the API.** Request schemas live in `packages/contracts`, so the frontend form and the
  backend validator use the _same_ rules. API-only details (for example the OpenAPI metadata) stay in the API.
- **`employee.mapper.ts`.** Prisma returns database-shaped objects (`Date` objects, internal columns). The mapper turns them
  into the public contract (`hireDate: "2023-04-03"`). Changing the DB then never silently changes the API.
- **`app.ts` vs `server.ts`.** Tests import `app.ts` and Supertest starts it on a temporary loopback port for each test, so no separately running API (and no `server.ts` side effects) is needed.
  `server.ts` is the only file that calls `listen()` and handles shutdown signals.
- **Validation runs in the controller** (`validate(schema, req.query)` returns the parsed value) rather than as route middleware: Express 5 makes `req.query` read-only, and returning the parsed value keeps types exact without casting.
- **Layers only where they do work.** Employees get route → controller → service because there is real logic. Health and the
  read-only departments endpoint skip empty pass-through layers. We add them when the logic arrives (Department CRUD).
- **No repository layer.** The service calls Prisma directly. Prisma already _is_ a data-access layer. A repository would only
  forward calls until we have a real reason (for example, swapping storage).
- **What does NOT belong where:** controllers never call Prisma. Services never touch `req` or `res`. Routes contain no logic.
  React components never call `fetch` directly (they use hooks in `features/*/hooks`, which call `features/*/api`).

## Adding a new feature (recipe)

1. Contract: add Zod schemas to `packages/contracts`.
2. DB: change `schema.prisma`, then `npm run db:migrate -w @ems/api -- --name add_x`.
3. API: `modules/x/` → service → controller → routes, then register the router in `app.ts`.
4. Tests: `apps/api/tests/x.test.ts`.
5. Web: `features/x/api` → `hooks` (TanStack Query) → `components` → page/route.
