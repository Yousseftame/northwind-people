import { listEmployeesQuerySchema, type ListEmployeesQuery } from "@ems/contracts";

/**
 * The URL is the single source of truth for the list state (D-09):
 *   /employees?page=2&status=ACTIVE&sortBy=lastName&sortOrder=asc
 * Refresh, back/forward and sharing a link all keep the same view.
 */

const DEFAULTS = listEmployeesQuerySchema.parse({});
const shape = listEmployeesQuerySchema.shape;

/** Read each parameter on its own, so one bad value (?page=abc) falls back to its default instead of breaking the page. */
export function parseListParams(searchParams: URLSearchParams): ListEmployeesQuery {
  const read = <K extends keyof typeof shape>(key: K): ListEmployeesQuery[K] => {
    const raw = searchParams.get(key) ?? undefined;
    const result = shape[key].safeParse(raw);
    return (result.success ? result.data : DEFAULTS[key]) as ListEmployeesQuery[K];
  };
  return {
    page: read("page"),
    limit: read("limit"),
    search: read("search"),
    departmentId: read("departmentId"),
    status: read("status"),
    sortBy: read("sortBy"),
    sortOrder: read("sortOrder"),
  };
}

/** Write params back to the URL, omitting defaults to keep links short. */
export function serializeListParams(params: ListEmployeesQuery): URLSearchParams {
  const result = new URLSearchParams();
  for (const [key, value] of Object.entries(params) as [keyof ListEmployeesQuery, unknown][]) {
    if (value === undefined || value === "" || value === DEFAULTS[key]) continue;
    result.set(key, String(value));
  }
  return result;
}

/** Filters/search/sort change WHICH rows match, so the old page number is meaningless → back to page 1. */
const RESETS_PAGE: (keyof ListEmployeesQuery)[] = [
  "search",
  "departmentId",
  "status",
  "sortBy",
  "sortOrder",
  "limit",
];

export function applyListParamsChange(
  current: ListEmployeesQuery,
  change: Partial<ListEmployeesQuery>,
): ListEmployeesQuery {
  const next = { ...current, ...change };
  const resetsPage = RESETS_PAGE.some((key) => key in change && change[key] !== current[key]);
  if (resetsPage && !("page" in change)) next.page = 1;
  return next;
}

export function hasActiveFilters(params: ListEmployeesQuery): boolean {
  return Boolean(params.search || params.departmentId || params.status);
}
