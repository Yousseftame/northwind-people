import type { ErrorCode, ErrorDetail } from "@ems/contracts";
import { Prisma } from "../generated/prisma/client.js";
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: ErrorDetail[],
  ) {
    super(message);
  }
}
export const missingEmployee = () => new AppError(404, "NOT_FOUND", "Employee not found");
export const invalid = (details: ErrorDetail[]) =>
  new AppError(400, "VALIDATION_ERROR", "Invalid request", details);

// Classic engines supply target/field_name. PrismaPg supplies a constraint in the adapter cause.
function matchesConstraint(meta: Record<string, unknown> | undefined, names: string[]) {
  const adapter = meta?.driverAdapterError as
    { cause?: { constraint?: { index?: string; fields?: string[] } } } | undefined;
  const constraint = adapter?.cause?.constraint;
  return [meta?.target, meta?.field_name, constraint?.index, constraint?.fields].some((value) => {
    const field = Array.isArray(value) && value.length === 1 ? value[0] : value;
    return typeof field === "string" && names.includes(field.replace(/ \(index\)$/, ""));
  });
}
export function employeeWriteError(error: unknown, operation: "create" | "update" | "delete"): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (operation !== "create" && error.code === "P2025") throw missingEmployee();
    if (operation !== "delete") {
      if (error.code === "P2002" && matchesConstraint(error.meta, ["email", "employees_email_key"]))
        throw new AppError(409, "EMAIL_TAKEN", "Email is already in use");
      if (
        error.code === "P2003" &&
        matchesConstraint(error.meta, ["departmentId", "department_id", "employees_department_id_fkey"])
      )
        throw invalid([{ path: "departmentId", message: "Department does not exist" }]);
    }
  }
  throw error;
}
