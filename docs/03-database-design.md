# 03 — Database Design

Files: [schema.prisma](../apps/api/prisma/schema.prisma) · [migration SQL](../apps/api/prisma/migrations/20261219134939_init/migration.sql) · [seed.ts](../apps/api/prisma/seed.ts) · [compose.yaml](../compose.yaml)

## 1. What a relational database is (frontend translation)

Imagine your React state as an array of objects. A **relational database** stores data in **tables**:

- A table is like a typed array.
- Each **row** is one object.
- Each **column** is a property with a fixed type.

The difference from React state is that the database **enforces rules** on every write, from every client, forever. **PostgreSQL** is the program that stores the tables on disk and runs those rules. It answers **SQL** queries, handles many users at once and survives crashes.

It runs in Docker (`compose.yaml`), so everyone gets the same version with one command and nothing is installed on your Mac.

## 2. Our tables

```mermaid
erDiagram
  departments ||--o{ employees : "has many"
  departments {
    uuid id PK
    varchar name UK
    timestamptz created_at
    timestamptz updated_at
  }
  employees {
    uuid id PK
    varchar first_name
    varchar last_name
    varchar email UK
    varchar phone "nullable"
    varchar job_title
    uuid department_id FK
    employment_status status "enum"
    date hire_date
    timestamptz created_at
    timestamptz updated_at
  }
```

| Concept               | Where you see it                                      | What it guarantees                                                                  |
| --------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------- |
| **Primary key** (PK)  | `id`                                                  | Every row has a unique, never-null identifier.                                      |
| **Foreign key** (FK)  | `employees.department_id → departments.id`            | An employee can only point to a department that exists.                             |
| **Unique constraint** | `employees.email`, `departments.name`                 | No two rows share the value, even when two requests arrive at the same millisecond. |
| **NOT NULL**          | Every column except `phone`                           | "Required", enforced by the database itself.                                        |
| **Default**           | `status DEFAULT 'ACTIVE'`, `created_at DEFAULT now()` | A value when none is given.                                                         |
| **Enum**              | `employment_status`                                   | Only `ACTIVE`, `ON_LEAVE` or `TERMINATED` can be stored.                            |

## 3. One-to-many and why departments are a separate table

One department has many employees; each employee belongs to exactly one department. The "many" side holds the pointer, `department_id`. A department stores **no** list of employees. "Engineering's employees" is a _query_:

```sql
SELECT * FROM employees WHERE department_id = '…';
```

**What would go wrong if every employee stored `department: "Engineering"` as text?** This is the problem **normalization** solves:

- **Typos create fake departments.** "Engineering", "engineering" and "Enginering" would all exist.
- **Renaming is dangerous.** Renaming a department means updating thousands of rows; miss one and the data is inconsistent.
- **No source of truth.** You can't list departments that currently have no employees.
- **Wasted space.** The same text is repeated on every row.

With a separate table, the name lives in **one** row. A rename is one `UPDATE`, and the FK makes typos impossible.

**Deletion behaviour:** the FK uses `ON DELETE RESTRICT`. PostgreSQL refuses to delete a department that still has employees, which is safer than `CASCADE` (deleting the employees too) or `SET NULL` (leaving them orphaned).

## 4. ID type: UUID v7

| Option                  | Pros                                              | Cons                                                                                        |
| ----------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `SERIAL` int (1, 2, 3…) | Small, readable                                   | Reveals how many records exist. Easy to guess (`/employees/2`). Collides when merging data. |
| UUID v4                 | Unguessable                                       | Random order, so index inserts jump around                                                  |
| **UUID v7** ✅          | Unguessable _and_ time-ordered, so index-friendly | 16 bytes, not human-friendly                                                                |

Prisma generates it: `@default(uuid(7))`. If HR ever needs short numbers, add a separate `employee_number` column; don't change the primary key.

## 5. Dates and times

- `hire_date` is a **`DATE`**: a calendar day, with no time and no time zone. The API sends it as the text `"2023-04-03"`. If it were a JavaScript `Date`, a user in New York would see "April 2" (midnight UTC is still the previous evening there). See [format.ts](../apps/web/src/lib/format.ts).
- `created_at` / `updated_at` are **`TIMESTAMPTZ`**: exact moments, stored in UTC and shown in the user's local time.

## 6. Indexes, designed from real queries

An **index** is like the index at the back of a book. Without one, PostgreSQL reads every row (a _sequential scan_); with one, it jumps straight to the matches.

