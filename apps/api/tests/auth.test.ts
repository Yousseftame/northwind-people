import { createHash } from "node:crypto";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import { beforeAll, it, expect } from "vitest";
import { createApp } from "../src/app.js";
import { env } from "../src/config/env.js";
import { prisma } from "../src/lib/prisma.js";
import { hashPassword } from "../src/lib/password.js";
import { sessionCookie } from "./auth.js";

const api = request(createApp());
const auth = "/api/v1/auth";
const login = auth + "/login";
const me = auth + "/me";
const logout = auth + "/logout";
const employees = "/api/v1/employees";
const credentials = { email: "avery@example.com", password: "only for testing" };
let passwordHash: string;
beforeAll(async () => {
  passwordHash = await hashPassword(credentials.password);
});
function account() {
  return prisma.user.create({
    data: { email: credentials.email, name: "Avery", passwordHash, role: "ADMIN" },
  });
}

it("normalizes email, returns only public fields and stores only the token digest", async () => {
  const { id, email, name, role } = await account();
  const res = await api
    .post(login)
    .send({ ...credentials, email: " AVERY@Example.com " })
    .expect(200);
  expect(res.body).toEqual({ data: { id, email, name, role } });
  const header = String(res.headers["set-cookie"]);
  for (const attr of ["HttpOnly", "SameSite=Lax", "Path=/", "Max-Age=604800"]) expect(header).toContain(attr);
  const cookie = header.split(";")[0]!;
  expect(cookie).toMatch(/^ems_session=[\w-]{43}$/);
  const token = cookie.slice("ems_session=".length);
  const session = await prisma.session.findFirstOrThrow();
  expect(session.tokenHash).toMatch(/^[a-f0-9]{64}$/);
  expect(session.tokenHash).not.toBe(token);
  expect(session.tokenHash).toBe(createHash("sha256").update(token).digest("hex"));
  await api.get(me).set("Cookie", cookie).expect(200, res.body);
});

