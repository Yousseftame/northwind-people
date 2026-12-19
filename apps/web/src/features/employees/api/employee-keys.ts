import type { ListEmployeesQuery } from "@ems/contracts";

/**
 * Query keys are the cache "addresses". They are hierarchical so we can invalidate broadly:
 *   ["employees"]                        → everything about employees
 *   ["employees", "list", {page: 2, …}]  → one specific page/filter combination
 *   ["employees", "detail", id]          → one employee
 *   ["employees", "stats"]               → dashboard numbers
 */
export const employeeKeys = {
  all: ["employees"] as const,
  lists: () => [...employeeKeys.all, "list"] as const,
  list: (params: ListEmployeesQuery) => [...employeeKeys.lists(), params] as const,
  details: () => [...employeeKeys.all, "detail"] as const,
  detail: (id: string) => [...employeeKeys.details(), id] as const,
  stats: () => [...employeeKeys.all, "stats"] as const,
};
