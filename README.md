# Northwind People — Employee Management System

A full-stack learning project: a React dashboard talking to a real Express + PostgreSQL REST API.
Built to teach backend engineering to a React developer — the [`docs/`](docs/00-learning-roadmap.md) folder is a step-by-step learning center.

> 🔐 **Sign-in required.** Session-cookie authentication with two roles: **ADMIN** (full access) and **VIEWER** (read-only). There is no public sign-up; accounts are created from the command line. See [docs/17-authentication.md](docs/17-authentication.md).

**Features:** employee list with server-side search (name/email), department and status filters, sortable columns and pagination (all combinable, state kept in the URL) · statistics cards · create / edit (partial PATCH) / delete with confirmation · employee details page · sign-in with roles (admin / read-only viewer), session expiry and cross-tab sign-out · validation shared between UI and API · duplicate-email and missing-record handling · Swagger UI.

## Architecture

```mermaid
flowchart LR
  subgraph web ["apps/web — React SPA (Vite)"]
    UI[shadcn/ui + Tailwind] --> RQ[TanStack Query]
  end
  subgraph api ["apps/api — Express 5"]
    MW[middleware] --> CT[controllers] --> SV[services] --> PR[Prisma 7]
  end
  C[packages/contracts<br/>shared Zod schemas] -.-> web
  C -.-> api
  RQ -- "JSON over HTTP /api/v1" --> MW
  PR --> DB[(PostgreSQL 18<br/>Docker)]
```

## Tech stack

| Layer    | Tools                                                                                                                                                |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend | React 19, TypeScript (strict), Vite 8, Tailwind CSS 4, shadcn/ui (Radix), TanStack Query 5, TanStack Table 8, React Hook Form, Zod 4, React Router 7 |
| Backend  | Node.js 26 LTS, Express 5, TypeScript (strict), Prisma 7 (pg driver adapter), Zod 4, pino, helmet, OpenAPI 3.1 + Swagger UI                          |
| Database | PostgreSQL 18 in Docker Compose                                                                                                                      |
| Testing  | Vitest, Supertest, React Testing Library                                                                                                             |
| Tooling  | npm workspaces, ESLint 10, Prettier, TypeScript 5.9                                                                                                  |

## Prerequisites

- **Node.js ≥ 24** (developed on 26 LTS) and npm ≥ 11 — `node -v`
- **Docker Desktop** (or another Docker engine) running — `docker info`
- Git

## Installation

```bash
git clone <your-repo-url> employee-management
cd employee-management
npm install
```

npm 11 blocks dependency install scripts until approved. This repo's `package.json` already approves the three it needs (`prisma`, `@prisma/engines`, `esbuild`) under `allowScripts`.

## Environment variables

```bash
cp apps/api/.env.example apps/api/.env
cp apps/api/.env.test.example apps/api/.env.test
cp apps/web/.env.example apps/web/.env
```

| Variable                                      | File | Default / example                                                                      | Purpose                                                                                                  |
| --------------------------------------------- | ---- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                                    | api  | `development`                                                                          | `development` / `test` / `production`                                                                    |
| `HOST`, `PORT`                                | api  | `127.0.0.1`, `4000`                                                                    | where the API listens                                                                                    |
| `CORS_ORIGIN`                                 | api  | **required**, e.g. `http://localhost:5173`                                             | comma-separated browser origins allowed to call the API                                                  |
| `LOG_LEVEL`                                   | api  | `info`                                                                                 | pino log level (`silent` in tests)                                                                       |
| `DATABASE_URL`                                | api  | **required**, e.g. `postgresql://ems:ems_local_dev@127.0.0.1:5432/employee_management` | PostgreSQL connection string                                                                             |
| `TRUST_PROXY`                                 | api  | `0`                                                                                    | proxy hops in front of the API (set to `1` on most hosting platforms)                                    |
| `WEB_DIST_DIR`                                | api  | unset; production e.g. `../web/dist`                                                   | when set, the API also serves the built React app (one origin)                                           |
| `SEED_ADMIN_PASSWORD`, `SEED_VIEWER_PASSWORD` | api  | unset                                                                                  | **development only**: the seed creates demo users with these passwords (gitignored `.env`, never commit) |
| `VITE_API_URL`                                | web  | `/api/v1`                                                                              | API base path; keep it relative (same origin for the session cookie)                                     |