it("makes unknown emails indistinguishable from wrong passwords", async () => {
  await account();
  const wrong = await api
    .post(login)
    .send({ ...credentials, password: "wrong" })
    .expect(401);
  const unknown = await api
    .post(login)
    .send({ ...credentials, email: "unknown@example.com" })
    .expect(401);
  for (const res of [wrong, unknown]) {
    expect(res.body).toEqual({
      error: {
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password",
        requestId: res.headers["x-request-id"],
      },
    });
  }
});
it("validates login JSON", async () => {
  await api.post(login).send({ email: "bad" }).expect(400);
  await api.post(login).send("text").expect(415);
});
it("revokes the previous session on login", async () => {
  const old = await sessionCookie("VIEWER");
  await account();
  await api.post(login).set("Cookie", old).send(credentials).expect(200);
  await api.get(me).set("Cookie", old).expect(401);
  expect(await prisma.session.count()).toBe(1);
});
it("logs out idempotently and clears the browser cookie", async () => {
  const cookie = await sessionCookie("ADMIN");
  const res = await api.post(logout).set("Cookie", cookie).expect(204);
  expect(String(res.headers["set-cookie"])).toMatch(
    /ems_session=;.*Expires=Thu, 01 Jan 1970.*HttpOnly.*SameSite=Lax/,
  );
  await api.get(me).set("Cookie", cookie).expect(401);
  await api.post(logout).expect(204);
});
const hour = 3600000;
it.each(["idle", "absolute"])("rejects %s expiry", async (kind) => {
  const cookie = await sessionCookie("ADMIN");
  await prisma.session.updateMany({
    data:
      kind === "idle"
        ? { expiresAt: new Date(Date.now() - 1) }
        : { createdAt: new Date(Date.now() - 169 * hour) },
  });
  await api.get(me).set("Cookie", cookie).expect(401);
});
it("slides idle expiry at most hourly and caps it at seven days", async () => {
  const cookie = await sessionCookie("ADMIN");
  const now = Date.now();
  const createdAt = new Date(now - 160 * hour);
  await prisma.session.updateMany({
    data: { createdAt, lastUsedAt: new Date(now - 2 * hour), expiresAt: new Date(now + hour) },
  });
  await api.get(me).set("Cookie", cookie).expect(200);
  const renewed = await prisma.session.findFirstOrThrow();
  expect(renewed.expiresAt.getTime()).toBe(now + 8 * hour);
  expect(renewed.lastUsedAt.getTime()).toBeGreaterThanOrEqual(now);
  await api.get(me).set("Cookie", cookie).expect(200);
  expect(await prisma.session.findFirstOrThrow()).toEqual(renewed);
});
it("allows viewers to read but prevents all employee writes", async () => {
  const cookie = await sessionCookie("VIEWER");
  const department = await prisma.department.create({ data: { name: "Sales" } });
  const data = {
    firstName: "Vic",
    lastName: "Lee",
    email: "vic@example.com",
    departmentId: department.id,
    jobTitle: "Sales",
    hireDate: "2020-01-01",
  };
  const original = await prisma.employee.create({ data: { ...data, hireDate: new Date(data.hireDate) } });
  const path = employees + "/" + original.id;
  await api.get(employees).set("Cookie", cookie).expect(200);
  await api
    .post(employees)
    .set("Cookie", cookie)
    .send({ ...data, email: "new@example.com" })
    .expect(403);
  await api.patch(path).set("Cookie", cookie).send({ firstName: "New" }).expect(403);
  await api.delete(path).set("Cookie", cookie).expect(403);
  expect(await prisma.employee.findMany()).toEqual([original]);
});
it("protects data and exposes health and documentation", async () => {
  for (const path of [me, "/api/v1/departments", employees, employees + "/stats"]) {
    const res = await api.get(path).expect(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  }
  await api.get("/api/v1/health").expect(200);
  await api.get("/api/openapi.json").expect(200);
});
it("rejects foreign origins but accepts own, configured and absent origins", async () => {
  await api.post(logout).set("Origin", "https://foreign.invalid").expect(403);
  await api.post(logout).set("Host", "api.example.com").set("Origin", "http://api.example.com").expect(204);
  await api.post(logout).set("Origin", env.CORS_ORIGIN[0]!).expect(204);
  await api.post(logout).expect(204);
});
it("limits failures by IP and normalized email", async () => {
  const client = request(createApp());
  await account();
  for (let i = 0; i < 10; i++) {
    await client
      .post(login)
      .send({ ...credentials, email: "unknown@example.com" })
      .expect(401);
  }
  const res = await client
    .post(login)
    .send({ ...credentials, email: " UNKNOWN@example.com " })
    .expect(429);
  expect(res.body.error).toMatchObject({ code: "TOO_MANY_REQUESTS", requestId: res.headers["x-request-id"] });
  await client.post(login).send(credentials).expect(200);
}, 30000);

it("serves the SPA and immutable assets without swallowing API errors", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ems-"));
  const previous = env.WEB_DIST_DIR;
  try {
    await mkdir(join(dir, "assets"));
    await writeFile(join(dir, "index.html"), "<main>App</main>");
    await writeFile(join(dir, "assets/x.js"), "void 0");
    env.WEB_DIST_DIR = dir;
    const client = request(createApp());
    await client
      .get("/people/1")
      .accept("html")
      .expect("Cache-Control", "no-cache")
      .expect(200, "<main>App</main>");
    await client.head("/people").accept("html").expect(200);
    await client
      .get("/assets/x.js")
      .expect("Cache-Control", /immutable/)
      .expect(200, "void 0");
    await client.get("/api/v1/nope").accept("html").expect("Content-Type", /json/).expect(404);
    await client.get("/assets/old-build.js").expect(404);
    await client.get("/favicon-missing.svg").accept("html").expect(404);
  } finally {
    env.WEB_DIST_DIR = previous;
    await rm(dir, { recursive: true, force: true });
  }
});