| Index                         | Query it serves                                                                                                              |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `employees_pkey (id)`         | `GET /employees/:id`, update, delete                                                                                         |
| `employees_email_key` UNIQUE  | Duplicate-email protection                                                                                                   |
| `employees_department_id_idx` | Department filter, stats `GROUP BY`, and the FK check on department delete. **PostgreSQL does not index FKs automatically.** |
| `departments_name_key` UNIQUE | Unique names                                                                                                                 |

**Not indexed on purpose:**

- `status` has only 3 values, so an index barely helps.
- Searches use `ILIKE '%term%'`, which a normal B-tree index cannot use.

At 60 rows every query takes well under a millisecond. See [13-scalability.md](13-scalability.md) for when this changes.

## 7. Application validation vs database constraints

|                  | Zod (application)                     | Constraints (database)       |
| ---------------- | ------------------------------------- | ---------------------------- |
| Purpose          | Friendly, per-field messages, early   | The **last line of defence** |
| Can be bypassed? | Yes: a script, another service, a bug | No                           |
| Race conditions? | Cannot prevent them                   | Prevents them (unique index) |

We use **both**. Example: two "create" requests with the same email arrive together. Both pass Zod. The unique index lets exactly one insert succeed, and the other gets error `P2002`, which we turn into **409**. The test `allows exactly one racing create` in [api.test.ts](../apps/api/tests/api.test.ts) proves it.

## 8. Transactions

A **transaction** groups statements into all-or-nothing. We use one in `list()` ([employee.service.ts](../apps/api/src/modules/employees/employee.service.ts)) for a subtler reason. The `findMany` (the page) and the `count` (the total) run in one `REPEATABLE READ` transaction, so they see the _same snapshot_. Without it, an insert between the two queries could make "Showing 1–10 of 57" disagree with the rows shown.

## 9. Migrations and seed data

- A **migration** is a versioned SQL file that changes the schema. Think of it as Git commits for your database structure. They live in `prisma/migrations/`, are committed to Git, and are applied in order. PostgreSQL records which ones have run in a `_prisma_migrations` table.
- `npm run db:migrate -w @ems/api -- --name add_x` (development): diffs `schema.prisma` against the database, writes a new migration file and applies it.
- `npm run db:deploy -w @ems/api` (CI, production, tests): applies existing migrations only and never generates new ones.
- **Seed data** is fictional demo data. Our seed is **idempotent** (safe to run many times): it _upserts_ by email and never deletes. It even validates each record with the shared Zod schema.

## 10. Connection pooling and the database client

Opening a database connection is slow (TCP plus authentication). A **pool** keeps a few connections open and lends them to requests. The `pg` driver (wrapped by `@prisma/adapter-pg`) does this inside the single `PrismaClient` in [lib/prisma.ts](../apps/api/src/lib/prisma.ts).

**Beginner mistake:** creating a `new PrismaClient()` per request. You quickly run out of connections.

## 11. ORMs: trade-offs

Prisma maps tables to typed objects (`prisma.employee.findMany(...)`).

**Pros:**

- Type safety.
- Migrations.
- Protection against SQL injection.
- Readable code.

**Cons:**

- It hides the SQL, which can hide slow queries.
- Some advanced SQL needs `$queryRaw`.

**Alternatives:** raw SQL with `pg`, a query builder (Kysely, Knex) or Drizzle. Learn SQL anyway, because the ORM _generates_ SQL ([04-sql-fundamentals.md](04-sql-fundamentals.md)).

## 12. Hard delete vs soft delete

- **Hard delete (ours):** `DELETE` removes the row.
- **Soft delete:** set `deleted_at = now()` and filter it out everywhere. It keeps history, but every query must remember `WHERE deleted_at IS NULL`, and unique emails become tricky.

Our business need ("this person left") is covered by `status = TERMINATED`, so we chose hard delete (DECISIONS D-05).

## 13. Safe operations

| Task                      | Command                                      | Destructive?                                                     |
| ------------------------- | -------------------------------------------- | ---------------------------------------------------------------- |
| Start / stop the database | `npm run db:up` / `npm run db:down`          | No (data stays in the `ems-pgdata` volume)                       |
| Apply migrations          | `npm run db:deploy -w @ems/api`              | No                                                               |
| Create a migration        | `npm run db:migrate -w @ems/api -- --name x` | May ask to reset if the schema has drifted. **Read the prompt.** |
| Seed                      | `npm run db:seed -w @ems/api`                | No                                                               |
| Inspect visually          | `npm run db:studio -w @ems/api`              | No (but edits in Studio are real)                                |
| **Reset everything**      | `npx prisma migrate reset` (in `apps/api`)   | ⚠️ **Deletes all data** in the dev database                      |
| **Delete the volume**     | `docker compose down -v`                     | ⚠️ **Deletes the database files permanently**                    |

Never run the last two on a database holding data you care about.
