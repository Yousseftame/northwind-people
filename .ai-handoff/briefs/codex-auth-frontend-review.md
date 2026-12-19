# Brief for Codex — READ-ONLY review of Phase 11 frontend auth (do not modify any file; do not call other agents)

Project: npm workspaces Employee Management (apps/web = React 19 + Vite 8 + TanStack Query 5 + React Router 7.18 + RHF + Zod 4; apps/api = Express 5; packages/contracts = shared Zod). Design: `.ai-handoff/DECISIONS.md` D-21..D-27. Backend (you wrote it) uses an httpOnly session cookie, 401 UNAUTHENTICATED / 401 INVALID_CREDENTIALS / 403 FORBIDDEN / 429 TOO_MANY_REQUESTS, same-origin via Vite proxy (`apps/web/vite.config.ts`, `VITE_API_URL=/api/v1`).

Files to review (Claude wrote them):

- `apps/web/src/features/auth/**` (api, hooks: use-auth.ts, safe-redirect.ts; components: require-auth.tsx, login-form.tsx, user-menu.tsx; tests)
- `apps/web/src/pages/login-page.tsx`, `apps/web/src/app/router.tsx`, `apps/web/src/app/app-layout.tsx`
- `apps/web/src/lib/query-client.ts` (global 401 handling), `apps/web/src/lib/api-client.ts`, `apps/web/src/lib/env.ts`
- role-based UI: `apps/web/src/pages/employees-page.tsx`, `apps/web/src/pages/employee-details-page.tsx`, `apps/web/src/features/employees/components/employee-table.tsx`
- `packages/contracts/src/auth.ts`

Look for real problems only: security holes (open redirect bypasses, data from one user visible to the next after logout/login, token exposure), auth state races (login/logout/expiry transitions, React Router v7 navigation timing, StrictMode double effects, TanStack Query cache edge cases e.g. removeQueries on mounted observers, me query refetch behaviour, cross-tab logout), 401 loops, broken redirect flows, role UI gaps (any path where a VIEWER sees a write action or an ADMIN loses one), accessibility of the login form/user menu, mismatch with the backend contract, tests that don't test what they claim.

You may run offline checks: `npm run typecheck -w @ems/web`, `npx eslint apps/web`, `npm test -w @ems/web`.

Output: numbered findings, each: severity (bug / should-fix / nit), file:line, problem, concrete failure scenario, suggested fix. Max 500 words. Report nothing for code that is correct.
