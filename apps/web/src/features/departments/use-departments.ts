import { useQuery } from "@tanstack/react-query";
import { listDepartments } from "./departments.api";

export const departmentKeys = { all: ["departments"] as const };

/** Departments rarely change, so we keep them fresh for 5 minutes. */
export function useDepartments() {
  return useQuery({
    queryKey: departmentKeys.all,
    queryFn: ({ signal }) => listDepartments(signal),
    staleTime: 5 * 60_000,
  });
}
