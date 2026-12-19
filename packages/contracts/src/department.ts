import { z } from "zod";

export const departmentSchema = z.object({
  id: z.uuid(),
  name: z.string(),
});
export type Department = z.infer<typeof departmentSchema>;

export const departmentListResponseSchema = z.object({
  data: z.array(departmentSchema),
});
export type DepartmentListResponse = z.infer<typeof departmentListResponseSchema>;
