# 01 — System Design (Phase 1)

> Status: **approved and implemented** (2026-12-19). Deviations from the original proposal are noted inline.
> Decisions with their trade-offs live in [.ai-handoff/DECISIONS.md](../.ai-handoff/DECISIONS.md).

## 1. MVP scope

**In scope**

- Employees: list, details, create, update (partial), delete with confirmation.
- List features, all done **on the server**: search (name and email), filter by department,
  filter by status, sort on allowlisted columns, page-based pagination, total count.
- Statistics: total employees, count per status, count per department.
- Departments: seeded, read-only `GET /departments` (for filters and form dropdowns).
- Validation on both sides, consistent error format, duplicate-email and missing-record handling.
- Swagger UI, seed script, integration tests against an isolated test database.

**Out of scope for the MVP** (planned later)

- Department CRUD → Phase 10, your independent challenge.
- Authentication/authorization → optional milestone after core CRUD. Until then the app is
  **local only and must not be deployed publicly**.
- Soft delete, audit history, file uploads, bulk import, caching, background jobs.

## 2. Acceptance criteria (MVP)

| #   | Criterion                                                                                                                  |
| --- | -------------------------------------------------------------------------------------------------------------------------- |
| A1  | Every employee change persists in PostgreSQL and survives API and DB restarts.                                             |
| A2  | `GET /employees` accepts search + department + status + sort + page together, and `meta.total` matches the filtered count. |
| A3  | Changing a filter or search resets the UI to page 1. Deleting the last row of the last page moves to the previous page.    |
| A4  | Invalid input returns `400` with errors per field. The form shows them next to the right fields.                           |
| A5  | Duplicate email returns `409`, including when two requests race (enforced by a DB unique constraint, not a pre-check).     |
| A6  | Unknown employee id returns `404`. A malformed id returns `400`.                                                           |
| A7  | An unknown `departmentId` on create or update returns `400` with a field error on `departmentId`.                          |
| A8  | `limit` is capped at 100. `sortBy` accepts only allowlisted fields. Sort order is deterministic (tie-breaker `id`).        |
| A9  | In production mode, no stack traces or database details reach the client.                                                  |
| A10 | Typecheck, lint, tests and builds all pass. The UI is verified in a browser against the real API.                          |

## 3. System architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React UI<br/>shadcn/ui + Tailwind]
    RQ[TanStack Query<br/>server-state cache]
    UI --> RQ
  end

  subgraph "Node.js API (Express) — modular monolith"
    MW[Middleware<br/>helmet · cors · json limit · request log]
    R[Routes + Zod validation]
    C[Controllers<br/>HTTP in/out]
    S[Services<br/>business rules]
    P[Prisma Client]
    EH[Error handler<br/>→ consistent JSON errors]
    MW --> R --> C --> S --> P
    C -. errors .-> EH
  end

  DB[(PostgreSQL<br/>Docker container)]
  RQ -- "fetch JSON /api/v1/*" --> MW
  P -- SQL over TCP --> DB
  K[packages/contracts<br/>shared Zod schemas + types] -.-> UI
  K -.-> R
