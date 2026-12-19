import type {
  CreateEmployeeData,
  UpdateEmployeeData,
  ListEmployeesQuery,
  EmployeeListResponse,
  EmployeeStats,
} from "@ems/contracts";
import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import { employeeWriteError, missingEmployee } from "../../lib/errors.js";
import { listDepartments } from "../departments/department.service.js";
import { withDepartment, toEmployee } from "./employee.mapper.js";

// Prisma sends contains to PostgreSQL as an ILIKE pattern.
function literal(text: string) {
  return { contains: text.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const };
}
function filters({ departmentId, status, search }: ListEmployeesQuery): Prisma.EmployeeWhereInput {
  const where: Prisma.EmployeeWhereInput = { departmentId, employmentStatus: status };
  if (search) {
    const words = search.split(/\s+/);
    where.OR = [
      { AND: words.map((word) => ({ OR: [{ firstName: literal(word) }, { lastName: literal(word) }] })) },
      { email: literal(search) },
    ];
  }
  return where;
}
export async function list(query: ListEmployeesQuery): Promise<EmployeeListResponse> {
  const { page, limit, sortBy, sortOrder } = query;
  const where = filters(query);
  const order: Prisma.EmployeeOrderByWithRelationInput =
    sortBy === "department" ? { department: { name: sortOrder } } : { [sortBy]: sortOrder };
  const [rows, total] = await prisma.$transaction(
    [
      prisma.employee.findMany({
        where,
        orderBy: [order, { id: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
        include: withDepartment,
      }),
      prisma.employee.count({ where }),
    ],
    { isolationLevel: "RepeatableRead" },
  );
  return { data: rows.map(toEmployee), meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}
export async function get(id: string) {
  const row = await prisma.employee.findUnique({ where: { id }, include: withDepartment });
  if (!row) throw missingEmployee();
  return toEmployee(row);
}
export async function create(input: CreateEmployeeData) {
  try {
    const row = await prisma.employee.create({
      data: { ...input, hireDate: new Date(input.hireDate) },
      include: withDepartment,
    });
    return toEmployee(row);
  } catch (error) {
    employeeWriteError(error, "create");
  }
}
export async function update(id: string, input: UpdateEmployeeData) {
  const { hireDate, ...fields } = input;
  const data: Prisma.EmployeeUncheckedUpdateInput = { ...fields };
  if (hireDate !== undefined) data.hireDate = new Date(hireDate);
  try {
    const row = await prisma.employee.update({ where: { id }, data, include: withDepartment });
    return toEmployee(row);
  } catch (error) {
    employeeWriteError(error, "update");
  }
}
export async function remove(id: string) {
  try {
    await prisma.employee.delete({ where: { id } });
  } catch (error) {
    employeeWriteError(error, "delete");
  }
}
export async function stats(): Promise<EmployeeStats> {
  const statusCounts = prisma.employee.groupBy({ by: ["employmentStatus"], _count: true });
  const departmentCounts = prisma.employee.groupBy({ by: ["departmentId"], _count: true });
  const [statuses, groups, departments] = await prisma.$transaction(
    [statusCounts, departmentCounts, listDepartments()],
    { isolationLevel: "RepeatableRead" },
  );
  const byStatus = { ACTIVE: 0, ON_LEAVE: 0, TERMINATED: 0 };
  let total = 0;
  for (const group of statuses) {
    byStatus[group.employmentStatus] = group._count;
    total += group._count;
  }
  const counts = new Map(groups.map((group) => [group.departmentId, group._count]));
  const byDepartment = departments.map(({ id, name }) => ({
    departmentId: id,
    name,
    count: counts.get(id) ?? 0,
  }));
  return { total, byStatus, byDepartment };
}
