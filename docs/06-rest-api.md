# 06 — REST API

The full contract (shapes, rules, error codes) is in [01-system-design.md §5](01-system-design.md#5-rest-api-contract-apiv1). Interactive docs: **http://127.0.0.1:4000/api/docs** (Swagger UI, generated from the same Zod schemas by [openapi.ts](../apps/api/src/docs/openapi.ts)); raw spec at `/api/openapi.json`.

## HTTP in five minutes

A request is plain text sent over TCP:

```http
PATCH /api/v1/employees/01a2…?x=1 HTTP/1.1      ← method + path + query string
Host: 127.0.0.1:4000                            ← headers (metadata)
Content-Type: application/json

{"employmentStatus":"ON_LEAVE"}                 ← body (JSON)
```

and the response:

```http
HTTP/1.1 200 OK                                 ← status code
Content-Type: application/json; charset=utf-8
X-Request-Id: 7f3c…

{"data":{"id":"01a2…","employmentStatus":"ON_LEAVE", …}}
```

- **Route parameter**: part of the path that identifies _which_ resource (`/employees/:id`).
- **Query parameters**: options for _how_ to read (`?page=2&status=ACTIVE`). Always strings on arrival — that's why the schema converts `"2"` → `2`.
- **Body**: the data you send (POST/PATCH). JSON = JavaScript object syntax as text.
- **Headers**: metadata — content type, CORS, request id, `Location` of a new resource.

## REST

Resources are nouns in URLs (`/employees`), actions are HTTP methods:

| Method | Meaning            | Safe? (no change) | Idempotent? (repeat = same result)                                                                    |
| ------ | ------------------ | ----------------- | ----------------------------------------------------------------------------------------------------- |
| GET    | read               | ✅                | ✅                                                                                                    |
| POST   | create             | ❌                | ❌ (no guarantee; usually two POSTs = two records. Ours returns 201 then 409 because email is unique) |
| PUT    | replace entirely   | ❌                | ✅                                                                                                    |
| PATCH  | change some fields | ❌                | usually ✅ (ours is)                                                                                  |
| DELETE | remove             | ❌                | ✅ (second call → 404, but the state is the same: gone)                                               |

**PUT vs PATCH:** PUT sends the _whole_ object (missing fields = cleared). PATCH sends only changes. We use PATCH; the form sends just the dirty fields ([employee-form-dialog.tsx](../apps/web/src/features/employees/components/employee-form-dialog.tsx)). That's why the server must **never** apply defaults on PATCH (DECISIONS D-13).

**Idempotency matters** because networks retry. Our UI even treats "DELETE → 404" as success: the goal state is reached.

## Status codes we use

| Code                  | When                                                                                        | Example                              |
| --------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------ |
| 200 OK                | successful read/update                                                                      | `GET /employees`                     |
| 201 Created           | new resource; `Location` header points to it                                                | `POST /employees`                    |
| 204 No Content        | success, nothing to return                                                                  | `DELETE /employees/:id`              |
| 400 Bad Request       | input invalid (Zod), malformed JSON, bad id, unknown department                             | `?limit=500`                         |
| 401 Unauthorized      | not signed in / session expired (`UNAUTHENTICATED`), or wrong login (`INVALID_CREDENTIALS`) | no cookie                            |
| 403 Forbidden         | signed in, but not allowed (`FORBIDDEN`)                                                    | VIEWER sends `DELETE`                |
| 429 Too Many Requests | too many failed logins                                                                      | 11th wrong password in 15 min        |
| 404 Not Found         | no such employee / route                                                                    | deleted id                           |
| 409 Conflict          | request is valid but clashes with current data                                              | duplicate email                      |
| 413 / 415             | body too big / not JSON                                                                     | —                                    |
| 500                   | bug or unexpected failure (generic message)                                                 | —                                    |
| 503                   | dependency down                                                                             | `/health` when the DB is unreachable |

Rule of thumb: **4xx = the client should change the request; 5xx = the server has a problem.**

## Versioning

All routes live under `/api/v1`. A breaking change (renaming a field, changing a type) would go to `/api/v2` while `v1` keeps working for old clients. Adding optional fields is not breaking.

## CORS

The browser blocks JavaScript on `http://localhost:5173` from reading responses of `http://127.0.0.1:4000` (a different _origin_) **unless the API says it's allowed** via `Access-Control-Allow-Origin`. For `PATCH`/`DELETE` or JSON bodies, the browser first sends a **preflight** `OPTIONS` request (you can see it in DevTools → Network). Our API allowlists origins from `CORS_ORIGIN` in `.env`. CORS protects _users' browsers_; it is not authentication — `curl` ignores it entirely.

## cURL examples (run while `npm run dev` is up)

Every endpoint except `/health` and `/auth/*` needs a session. Sign in once and keep the cookie in a file (`-c` saves it, `-b` sends it):

```bash
curl -s -c /tmp/ems.cookies -H 'Content-Type: application/json' \
  -d '{"email":"admin@northwind.example","password":"<your password>"}' http://127.0.0.1:4000/api/v1/auth/login
alias ems='curl -s -b /tmp/ems.cookies'   # then use `ems` instead of `curl -s` below
```

```bash
# health
curl -s http://127.0.0.1:4000/api/v1/health

# list: page 1, 5 per page, active engineers named "la", sorted by last name
DEPT=$(curl -s http://127.0.0.1:4000/api/v1/departments | node -pe 'JSON.parse(require("fs").readFileSync(0)).data.find(d=>d.name==="Engineering").id')
curl -s "http://127.0.0.1:4000/api/v1/employees?limit=5&search=la&status=ACTIVE&departmentId=$DEPT&sortBy=lastName&sortOrder=asc"

# stats
curl -s http://127.0.0.1:4000/api/v1/employees/stats

# create (note -i to see status + Location header)
curl -si -X POST http://127.0.0.1:4000/api/v1/employees -H 'Content-Type: application/json' \
  -d "{\"firstName\":\"Test\",\"lastName\":\"Person\",\"email\":\"test.person@northwind.example\",\"jobTitle\":\"Tester\",\"departmentId\":\"$DEPT\",\"hireDate\":\"2026-01-05\"}"

# partial update and delete (replace ID with the id from the Location header)
curl -s -X PATCH http://127.0.0.1:4000/api/v1/employees/ID -H 'Content-Type: application/json' -d '{"employmentStatus":"ON_LEAVE"}'
curl -si -X DELETE http://127.0.0.1:4000/api/v1/employees/ID

# errors on purpose
curl -s "http://127.0.0.1:4000/api/v1/employees?limit=500&sortBy=password"   # 400 with details
curl -s -X POST http://127.0.0.1:4000/api/v1/employees -H 'Content-Type: application/json' -d '{bad'  # 400 INVALID_JSON
```
