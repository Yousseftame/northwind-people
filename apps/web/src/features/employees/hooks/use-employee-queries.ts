import type { ListEmployeesQuery } from "@ems/contracts";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getEmployee, getEmployeeStats, listEmployees } from "../api/employees.api";
import { employeeKeys } from "../api/employee-keys";

export function useEmployees(params: ListEmployeesQuery) {
  return useQuery({
    queryKey: employeeKeys.list(params),
    queryFn: ({ signal }) => listEmployees(params, signal),
    // Keep showing the previous page while the next one loads (no table flicker).
    placeholderData: keepPreviousData,
  });
}

export function useEmployee(id: string) {
  return useQuery({
    queryKey: employeeKeys.detail(id),
    queryFn: ({ signal }) => getEmployee(id, signal),
  });
}

export function useEmployeeStats() {
  return useQuery({
    queryKey: employeeKeys.stats(),
    queryFn: ({ signal }) => getEmployeeStats(signal),
  });
}
