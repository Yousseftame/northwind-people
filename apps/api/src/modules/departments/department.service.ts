import { prisma } from "../../lib/prisma.js";
export function listDepartments() {
  return prisma.department.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } });
}
