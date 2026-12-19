import { sessionCookie } from "./auth.js";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { beforeEach, expect, it } from "vitest";
import {
  apiErrorResponseSchema,
  employeeResponseSchema,
  employeeListResponseSchema,
  employeeStatsResponseSchema,
} from "@ems/contracts";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";

const app = createApp();
let api: ReturnType<typeof request.agent>;
const path = "/api/v1/employees";
let design: string;
let sales: string;
beforeEach(async () => {
  api = request.agent(app).set("Cookie", await sessionCookie("ADMIN"));
  sales = (await prisma.department.create({ data: { name: "Sales" } })).id;
  design = (await prisma.department.create({ data: { name: "Design" } })).id;
});
function input() {
  return {
    firstName: "Layla",
    lastName: "Haddad",
    email: "layla@example.com",
    phone: "+1 555 0100",
    jobTitle: "Designer",
    departmentId: design,
    hireDate: "2020-02-29",
  };
}
function fixture(
  email = "layla@example.com",
  employmentStatus: "ACTIVE" | "ON_LEAVE" | "TERMINATED" = "ACTIVE",
) {
  return prisma.employee.create({
    data: { ...input(), email, employmentStatus, hireDate: new Date(input().hireDate) },
  });
}
it("checks database health", async () => {
  await api.get("/api/v1/health").expect(200, { status: "ok", db: "ok" });
});
it("lists departments alphabetically", async () => {
  await api.get("/api/v1/departments").expect(200, {
    data: [
      { id: design, name: "Design" },
      { id: sales, name: "Sales" },
    ],
  });
});
it("creates and persists a normalized employee", async () => {
  const res = await api
    .post(path)
    .send({ ...input(), email: " Layla@Example.COM " })
    .expect(201);
  const { data } = employeeResponseSchema.parse(res.body);
  expect(res.headers.location).toBe(path + "/" + data.id);
  expect(data).toMatchObject({
    email: input().email,
    employmentStatus: "ACTIVE",
    hireDate: input().hireDate,
    department: { id: design, name: "Design" },
  });
  expect(res.body.data).not.toHaveProperty("departmentId");
  expect(await prisma.employee.findUnique({ where: { id: data.id } })).toMatchObject({
    email: input().email,
    employmentStatus: "ACTIVE",
    departmentId: design,
  });
});
it("returns field errors and correlates requests", async () => {
  const res = await api
    .post(path)
    .send({ ...input(), firstName: " ", email: "bad", hireDate: "2023-02-29" })
    .expect(400);
  const { error } = apiErrorResponseSchema.parse(res.body);
  expect(error.code).toBe("VALIDATION_ERROR");
  expect(error.requestId).toBe(res.headers["x-request-id"]);
  expect(error.details?.map((detail) => detail.path)).toEqual(
    expect.arrayContaining(["firstName", "email", "hireDate"]),
  );
});
it("rejects extra fields", async () => {
  await api
    .post(path)
    .send({ ...input(), admin: true })
    .expect(400);
});
it("rejects malformed and oversized JSON", async () => {
  const malformed = await api.post(path).type("json").send("{").expect(400);
  expect(malformed.body.error.code).toBe("INVALID_JSON");
  const large = await api
    .post(path)
    .send({ text: "x".repeat(102401) })
    .expect(413);
  expect(large.body.error.code).toBe("PAYLOAD_TOO_LARGE");
});
it("requires JSON on writes", async () => {
  await api.post(path).send("text").expect(415);
  await api.patch(path + "/" + randomUUID()).expect(415);
});
it("rejects case-insensitive duplicates", async () => {
  await fixture();
  const res = await api
    .post(path)
    .send({ ...input(), email: "LAYLA@example.com" })
    .expect(409);
  expect(res.body.error.code).toBe("EMAIL_TAKEN");
});
it("allows exactly one racing create", async () => {
  const results = await Promise.all([api.post(path).send(input()), api.post(path).send(input())]);
  expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  expect(await prisma.employee.count()).toBe(1);
});
it("identifies unknown departments on both writes", async () => {
  const row = await fixture();
  for (const res of [
    await api
      .post(path)
      .send({ ...input(), email: "other@example.com", departmentId: randomUUID() })
      .expect(400),
    await api
      .patch(path + "/" + row.id)
      .send({ departmentId: randomUUID() })
      .expect(400),
  ]) {
    expect(res.body.error).toMatchObject({ code: "VALIDATION_ERROR", details: [{ path: "departmentId" }] });
  }
});
it("reads one employee", async () => {
  const row = await fixture();
  const res = await api.get(path + "/" + row.id).expect(200);
  expect(employeeResponseSchema.parse(res.body).data.id).toBe(row.id);
});
it("distinguishes malformed and missing ids", async () => {
  await api.get(path + "/abc").expect(400);
  const missing = path + "/" + randomUUID();
  await api.get(missing).expect(404);
  await api.patch(missing).send({ firstName: "New" }).expect(404);
  await api.delete(missing).expect(404);
});
it("updates every writable field", async () => {
  const row = await fixture();
  const changes = {
    firstName: "Ali",
    lastName: "Noor",
    email: "ali@example.com",
    phone: "0123",
    jobTitle: "Lead",
    employmentStatus: "ON_LEAVE",
    hireDate: "2021-01-02",
  };
  const res = await api
    .patch(path + "/" + row.id)
    .send({ ...changes, departmentId: sales })
    .expect(200);
  expect(res.body.data).toMatchObject({ ...changes, department: { id: sales, name: "Sales" } });
});
it("does not reactivate a terminated employee on a partial edit", async () => {
  const row = await fixture(undefined, "TERMINATED");
  const url = path + "/" + row.id;
  const res = await api.patch(url).send({ firstName: "Laila" }).expect(200);
  expect(res.body.data).toMatchObject({
    firstName: "Laila",
    employmentStatus: "TERMINATED",
    phone: row.phone,
    email: row.email,
  });
  const cleared = await api.patch(url).send({ phone: null }).expect(200);
  expect(cleared.body.data.phone).toBeNull();
});
it("rejects empty updates and duplicate emails", async () => {
  const row = await fixture();
  await fixture("other@example.com");
  const url = path + "/" + row.id;
  const empty = await api.patch(url).send({}).expect(400);
  expect(empty.body.error.details[0].path).toBe("");
  await api.patch(url).send({ email: "OTHER@example.com" }).expect(409);
});
it("hard deletes", async () => {
  const row = await fixture();
  const url = path + "/" + row.id;
  await api.delete(url).expect(204, "");
  await api.get(url).expect(404);
  await api.delete(url).expect(404);
});
it("returns a JSON error for unknown routes", async () => {
  const res = await api.get("/api/v1/no-route").expect(404);
  expect(apiErrorResponseSchema.parse(res.body).error.code).toBe("NOT_FOUND");
});

