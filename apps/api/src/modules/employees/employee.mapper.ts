import type { Employee } from "@ems/contracts";
import type { Prisma } from "../../generated/prisma/client.js";
export const withDepartment = { department: { select: { id: true, name: true } } };
type Row = Prisma.EmployeeGetPayload<{ include: typeof withDepartment }>;
export function toEmployee(row: Row): Employee {
  const {
    id,
    firstName,
    lastName,
    email,
    phone,
    jobTitle,
    employmentStatus,
    department,
    hireDate,
    createdAt,
    updatedAt,
  } = row;
  return {
    id,
    firstName,
    lastName,
    email,
    phone,
    jobTitle,
    employmentStatus,
    department,
    hireDate: hireDate.toISOString().slice(0, 10),
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
  };
}