The `.env.test` database **must** be named `employee_management_test`; the test suite refuses to run otherwise.

## Database setup

```bash
npm run db:up                      # start PostgreSQL (creates dev + test databases on first run)
npm run setup                      # build @ems/contracts + generate the Prisma client (both are gitignored)
npm run db:deploy -w @ems/api      # apply migrations
npm run db:seed -w @ems/api        # 8 departments, 60 fictional employees, demo users if SEED_*_PASSWORD are set (safe to re-run)
```

| Task                                             | Command                                                           |
| ------------------------------------------------ | ----------------------------------------------------------------- |
| Create a migration after editing `schema.prisma` | `npm run db:migrate -w @ems/api -- --name describe_change`        |
| Apply existing migrations                        | `npm run db:deploy -w @ems/api`                                   |
| Browse data in a GUI                             | `npm run db:studio -w @ems/api`                                   |
| SQL shell                                        | `docker compose exec postgres psql -U ems -d employee_management` |
| Stop the database (data kept)                    | `npm run db:down`                                                 |
| ⚠️ Wipe dev data and re-apply migrations         | `cd apps/api && npx prisma migrate reset`                         |

## Users and sign-in

There is no sign-up page (HR data). Create accounts with the CLI; it asks for the password twice without showing it (minimum 12 characters):

```bash
npm run user:create -w @ems/api -- --email you@company.com --name "Your Name" --role ADMIN
npm run user:set-password -w @ems/api -- --email you@company.com   # reset + sign out everywhere
```

For local development you can instead set `SEED_ADMIN_PASSWORD` and `SEED_VIEWER_PASSWORD` in `apps/api/.env` and run the seed: it creates `admin@northwind.example` (ADMIN) and `viewer@northwind.example` (VIEWER).

## Development

```bash
npm run dev
```

