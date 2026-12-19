# 09 — Frontend Integration

## Server state vs client state

- **Server state** — employees, departments, stats. It lives in PostgreSQL; the browser only has a _copy_ that can go stale. → **TanStack Query**.
- **URL state** — page, filters, search, sort. → **URL search params** (shareable, survives refresh, back button works).
- **Local UI state** — which dialog is open, the search box's draft text. → `useState`.

No Redux: none of our state needs a global store.

## Query keys

[employee-keys.ts](../apps/web/src/features/employees/api/employee-keys.ts):

```ts
["employees"]                                  // everything employee-related
["employees", "list", { page: 2, status: … }]  // one exact list view
["employees", "detail", id]
["employees", "stats"]
```

A key is the cache address. Different filters → different key → separate cache entries, so going back to page 1 is instant. The hierarchy lets us invalidate broadly: `invalidateQueries({ queryKey: ["employees","list"] })` marks **all** list pages stale.

## Queries vs mutations

- `useQuery` **reads** and caches ([use-employee-queries.ts](../apps/web/src/features/employees/hooks/use-employee-queries.ts)).
- `useMutation` **writes** ([use-employee-mutations.ts](../apps/web/src/features/employees/hooks/use-employee-mutations.ts)). After success we:
  - put the returned employee into its detail cache (`setQueryData`) — no extra request,
  - invalidate lists and stats — active ones refetch immediately, inactive ones on next use.

## Pessimistic vs optimistic updates

- **Optimistic**: update the UI first, roll back if the server refuses. Feels instant; complex; misleading when the server often says no.
- **Pessimistic (ours)**: wait for the server, then update. For an HR tool, showing "saved" for something rejected as a duplicate email would be wrong. The spinner on the Save button is the honest cost.

## Loading, errors, refetching

- First load → skeletons (`isPending`).
- Changing page/filters → previous rows stay visible but faded and disabled (`keepPreviousData` + `isPlaceholderData`), so the table doesn't flash empty.
- Failure → `ErrorState` with **Try again** (`refetch()`); 4xx errors are not retried (the request is wrong), network/5xx errors retry twice ([query-client.ts](../apps/web/src/lib/query-client.ts)).
- Data is "fresh" for 30 s; after that TanStack Query refetches when you come back to the tab (`refetchOnWindowFocus`).

## Server-side vs client-side filtering

We **never** download all employees and filter in React. With 100,000 rows that would be megabytes per page view. The API filters, sorts and paginates; the browser only receives 10 rows + `meta.total`.

## Filters + pagination + sorting together

[list-params.ts](../apps/web/src/features/employees/hooks/list-params.ts) is pure functions (unit-tested):

- any change to search/department/status/sort/limit → `page = 1` (old page number is meaningless for a new result set);
- invalid URL values (`?page=abc`) fall back to defaults per field;
- defaults are omitted from the URL to keep links short.

Edge cases handled in [employees-page.tsx](../apps/web/src/pages/employees-page.tsx): deleting the last row on the last page, or opening `?page=99`, jumps to the last real page.

## Avoiding unnecessary requests

- Search is debounced 300 ms ([search-input.tsx](../apps/web/src/features/employees/components/search-input.tsx)): typing "ahmed" sends 1 request, not 5.
- Departments stay **fresh** for 5 minutes (`staleTime`), so no refetch in that window; how long _unused_ data stays in memory is a separate setting (`gcTime`, default 5 min).
- Outdated requests are aborted via `AbortSignal`.

## Forms

React Hook Form + the shared Zod schema. On edit, only **dirty** fields are sent with PATCH. Server errors (`EMAIL_TAKEN`, field `details`) are mapped back onto the inputs; anything else shows a form-level alert. Dialogs can't be dismissed while saving, and focus returns to the button that opened them.
