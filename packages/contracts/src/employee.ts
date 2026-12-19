import { z } from "zod";
import { departmentSchema } from "./department.js";

// ---------- Enums (shared by DB, API and UI) ----------

export const EMPLOYMENT_STATUSES = ["ACTIVE", "ON_LEAVE", "TERMINATED"] as const;
export const employmentStatusSchema = z.enum(EMPLOYMENT_STATUSES);
export type EmploymentStatus = z.infer<typeof employmentStatusSchema>;

/** Allowlist: the API refuses to sort by anything else (D-07, A8). */
export const EMPLOYEE_SORT_FIELDS = [
  "firstName",
  "lastName",
  "email",
  "jobTitle",
  "department",
  "employmentStatus",
  "hireDate",
  "createdAt",
] as const;
export const employeeSortFieldSchema = z.enum(EMPLOYEE_SORT_FIELDS);
export type EmployeeSortField = z.infer<typeof employeeSortFieldSchema>;

export const SORT_ORDERS = ["asc", "desc"] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];

export const PAGINATION = { defaultLimit: 10, maxLimit: 100, maxPage: 10_000 } as const;

// ---------- Field rules ----------

const requiredText = (max: number) =>
  z.string({ message: "Required" }).trim().min(1, "Required").max(max, `Must be at most ${max} characters`);

export const emailField = z
  .string({ message: "Required" })
  .trim()
  .toLowerCase()
  .min(1, "Required")
  .max(254, "Must be at most 254 characters")
  .regex(z.regexes.email, "Must be a valid email address");

/** "" or null clears the phone (stored as NULL). */
const phoneField = z
  .string()
  .trim()
  .max(30, "Must be at most 30 characters")
  .regex(/^[0-9+\-() ]*$/, "Only digits, spaces and + - ( ) are allowed")
  .refine((value) => value === "" || /\d/.test(value), "Must contain at least one digit")
  .transform((value) => (value === "" ? null : value))
  .nullable();

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_HIRE_DATE = "1970-01-01";

/** Latest allowed hire date: today + 365 days, as YYYY-MM-DD (UTC). Evaluated on every parse. */
export function maxHireDate(now: Date = new Date()): string {
  return new Date(now.getTime() + 365 * DAY_MS).toISOString().slice(0, 10);
}

/** True when the string is a real calendar date (rejects 2023-02-30). */
function isRealDate(value: string): boolean {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const hireDateField = z
  .string({ message: "Required" })
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the format YYYY-MM-DD")
  .refine(isRealDate, "Must be a real calendar date")
  .refine((value) => value >= MIN_HIRE_DATE, `Must be on or after ${MIN_HIRE_DATE}`)
  .refine((value) => value <= maxHireDate(), "Must be at most one year in the future");

/**
 * Base fields WITHOUT defaults. Never put .default() here:
 * Zod 4 applies defaults even inside .partial(), which would make PATCH overwrite data (D-13).
 */
const employeeBaseShape = {
  firstName: requiredText(100),
  lastName: requiredText(100),
  email: emailField,
  phone: phoneField,
  jobTitle: requiredText(120),
  departmentId: z.uuid({ message: "Choose a department" }),
  employmentStatus: employmentStatusSchema,
  hireDate: hireDateField,
};

// ---------- Requests ----------

/** POST /employees body. Defaults are applied here, and only here. */
export const createEmployeeSchema = z.strictObject({
  ...employeeBaseShape,
  phone: phoneField.optional(),
  employmentStatus: employmentStatusSchema.default("ACTIVE"),
});
/** What the client sends. */
export type CreateEmployeeInput = z.input<typeof createEmployeeSchema>;
/** What the server gets after validation (trimmed, lowercased, defaults applied). */
export type CreateEmployeeData = z.output<typeof createEmployeeSchema>;

/** PATCH /employees/:id body. Omitted fields stay unchanged; at least one field is required. */
export const updateEmployeeSchema = z
  .strictObject(employeeBaseShape)
  .partial()
  .refine((body) => Object.keys(body).length > 0, {
    message: "Provide at least one field to update",
  });
export type UpdateEmployeeInput = z.input<typeof updateEmployeeSchema>;
export type UpdateEmployeeData = z.output<typeof updateEmployeeSchema>;

/** Query strings arrive as text: "?page=2" is the string "2", never the number 2. */
const integerParam = (fallback: number, min: number, max: number) =>
  z
    .string()
    .regex(/^\d+$/, "Must be a whole number")
    .transform(Number)
    .pipe(z.number().int().min(min, `Must be at least ${min}`).max(max, `Must be at most ${max}`))
    .default(fallback);

/** GET /employees query string. Unknown or repeated parameters are rejected. */
export const listEmployeesQuerySchema = z.strictObject({
  page: integerParam(1, 1, PAGINATION.maxPage),
  limit: integerParam(PAGINATION.defaultLimit, 1, PAGINATION.maxLimit),
  search: z
    .string()
    .trim()
    .max(100, "Must be at most 100 characters")
    .transform((value) => (value === "" ? undefined : value))
    .optional(),
  departmentId: z.uuid({ message: "Must be a valid UUID" }).optional(),
  status: employmentStatusSchema.optional(),
  sortBy: employeeSortFieldSchema.default("createdAt"),
  sortOrder: z.enum(SORT_ORDERS).default("desc"),
});
export type ListEmployeesQueryInput = z.input<typeof listEmployeesQuerySchema>;
export type ListEmployeesQuery = z.output<typeof listEmployeesQuerySchema>;

// ---------- Responses (public contract, NOT the Prisma model) ----------

export const employeeSchema = z.object({
  id: z.uuid(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  jobTitle: z.string(),
  employmentStatus: employmentStatusSchema,
  /** Calendar date, "YYYY-MM-DD". Never convert it to a JS Date in the browser. */
  hireDate: z.iso.date(),
  department: departmentSchema,
  /** ISO 8601 UTC timestamp, e.g. "2026-12-19T10:00:00.000Z". */
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type Employee = z.infer<typeof employeeSchema>;

export const paginationMetaSchema = z.object({
  page: z.number().int(),
  limit: z.number().int(),
  total: z.number().int(),
  totalPages: z.number().int(),
});
export type PaginationMeta = z.infer<typeof paginationMetaSchema>;

export const employeeListResponseSchema = z.object({
  data: z.array(employeeSchema),
  meta: paginationMetaSchema,
});
export type EmployeeListResponse = z.infer<typeof employeeListResponseSchema>;

export const employeeResponseSchema = z.object({ data: employeeSchema });
export type EmployeeResponse = z.infer<typeof employeeResponseSchema>;

export const employeeStatsSchema = z.object({
  total: z.number().int(),
  /** Always contains all three statuses, including zeros. */
  byStatus: z.record(employmentStatusSchema, z.number().int()),
  /** Every department, including those with zero employees, sorted by name. */
  byDepartment: z.array(z.object({ departmentId: z.uuid(), name: z.string(), count: z.number().int() })),
});
export type EmployeeStats = z.infer<typeof employeeStatsSchema>;

export const employeeStatsResponseSchema = z.object({ data: employeeStatsSchema });
export type EmployeeStatsResponse = z.infer<typeof employeeStatsResponseSchema>;