Starts the contracts watcher, the API (http://127.0.0.1:4000) and the web app (**http://localhost:5173**). Always open the app on **localhost:5173**: Vite forwards `/api` to the API, so the session cookie stays first-party.

- API docs (Swagger UI): **http://127.0.0.1:4000/api/docs** · raw spec: `/api/openapi.json`. To try protected endpoints, run `POST /auth/login` in Swagger first; the browser then sends the cookie automatically.
- Health: http://127.0.0.1:4000/api/v1/health

## Testing and quality

```bash
npm test             # API integration tests (real test DB) + web tests
npm run typecheck    # TypeScript, all workspaces
npm run lint         # ESLint
npm run format       # Prettier
npm run check        # typecheck + lint + test + build — run before every commit
```

## Build

```bash
npm run build                    # contracts → api/dist → web/dist
npm run start -w @ems/api        # run the compiled API
npm run preview -w @ems/web      # serve the built web app on http://localhost:4173 (proxies /api like dev)

# Production-like: ONE server for API + React app on http://localhost:4000
cd apps/api && NODE_ENV=production WEB_DIST_DIR=../web/dist CORS_ORIGIN=http://localhost:4000 npm start
```

## Deployment

Render (app) + Neon (database), both free: see [docs/14-deployment-guide.md](docs/14-deployment-guide.md) and [`render.yaml`](render.yaml).

## Verify it works (manual checklist)

0. Opening http://localhost:5173 redirects to **Sign in**; a wrong password shows "Incorrect email or password"; signing in as a VIEWER hides Add / Edit / Delete.
1. Dashboard shows 60 employees, stats 48 / 6 / 6.
2. Type "layla had" → one result (Layla Haddad); the URL shows `?search=layla+had`.
3. Pick status "Active" on page 2 → back to page 1, 48 results.
4. Add employee with empty fields → per-field errors; with an existing email → "already exists" on the email field.
5. Edit only the status → saved; other fields unchanged.
6. Delete the only row on the last page → you land on the previous page.
7. `docker compose restart postgres`, restart the API → data is still there.

## Project structure

```text
apps/api/          Express API — src/{config,lib,middleware,modules,docs}, prisma/, tests/
apps/web/          React SPA — src/{app,components,features,hooks,lib,pages}
packages/contracts Shared Zod schemas + types (built to dist/)
docs/              Learning center (00–16)
.ai-handoff/       Shared plan, log and decisions for the Claude + Codex team
compose.yaml       PostgreSQL for dev + tests
```

Details and reasoning: [docs/02-project-structure.md](docs/02-project-structure.md).

## Troubleshooting

| Problem                                            | Fix                                                                                     |
| -------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `Cannot find module '@ems/contracts'`              | `npm run build:contracts`                                                               |
| UI: "Cannot reach the server"                      | Is the API running? `curl http://127.0.0.1:4000/api/v1/health`                          |
| Health returns 503 / Prisma can't reach DB         | `npm run db:up`; make sure nothing else uses port 5432                                  |
| CORS error in the browser console                  | Add the web origin to `CORS_ORIGIN` in `apps/api/.env`                                  |
| `Invalid environment variables: …` on start        | Create `apps/api/.env` from `.env.example`                                              |
| TypeScript says a Prisma field doesn't exist       | `npm run prisma:generate -w @ems/api`                                                   |
| `EADDRINUSE` on 4000 or 5173                       | Another instance is running: `lsof -i :4000`                                            |
| Tests refuse to run                                | `.env.test` must point to `employee_management_test`                                    |
| Signed in, but every request says "Please sign in" | Open the app on `localhost:5173` (not `127.0.0.1:5173`) and keep `VITE_API_URL=/api/v1` |
| "Too many login attempts"                          | Wait 15 minutes, or restart the API in development (limits are in memory)               |
| Forgot a password                                  | `npm run user:set-password -w @ems/api -- --email …`                                    |

More: [docs/11-debugging.md](docs/11-debugging.md).

## Learning roadmap

| #                                      | Topic                                                                                                                              |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| [00](docs/00-learning-roadmap.md)      | Roadmap · [01](docs/01-system-design.md) System design · [02](docs/02-project-structure.md) Project structure                      |
| [03](docs/03-database-design.md)       | Database design · [04](docs/04-sql-fundamentals.md) SQL fundamentals                                                               |
| [05](docs/05-backend-architecture.md)  | Backend architecture · [06](docs/06-rest-api.md) REST API · [07](docs/07-request-lifecycle.md) Request lifecycle                   |
| [08](docs/08-validation-and-errors.md) | Validation & errors · [09](docs/09-frontend-integration.md) Frontend integration · [10](docs/10-testing.md) Testing                |
| [11](docs/11-debugging.md)             | Debugging · [12](docs/12-security-fundamentals.md) Security · [13](docs/13-scalability.md) Scalability                             |
| [14](docs/14-deployment-guide.md)      | Deployment · [15](docs/15-backend-glossary.md) Glossary · [16](docs/16-practical-exercises.md) Exercises + your Phase 10 challenge |
| [17](docs/17-authentication.md)        | Authentication & authorization                                                                                                     |

## Known limitations

- No password-reset email, no MFA, no user-management screen (accounts via CLI).
- Login rate limits live in memory: correct for one API instance; several instances need a shared store.
- Offset pagination and `ILIKE` search are fine for thousands of rows, not hundreds of thousands ([13](docs/13-scalability.md)).
- Department management is read-only (your [Phase 10 challenge](docs/16-practical-exercises.md)).
- No automated browser E2E tests (manual checklist above).
- `npm audit` reports 3 high advisories in a Prisma **CLI** dev dependency (`effect`); the suggested fix downgrades Prisma, so it's tracked rather than applied.
