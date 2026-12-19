# 13 — Scalability: from 100 to 100,000 employees

The architecture (stateless API + PostgreSQL) does not need to change. What changes is **how the database is queried**. Rule: _measure first_ (`EXPLAIN ANALYZE`, API timing logs), then fix the slowest thing.

| Area                    | Today (≈100 rows)                                | At 100,000 rows                                          | Fix when needed                                                                                                |
| ----------------------- | ------------------------------------------------ | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Search `ILIKE '%term%'` | full scan, < 1 ms                                | full scan per keystroke-burst, tens of ms+               | `pg_trgm` extension + GIN index on names/email, or PostgreSQL full-text search                                 |
| Pagination `OFFSET`     | trivial                                          | `OFFSET 90000` reads and throws away 90k rows            | **keyset (cursor) pagination**: `WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 10` |
| `COUNT(*)` for totals   | trivial                                          | noticeable on every page view                            | cache totals briefly, or show "10,000+"                                                                        |
| Sorting                 | in-memory sort                                   | sort of many rows                                        | composite indexes matching common sorts, e.g. `(last_name, id)`, `(created_at, id)`                            |
| Stats                   | 2 small `GROUP BY`s + 1 department lookup        | still OK with the `department_id` index                  | short TTL cache (e.g. 30 s), or a materialised view                                                            |
| API instances           | 1                                                | several behind a load balancer                           | already possible: the API keeps no state in memory                                                             |
| DB connections          | small pool                                       | many instances × pool size can exceed PostgreSQL's limit | PgBouncer / managed pooler                                                                                     |
| Frontend bundle         | 812 kB (242 kB gzip), mostly Zod + React + Radix | same                                                     | route-level code splitting (`React.lazy`), or `zod/mini` on the client                                         |

## Indexing strategy

Add an index only for a query you can point to, and verify with `EXPLAIN ANALYZE` that PostgreSQL uses it. Every index speeds reads but slows writes and costs disk.

## What we deliberately did **not** build

Caching layers (Redis), message queues, microservices, read replicas, search engines. Each solves a problem we don't have and adds operational cost. A modular monolith can be split later along the `modules/` boundaries if a real need appears (e.g. a separate team owning payroll).
