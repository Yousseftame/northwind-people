import { randomBytes } from "node:crypto";
import type { Role } from "@ems/contracts";
import { prisma } from "../src/lib/prisma.js";
import { hashToken } from "../src/modules/auth/auth.service.js";

export async function sessionCookie(role: Role) {
  const token = randomBytes(32).toString("base64url");
  await prisma.user.create({
    data: {
      email: role.toLowerCase() + "@example.com",
      role,
      name: "Test User",
      passwordHash: "unused",
      sessions: { create: { tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 86400000) } },
    },
  });
  return "ems_session=" + token;
}
