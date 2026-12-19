import { departmentListResponseSchema } from "@ems/contracts";
import { apiRequest } from "@/lib/api-client";

export async function listDepartments(signal?: AbortSignal) {
  const response = await apiRequest("/departments", departmentListResponseSchema, { signal });
  return response.data;
}
