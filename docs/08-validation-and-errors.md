# 08 — Validation and Errors

## Why TypeScript is not enough

TypeScript checks _your code_ at build time. An HTTP body is just text from the internet at _run time_; TypeScript has already been erased. Someone can send `{"email": 42}` with curl. Runtime validation (Zod) is what actually checks it.

## One schema, three uses

[packages/contracts/src/employee.ts](../packages/contracts/src/employee.ts) defines the rules once:

1. **Frontend form** — `zodResolver(createEmployeeSchema)` gives instant field errors ([employee-form.tsx](../apps/web/src/features/employees/components/employee-form.tsx)).
2. **Backend** — controllers call `validate(schema, req.body)`; this is the real gate.
3. **Docs** — OpenAPI is generated from the same schemas.

Zod also **transforms**: trims names, lowercases emails, turns `""` phone into `null`, converts `"2"` → `2` in query strings, applies `employmentStatus = "ACTIVE"` on create (and **never** on PATCH — see D-13).

`z.strictObject` rejects unknown fields: a client sending `{"id": "...", "createdAt": "..."}` gets a 400 instead of silently being ignored or, worse, written.

## Three layers of defence

| Layer                 | Catches                                  | Example                                    |
| --------------------- | ---------------------------------------- | ------------------------------------------ |
| Form (Zod in browser) | typos, empty fields — before any request | "Must be a valid email address"            |
| API (Zod on server)   | anything a non-browser client sends      | `?limit=500` → 400                         |
| Database constraints  | races and anything that bypasses the API | concurrent duplicate email → `P2002` → 409 |

## The error contract

Every error response has the same shape, so the frontend handles all of them with one code path ([api-client.ts](../apps/web/src/lib/api-client.ts)):

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request",
    "details": [{ "path": "email", "message": "Must be a valid email address" }],
    "requestId": "c0a8…"
  }
}
```

- `code` is for programs (switch on it), `message` is for humans.
- `details[].path` matches form field names, so the form puts server errors under the right input ([employee-form.tsx `applyServerError`](../apps/web/src/features/employees/components/employee-form.tsx)).
- `requestId` links a user-visible error to the server log line.

## How database errors become HTTP errors

[lib/errors.ts](../apps/api/src/lib/errors.ts) translates Prisma error codes **per operation**:

| Prisma code              | Meaning                | Becomes                                  |
| ------------------------ | ---------------------- | ---------------------------------------- |
| `P2002` on email         | unique violation       | 409 `EMAIL_TAKEN`                        |
| `P2003` on department FK | referenced row missing | 400 `VALIDATION_ERROR` on `departmentId` |
| `P2025` on update/delete | row not found          | 404 `NOT_FOUND`                          |
| anything else            | unexpected             | rethrown → 500 `INTERNAL_ERROR`          |

"Per operation" matters: P2025 during _create_ would mean something else entirely, so it's not blindly mapped to 404.

## Production safety

The error handler never sends stack traces, SQL, or constraint names to the client. Unexpected errors return a generic `"Internal server error"` and the full error (message + stack) goes to the **server log** only — attackers learn nothing, developers can still debug.

## Common mistakes

- Validating only in the frontend ("the form already checks it").
- Checking "does this email exist?" then inserting — two requests race past the check. Let the unique index decide.
- Returning 200 with `{ success: false }` — clients, caches and monitoring all rely on real status codes.
- Leaking `error.message` from the database to users.
- Applying defaults on PATCH and silently overwriting data.
