# 10 — Testing

```bash
npm test                    # everything (builds contracts first)
npm test -w @ems/api        # 33 backend integration tests (needs Docker DB running)
npm test -w @ems/web        # 12 frontend tests (no backend needed)
npm run test:watch -w @ems/api
```

## Backend: integration tests against a real database

[apps/api/tests/api.test.ts](../apps/api/tests/api.test.ts) uses **Supertest** to send real HTTP requests to `createApp()` (Supertest opens a temporary loopback port itself; no running API, no browser) and checks status codes, bodies, and what actually landed in PostgreSQL.

Why a **real** database instead of mocking Prisma? The most important behaviour lives _in_ PostgreSQL: unique indexes under concurrency, FK errors, `ILIKE` escaping, transaction snapshots. A mock would happily pass while production fails.

### Isolation (never touch dev data)

- Tests load [apps/api/.env.test](../apps/api/.env.test.example) → database `employee_management_test`.
- [tests/guard.ts](../apps/api/tests/guard.ts) refuses to run unless the URL's database name is **exactly** `employee_management_test`, and [tests/setup.ts](../apps/api/tests/setup.ts) re-checks `SELECT current_database()` **on the same connection** that then truncates the tables.
- [tests/globalSetup.ts](../apps/api/tests/globalSetup.ts) applies migrations to the test DB before the run.
- `fileParallelism: false`: tests share one database, so they run one file at a time.

### What's covered

Create (normalisation, default status, `Location`, persisted row), invalid input with per-field details, unknown fields, malformed/oversized JSON, 415, duplicate email (case-insensitive), **two concurrent creates → exactly one 201 and one 409**, unknown department on create and update, get/404/malformed id, full and partial update, **partial update doesn't reactivate a terminated employee**, empty PATCH, delete then 404, search (single word, "first last", email, case, literal `%`), each filter and combined, sorting both ways with deterministic ties, pagination edges (empty, partial, beyond last, `totalPages: 0`), invalid pagination params, stats accuracy with zero-filled departments, `/stats` vs `/:id` route order, JSON 404 for unknown routes.

## Frontend tests

Fast, no server: `fetch` is stubbed.

- [list-params.test.ts](../apps/web/src/features/employees/hooks/list-params.test.ts) — URL parsing fallbacks, page reset rules.
- [employee-form.test.tsx](../apps/web/src/features/employees/components/employee-form.test.tsx) — field errors block submit, edit sends only changed fields, a server 409 appears on the email field.
- [api-client.test.ts](../apps/web/src/lib/api-client.test.ts) — error parsing, 204 rules, contract mismatch, network errors.

## Manual end-to-end checks (done in a real browser)

See the checklist in the README → "Verify it works". Automated E2E (Playwright) is a sensible next step but was left out to keep the toolchain small.

## Writing a new backend test

```ts
it("rejects a hire date more than a year ahead", async () => {
  // `api`, `path` and `input()` are helpers defined at the top of tests/api.test.ts
  const response = await api.post(path).send({ ...input(), hireDate: "2099-01-01" });
  expect(response.status).toBe(400);
  expect(response.body.error.details).toContainEqual(expect.objectContaining({ path: "hireDate" }));
});
```

Test **behaviour through the public API** (status + body + DB state), not private functions. One reason to fail per test.