```

**Frontend comparison:** Routes are like your router config. Controllers are like a page component:
they read the inputs and decide what to render (here, which status code and JSON to send).
Services are like custom hooks that hold the real logic and know nothing about the UI (here, nothing about HTTP).

**How it grows** (from 100 to 100,000 employees): the same structure holds. What changes is the data layer:
real indexes for search (`pg_trgm`), maybe keyset pagination instead of `OFFSET`, a cache for stats if they get slow,
and more API instances behind a load balancer (the API keeps no state, so this is easy). Details will go in `docs/13-scalability.md`.
We build none of this now (YAGNI).

## 4. Database design

```mermaid
erDiagram
  DEPARTMENT ||--o{ EMPLOYEE : "has"
  DEPARTMENT {
    uuid id PK
    varchar name UK "NOT NULL, max 100"
    timestamptz created_at "NOT NULL default now()"
    timestamptz updated_at "NOT NULL"
  }
  EMPLOYEE {
    uuid id PK
    varchar first_name "NOT NULL, max 100"
    varchar last_name "NOT NULL, max 100"
    varchar email UK "NOT NULL, stored lowercase, max 254"
    varchar phone "NULL, max 30"
    varchar job_title "NOT NULL, max 120"
    uuid department_id FK "NOT NULL → department.id, ON DELETE RESTRICT"
    employment_status status "NOT NULL default ACTIVE (column: status)"
    date hire_date "NOT NULL (calendar date, no time zone)"
    timestamptz created_at "NOT NULL default now()"
    timestamptz updated_at "NOT NULL"
  }
```

- `employment_status` is a PostgreSQL enum: `ACTIVE | ON_LEAVE | TERMINATED`.
- Native types are explicit in Prisma: ids `String @db.Uuid @default(uuid(7))`, `hireDate DateTime @db.Date`,
  timestamps `DateTime @db.Timestamptz(3)`. `hire_date` has no time and no time zone. The API sends it as `"YYYY-MM-DD"` text and
  never as a JS `Date`, so a browser in another time zone cannot shift it by a day.
- **One-to-many:** each employee row stores exactly one `department_id`. A department has no list of
  employees stored anywhere. "Its employees" are just the rows that point to it (found with a `WHERE` or a `JOIN`).
- **Deletion behavior:** deleting a department that still has employees is **refused** (`RESTRICT`).
  Deleting an employee is a **hard delete**. Setting the status to `TERMINATED` is how HR "removes" someone
  while keeping the record. See DECISIONS D-05.
- Table and column names are `snake_case` in SQL (Prisma `@@map` / `@map`) and `camelCase` in TypeScript and JSON.

**Indexes, based on real queries**

| Index                      | Serves                                                                                                                                   |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| PK `employees(id)`         | `GET /employees/:id`, update, delete                                                                                                     |
| UNIQUE `employees(email)`  | duplicate-email protection (A5), and lookups by email                                                                                    |
| `employees(department_id)` | department filter, the stats `GROUP BY`, and the FK check when a department is deleted (PostgreSQL does **not** index FKs automatically) |
| UNIQUE `departments(name)` | no duplicate department names                                                                                                            |

We deliberately skip indexes on `status` (only 3 values, so low selectivity) and on the sort columns for now.
At a few hundred rows a full scan takes microseconds. Search uses `ILIKE '%term%'`, which a B-tree index cannot help with.
The scalable fix (`pg_trgm` GIN) is documented, not built. We will use `EXPLAIN ANALYZE` in Phase 7 to _measure_ instead of guessing.

## 5. REST API contract (`/api/v1`)

All bodies are JSON. Dates use ISO 8601: `hireDate` is `"YYYY-MM-DD"`, timestamps are UTC like `"2026-12-19T10:00:00.000Z"`.

| Method | Path               | Purpose                          | Success                                      | Errors         |
| ------ | ------------------ | -------------------------------- | -------------------------------------------- | -------------- |
| GET    | `/health`          | Liveness + DB reachability       | 200 `{ status: "ok", db: "ok" }`             | 503 if DB down |
| GET    | `/departments`     | All departments, A→Z             | 200 `{ data: Department[] }`                 | 500            |
| GET    | `/employees`       | Filtered, sorted, paginated list | 200 `{ data: Employee[], meta }`             | 400            |
| GET    | `/employees/stats` | Dashboard statistics             | 200 `{ data: Stats }`                        | 500            |
| GET    | `/employees/:id`   | One employee                     | 200 `{ data: Employee }`                     | 400, 404       |
| POST   | `/employees`       | Create                           | 201 `{ data: Employee }` + `Location` header | 400, 409       |
| PATCH  | `/employees/:id`   | Partial update                   | 200 `{ data: Employee }`                     | 400, 404, 409  |
| DELETE | `/employees/:id`   | Hard delete                      | 204 (no body)                                | 400, 404       |

`/employees/stats` **must** be registered before `/employees/:id`. Express matches the path _before_ any validation runs, so with the
wrong order `GET /employees/stats` would reach the `:id` handler and return `400 invalid id`. A test will lock this in.

### List query parameters

| Param          | Type   | Default     | Rules                                                                                                                                                                                                                                                            |
| -------------- | ------ | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `page`         | int    | 1           | decimal integer, 1–10,000                                                                                                                                                                                                                                        |
| `limit`        | int    | 10          | decimal integer, 1–100. Values over 100 are **rejected**, not silently clamped                                                                                                                                                                                   |
| `search`       | string | —           | trimmed, up to 100 chars (blank = no search), case-insensitive. Split on whitespace: **every** word must appear in first name or last name, **or** the whole term must appear in the email. So "layla had" finds Layla Haddad. `%` and `_` are matched literally |
| `departmentId` | uuid   | —           | single department                                                                                                                                                                                                                                                |
| `status`       | enum   | —           | `ACTIVE`, `ON_LEAVE`, `TERMINATED`                                                                                                                                                                                                                               |
| `sortBy`       | enum   | `createdAt` | `firstName`, `lastName`, `email`, `jobTitle`, `department`, `employmentStatus`, `hireDate`, `createdAt`                                                                                                                                                          |
| `sortOrder`    | enum   | `desc`      | `asc`, `desc`                                                                                                                                                                                                                                                    |

Unknown or repeated query params (`?status=A&status=B`) → `400` (strict).
A secondary sort on `id` (asc) is always added, so the order is fully deterministic _within_ one request.
Sorting by `department` means by department name.
`findMany` and `count` run in one `REPEATABLE READ` transaction, so `total` and `data` come from the same snapshot.
Pages _can_ still shift **between** requests when rows are added or deleted. That is inherent to offset pagination (D-07).
A `page` beyond the last page returns `200` with empty `data` and the correct `meta`. With zero matches, `totalPages` is `0`.

### Shapes

```jsonc
// Employee (response). This is a public contract, NOT the raw Prisma model.
{
  "id": "0193f6a2-…",
  "firstName": "Layla", "lastName": "Haddad",
  "email": "layla.haddad@northwind.example",
  "phone": "+20 100 555 0142",          // or null
  "jobTitle": "Senior Backend Engineer",
  "employmentStatus": "ACTIVE",
  "hireDate": "2023-04-03",
  "department": { "id": "0193…", "name": "Engineering" },
  "createdAt": "2026-12-19T10:00:00.000Z",
  "updatedAt": "2026-12-19T10:00:00.000Z"
}

// meta for the list response
{ "page": 2, "limit": 10, "total": 57, "totalPages": 6 }

// Stats
{
  "total": 57,
  "byStatus": { "ACTIVE": 48, "ON_LEAVE": 5, "TERMINATED": 4 },
  "byDepartment": [ { "departmentId": "0193…", "name": "Engineering", "count": 18 } ]
}

// CreateEmployee request
{
  "firstName": "string 1–100, trimmed",
  "lastName":  "string 1–100, trimmed",
  "email":     "valid email ≤254, trimmed + lowercased",
  "phone":     "optional, ≤30, digits/space/+-() only, at least one digit; \"\" or null → stored as NULL",
  "jobTitle":  "string 1–120, trimmed",
  "departmentId": "uuid, must exist",
  "employmentStatus": "optional, default ACTIVE (applied on create ONLY)",
  "hireDate":  "YYYY-MM-DD, a real calendar date, 1970-01-01 … today + 365 days (future start dates are normal for accepted offers)"
}
```

**PATCH semantics:** send only the fields you want to change, and at least one is required.
An omitted field is **left unchanged**. PATCH never applies defaults, so updating a terminated employee's name cannot
silently set them back to `ACTIVE`. Only `phone` accepts `null` (to clear it).
Implementation rule: one strict base schema **without** defaults. Create = base + defaults. Update = `base.partial()` + "not empty" check.

Unknown body fields → `400` (strict schemas). `id`, `createdAt` and `updatedAt` can never be set by the client.
Stats always list all 3 statuses and every department, including those with `0`.

### Error format (every error, every endpoint)

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [{ "path": "email", "message": "Invalid email address" }],
    "requestId": "c0a8…"
  }
}
```

| Status | `code`                   | When                                                                                                                                                                                              |
| ------ | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 400    | `VALIDATION_ERROR`       | Bad body, query or id, or an unknown `departmentId` (FK error P2003 on the `department_id` column, mapped to a field error). Root-level problems (for example an empty PATCH body) use `path: ""` |
| 400    | `INVALID_JSON`           | Body is not valid JSON                                                                                                                                                                            |
| 404    | `NOT_FOUND`              | Employee id does not exist (a `null` from `findUnique`, or P2025 on update/delete), or unknown route                                                                                              |
| 409    | `EMAIL_TAKEN`            | Unique violation (P2002) **whose target is the email column**. Any other P2002 → 500                                                                                                              |
| 413    | `PAYLOAD_TOO_LARGE`      | Body over 100 kB                                                                                                                                                                                  |
| 415    | `UNSUPPORTED_MEDIA_TYPE` | POST/PATCH without `Content-Type: application/json`                                                                                                                                               |
| 500    | `INTERNAL_ERROR`         | Anything unexpected. Generic message, details only in server logs                                                                                                                                 |
| 503    | `SERVICE_UNAVAILABLE`    | Health check cannot reach the database                                                                                                                                                            |

Prisma error codes are mapped **per operation**, never globally by code alone. The service writes the scalar `departmentId`
(not a nested `connect`), so a missing department always shows up as P2003 and never as P2025.
We confirm the exact error metadata from the `pg` driver adapter with real tests before relying on it.

## 6. Responsibilities

| Area                                                               | Owner                                                               | Reviewer               |
| ------------------------------------------------------------------ | ------------------------------------------------------------------- | ---------------------- |
| Planning, architecture, task briefs, integration                   | Claude                                                              | Codex                  |
| Workspace + tooling setup (Phase 2)                                | Claude                                                              | Codex                  |
| Prisma schema, migrations, seed (Phase 3)                          | Codex implements Claude's approved design                           | Claude                 |
| Backend modules, validation, error mapping, OpenAPI (Phase 4–5, 7) | Codex                                                               | Claude                 |
| Backend integration tests                                          | Codex                                                               | Claude                 |
| Frontend (all UI, TanStack Query, forms, table)                    | Claude                                                              | Codex                  |
| Shared `contracts` package                                         | Claude defines, then hands write ownership to Codex for backend use | —                      |
| Docs, learning center, phase reports                               | Claude                                                              | Codex (accuracy check) |

Only one agent ever holds write ownership of a file set at a time. The current owner is tracked in `.ai-handoff/PLAN.md`.
