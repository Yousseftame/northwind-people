import {
  employeeListResponseSchema,
  employeeResponseSchema,
  employeeStatsResponseSchema,
  type CreateEmployeeInput,
  type ListEmployeesQuery,
  type UpdateEmployeeInput,
} from "@ems/contracts";
import { apiRequest } from "@/lib/api-client";

/** One function per endpoint. Components never call these directly; they use the hooks. */

export function listEmployees(params: ListEmployeesQuery, signal?: AbortSignal) {
  return apiRequest("/employees", employeeListResponseSchema, { query: { ...params }, signal });
}

export async function getEmployee(id: string, signal?: AbortSignal) {
  const response = await apiRequest(`/employees/${encodeURIComponent(id)}`, employeeResponseSchema, {
    signal,
  });
  return response.data;
}

export async function getEmployeeStats(signal?: AbortSignal) {
  const response = await apiRequest("/employees/stats", employeeStatsResponseSchema, { signal });
  return response.data;
}

export async function createEmployee(input: CreateEmployeeInput) {
  const response = await apiRequest("/employees", employeeResponseSchema, { method: "POST", body: input });
  return response.data;
}

export async function updateEmployee(id: string, input: UpdateEmployeeInput) {
  const response = await apiRequest(`/employees/${encodeURIComponent(id)}`, employeeResponseSchema, {
    method: "PATCH",
    body: input,
  });
  return response.data;
}

export async function deleteEmployee(id: string) {
  await apiRequest(`/employees/${encodeURIComponent(id)}`, null, { method: "DELETE" });
}