async function directory() {
  const a = await fixture();
  const b = await fixture("other@example.com", "ON_LEAVE");
  const c = await prisma.employee.create({
    data: {
      ...input(),
      firstName: "Amir",
      lastName: "Salem",
      departmentId: sales,
      email: "a_s%tag@example.com",
      hireDate: new Date("2019-01-01"),
    },
  });
  return { a, b, c };
}
async function page(query: Record<string, string | number>) {
  const res = await api.get(path).query(query).expect(200);
  return employeeListResponseSchema.parse(res.body);
}
it.each([
  ["LAY", 2],
  ["layla   had", 2],
  ["layla salem", 0],
  ["OTHER@", 1],
  ["%", 1],
  ["_", 1],
] as const)("searches for %s", async (search, total) => {
  await directory();
  expect((await page({ search })).meta.total).toBe(total);
});
it("filters separately and together", async () => {
  const { a } = await directory();
  expect((await page({ departmentId: design })).meta.total).toBe(2);
  expect((await page({ status: "ACTIVE" })).meta.total).toBe(2);
  const result = await page({
    status: "ACTIVE",
    departmentId: design,
    search: "lay",
    sortBy: "email",
    limit: 1,
    page: 1,
  });
  expect(result.meta.total).toBe(1);
  expect(result.data[0]?.id).toBe(a.id);
  expect((await page({ status: "ACTIVE", departmentId: sales, search: "lay" })).meta.total).toBe(0);
});
it("sorts both ways with ascending id ties", async () => {
  const { a, b, c } = await directory();
  const ties = [a.id, b.id].sort();
  for (const sortOrder of ["asc", "desc"]) {
    const names = await page({ sortBy: "firstName", sortOrder });
    const departments = await page({ sortBy: "department", sortOrder });
    expect(names.data.map((row) => row.id)).toEqual(sortOrder === "asc" ? [c.id, ...ties] : [...ties, c.id]);
    expect(departments.data.map((row) => row.id)).toEqual(
      sortOrder === "asc" ? [...ties, c.id] : [c.id, ...ties],
    );
  }
});
it("paginates empty, partial and out-of-range pages", async () => {
  expect((await page({})).meta).toEqual({ page: 1, limit: 10, total: 0, totalPages: 0 });
  await directory();
  const last = await page({ limit: 2, page: 2 });
  expect(last.meta).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 });
  expect(last.data).toHaveLength(1);
  expect(await page({ limit: 2, page: 3 })).toEqual({
    data: [],
    meta: { page: 3, limit: 2, total: 3, totalPages: 2 },
  });
});
it.each(["limit=0", "limit=101", "page=abc", "page=1&page=2", "sortBy=salary", "extra=1"])(
  "rejects %s",
  async (query) => {
    await api.get(path + "?" + query).expect(400);
  },
);
it("routes stats before id lookup and fills zeros", async () => {
  await fixture();
  await fixture("other@example.com", "ON_LEAVE");
  const res = await api.get(path + "/stats").expect(200);
  expect(employeeStatsResponseSchema.parse(res.body).data).toEqual({
    total: 2,
    byStatus: { ACTIVE: 1, ON_LEAVE: 1, TERMINATED: 0 },
    byDepartment: [
      { departmentId: design, name: "Design", count: 2 },
      { departmentId: sales, name: "Sales", count: 0 },
    ],
  });
});
