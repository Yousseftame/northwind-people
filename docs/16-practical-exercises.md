# 16 — Practical Exercises

Small exercises first (one per phase), then your independent challenge. Each is optional. Ask for a review when you're done: we'll look at it as senior engineers would.

## Warm-ups (30–60 min each)

| Phase            | Exercise                                                                                  | Hint                                     |
| ---------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------- |
| 2 Setup          | Add `GET /api/v1/version` returning `{ "version": "0.1.0" }` from `apps/api/package.json` | new route file + register in `app.ts`    |
| 3 Database       | In `psql`, write a query: average tenure (years since `hire_date`) per department         | `AVG(age(now(), hire_date))`, `GROUP BY` |
| 4 Vertical slice | Show the department headcount from `/employees/stats` as a small bar list on the page     | data is already in `byDepartment`        |
| 5 CRUD backend   | Write a test: `hireDate` "2099-01-01" → 400 with a `hireDate` detail                      | copy a test in `api.test.ts`             |
| 6 Frontend       | Add a "Copy email" button on the details page with a toast                                | `navigator.clipboard.writeText`          |
| 7 Advanced list  | Add `hireDateFrom`/`hireDateTo` filters (contract → service → UI)                         | `where.hireDate = { gte, lte }`          |
| 8 Quality        | Move focus to the page heading after route changes (accessibility)                        | `useLocation` + `useEffect`              |

## Phase 10 — Your independent challenge: Department CRUD

### Requirements

1. `GET /api/v1/departments` returns each department **with `employeeCount`**.
2. `POST /api/v1/departments` creates a department (`name` required, trimmed, 2–100 chars, unique **case-insensitively**).
3. `PATCH /api/v1/departments/:id` renames a department.
4. `DELETE /api/v1/departments/:id`:
   - **204** if it has no employees;
   - **409** with code `DEPARTMENT_NOT_EMPTY` and a helpful message if it still has employees (the DB already enforces this with `ON DELETE RESTRICT` — map the FK error, don't pre-check only).
5. A **Departments** page (enable the "Soon" sidebar item): table with name + employee count, create/rename dialog, delete confirmation that explains _why_ deletion is blocked when it is.
6. Creating/renaming/deleting a department refreshes the department filter and employee form dropdowns.
7. **Auth:** every department endpoint requires a session; POST/PATCH/DELETE require `ADMIN` (VIEWER → 403). The Departments page hides write actions for viewers.

### Acceptance criteria

- [ ] Contract schemas added to `packages/contracts` (request + response), reused by API and UI.
- [ ] Duplicate name (any casing) → 409 `DEPARTMENT_NAME_TAKEN`, shown on the form field.
- [ ] Delete non-empty → 409 `DEPARTMENT_NOT_EMPTY`; delete empty → 204; delete missing → 404.
- [ ] Integration tests for every rule above, including two concurrent creates with the same name.
- [ ] TanStack Query invalidation keeps employees, departments and stats consistent.
- [ ] `npm run check` passes; OpenAPI shows the new endpoints.
- [ ] A short note in `.ai-handoff/DECISIONS.md` explaining how you enforced case-insensitive uniqueness and why.

### Hints (read only if stuck)

<details><summary>Case-insensitive unique names</summary>
Options: store a normalised copy (`name_normalized` = lowercase) with a UNIQUE index; a functional unique index on `lower(name)` (needs a hand-edited migration); or the `citext` type. Think about which one Prisma supports most simply and what raw SQL inserts would do.
</details>

<details><summary>Employee counts</summary>
Prisma: <code>include: { _count: { select: { employees: true } } }</code>. Check the SQL it generates.
</details>

<details><summary>Mapping the FK error on delete</summary>
Look at how <code>employeeWriteError</code> in <code>lib/errors.ts</code> detects P2003 with the pg adapter; deleting a referenced department raises a foreign-key error too.
</details>

Attempt it first — we'll review your branch together and only show a full solution if you ask.
