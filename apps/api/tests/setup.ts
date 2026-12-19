import { beforeEach, afterAll } from "vitest";
import { checkDatabase, checkUrl } from "./guard.js";
import { prisma } from "../src/lib/prisma.js";
import { env } from "../src/config/env.js";
beforeEach(async () => {
  checkUrl(env.DATABASE_URL);
  // Pin the check and truncation to the same physical connection.
  await prisma.$transaction(async (tx) => {
    checkDatabase(await tx.$queryRaw<{ name: string }[]>`SELECT current_database()::text AS name`);
    await tx.$executeRaw`TRUNCATE TABLE sessions, users, employees, departments`;
  });
});
afterAll(async () => {
  await prisma.$disconnect();
});
