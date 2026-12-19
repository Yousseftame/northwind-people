# 07 — The Complete Request Lifecycle (the Phase 4 vertical slice)

One user action, followed through every layer: **the user selects "Active" in the status filter.**

```mermaid
sequenceDiagram
  participant U as User
  participant R as React (EmployeesPage)
  participant Q as TanStack Query
  participant B as Browser fetch
  participant E as Express API
  participant P as Prisma
  participant D as PostgreSQL

  U->>R: picks "Active"
  R->>R: URL becomes ?status=ACTIVE (page reset to 1)
  R->>Q: useEmployees({page:1, status:"ACTIVE", …})
  Q->>Q: key ["employees","list",{…}] not cached → fetch
  Q->>B: listEmployees(params, signal)
  B->>E: GET /api/v1/employees?page=1&limit=10&status=ACTIVE&…
  E->>E: requestLog → helmet → cors → json
  E->>E: route GET / → controller.list → Zod validates query
  E->>P: service.list(query)
  P->>D: BEGIN REPEATABLE READ; SELECT … LIMIT 10 OFFSET 0; SELECT COUNT(*) …; COMMIT
  D-->>P: rows + count
  P-->>E: Employee rows (+ department)
  E->>E: mapper → public JSON {data, meta}
  E-->>B: 200 OK + JSON
  B-->>Q: apiRequest validates JSON against the contract
  Q-->>R: data → re-render table
```

## Step by step, with the files

| #   | Where                                                                                                                            | What happens                                                                                                                                                               |
| --- | -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | [employee-filters.tsx](../apps/web/src/features/employees/components/employee-filters.tsx)                                       | `onValueChange` → `onChange({ status: "ACTIVE" })`                                                                                                                         |
| 2   | [list-params.ts](../apps/web/src/features/employees/hooks/list-params.ts)                                                        | `applyListParamsChange` resets `page` to 1 because a filter changed; `serializeListParams` writes `?status=ACTIVE`                                                         |
| 3   | [use-employee-list-params.ts](../apps/web/src/features/employees/hooks/use-employee-list-params.ts)                              | React Router's `useSearchParams` re-renders the page with new params                                                                                                       |
| 4   | [use-employee-queries.ts](../apps/web/src/features/employees/hooks/use-employee-queries.ts)                                      | New query key → TanStack Query calls `listEmployees`; `keepPreviousData` keeps the old rows visible (faded, non-interactive) meanwhile                                     |
| 5   | [employees.api.ts](../apps/web/src/features/employees/api/employees.api.ts) → [api-client.ts](../apps/web/src/lib/api-client.ts) | Builds the URL, calls `fetch`, passes the `AbortSignal` (a newer request cancels an outdated one)                                                                          |
| 6   | Browser                                                                                                                          | Cross-origin request: CORS headers checked on the response                                                                                                                 |
| 7   | [app.ts](../apps/api/src/app.ts)                                                                                                 | Middleware pipeline (see [05](05-backend-architecture.md))                                                                                                                 |
| 8   | [employee.routes.ts](../apps/api/src/modules/employees/employee.routes.ts)                                                       | `GET /` → `controller.list`                                                                                                                                                |
| 9   | [employee.controller.ts](../apps/api/src/modules/employees/employee.controller.ts)                                               | `validate(listEmployeesQuerySchema, req.query)` → `{ page: 1, limit: 10, status: "ACTIVE", sortBy: "createdAt", sortOrder: "desc" }` (strings converted, defaults applied) |
| 10  | [employee.service.ts](../apps/api/src/modules/employees/employee.service.ts)                                                     | Builds `where`, `orderBy: [{ createdAt: "desc" }, { id: "asc" }]`, runs `findMany` + `count` in one transaction                                                            |
| 11  | PostgreSQL                                                                                                                       | Executes SQL, returns rows                                                                                                                                                 |
| 12  | [employee.mapper.ts](../apps/api/src/modules/employees/employee.mapper.ts)                                                       | `Date` objects → `"2023-04-03"` / ISO strings; only public fields                                                                                                          |
| 13  | controller                                                                                                                       | `res.json({ data, meta })` → **200**                                                                                                                                       |
| 14  | api-client                                                                                                                       | Validates the JSON with `employeeListResponseSchema` (catches API drift)                                                                                                   |
| 15  | [employee-table.tsx](../apps/web/src/features/employees/components/employee-table.tsx)                                           | TanStack Table renders rows; [table-pagination.tsx](../apps/web/src/features/employees/components/table-pagination.tsx) shows "Showing 1–10 of 48"                         |

## What if it fails?

- Zod rejects the query → `AppError(400)` thrown → Express 5 forwards to [errorHandler.ts](../apps/api/src/middleware/errorHandler.ts) → `{ error: { code: "VALIDATION_ERROR", details } }`.
- The API is down → `fetch` throws → `ApiError("NETWORK_ERROR")` → TanStack Query retries twice → `ErrorState` with a **Try again** button.
- Each request carries an `X-Request-Id`; the same id appears in the server log line and in the error body, so you can find the exact log entry for a user's error.

## Try it yourself

1. Open DevTools → Network, filter `employees`, change filters, and watch the requests (and the `OPTIONS` preflight on writes).
2. Open the **TanStack Query Devtools** (flower icon, bottom-left) to see each query key and when it becomes stale.
3. Watch the API terminal: one log line per request with method, path, status, and duration.
