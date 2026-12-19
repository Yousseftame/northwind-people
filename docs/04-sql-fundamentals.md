# 04 — SQL Fundamentals (with our real data)

## Open a SQL shell

```bash
docker compose exec postgres psql -U ems -d employee_management
```

Useful `psql` commands: `\dt` lists tables, `\d employees` describes a table (columns, indexes, FKs), `\x` toggles vertical output, `\q` quits.
Prefer a GUI? Run `npm run db:studio -w @ems/api` (Prisma Studio) or connect DBeaver/TablePlus to `127.0.0.1:5432`, user `ems`, password `ems_local_dev`, database `employee_management`.

## Prisma → SQL, side by side

Prisma builds these queries for us. Seeing the SQL explains what is fast, what is slow, and what can go wrong.

| Prisma (our code)                                                                   | Roughly the SQL PostgreSQL runs                                                           |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `prisma.employee.findUnique({ where: { id } })`                                     | `SELECT * FROM employees WHERE id = $1 LIMIT 1;`                                          |
| `prisma.employee.create({ data })`                                                  | `INSERT INTO employees (id, first_name, …) VALUES ($1, $2, …) RETURNING *;`               |
| `prisma.employee.update({ where: { id }, data: { employmentStatus: "ON_LEAVE" } })` | `UPDATE employees SET status = 'ON_LEAVE', updated_at = now() WHERE id = $1 RETURNING *;` |
| `prisma.employee.delete({ where: { id } })`                                         | `DELETE FROM employees WHERE id = $1 RETURNING *;`                                        |
| `include: { department: … }`                                                        | a second query or a `JOIN` on `departments`                                               |
| `prisma.employee.count({ where })`                                                  | `SELECT COUNT(*) FROM employees WHERE …;`                                                 |
| `groupBy({ by: ["employmentStatus"], _count: true })`                               | `SELECT status, COUNT(*) FROM employees GROUP BY status;`                                 |

`$1, $2` are **parameters**: values are sent separately from the SQL text, which is what makes SQL injection impossible. Never build SQL by gluing strings together.

To see the real SQL, temporarily pass `log: ["query"]` to `new PrismaClient(...)` in [lib/prisma.ts](../apps/api/src/lib/prisma.ts).

## Practice queries (run them in psql)

```sql
-- SELECT + WHERE: active engineers
SELECT first_name, last_name, job_title
FROM employees e
JOIN departments d ON d.id = e.department_id   -- JOIN: combine rows from two tables
WHERE d.name = 'Engineering' AND e.status = 'ACTIVE';

-- ORDER BY + LIMIT + OFFSET: page 2 of 10, newest first (what GET /employees?page=2 does)
SELECT first_name, last_name, created_at
FROM employees
ORDER BY created_at DESC, id ASC    -- id = tie-breaker → deterministic order
LIMIT 10 OFFSET 10;

-- COUNT: how many match (the "total" in our pagination meta)
SELECT COUNT(*) FROM employees WHERE status = 'ON_LEAVE';

-- GROUP BY: headcount per department, including empty departments (LEFT JOIN)
SELECT d.name, COUNT(e.id) AS headcount
FROM departments d
LEFT JOIN employees e ON e.department_id = d.id
GROUP BY d.name
ORDER BY headcount DESC;

-- Case-insensitive search (what our search does, per word)
SELECT first_name, last_name, email FROM employees
WHERE first_name ILIKE '%lay%' OR last_name ILIKE '%lay%' OR email ILIKE '%lay%';

-- INSERT / UPDATE / DELETE inside a transaction you then cancel (safe to experiment!)
BEGIN;
INSERT INTO employees (id, first_name, last_name, email, job_title, department_id, hire_date, updated_at)
VALUES (gen_random_uuid(), 'Test', 'User', 'test.user@northwind.example', 'Tester',
        (SELECT id FROM departments WHERE name = 'Finance'), '2026-01-05', now());
UPDATE employees SET status = 'ON_LEAVE' WHERE email = 'test.user@northwind.example';
DELETE FROM employees WHERE email = 'test.user@northwind.example';
ROLLBACK;   -- undo everything since BEGIN
```

## See the constraints protect you

```sql
-- Duplicate email → ERROR: duplicate key value violates unique constraint "employees_email_key"
INSERT INTO employees (id, first_name, last_name, email, job_title, department_id, hire_date, updated_at)
SELECT gen_random_uuid(), 'X', 'Y', email, 'Z', department_id, '2026-01-01', now() FROM employees LIMIT 1;

-- Delete a department that has employees → ERROR: … violates foreign key constraint (RESTRICT)
DELETE FROM departments WHERE name = 'Engineering';
```

## Read a query plan

```sql
EXPLAIN ANALYZE SELECT * FROM employees WHERE department_id = (SELECT id FROM departments WHERE name = 'Sales');
```

With 60 rows PostgreSQL may still choose a _Seq Scan_: reading 60 rows is cheaper than using the index. The planner decides based on table statistics, so indexes help as the table grows.
