import { createHash, randomBytes } from "node:crypto";
import type { User } from "@ems/contracts";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../lib/errors.js";
import { DUMMY_HASH, verifyPassword } from "../../lib/password.js";

const hour = 3600000;
const idle = 24 * hour;
export const lifetime = 7 * idle;

export function toPublicUser({ id, email, name, role }: User): User {
  return { id, email, name, role };
}
export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function invalidCredentials() {
  return new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
}

export async function login(email: string, password: string, previousToken?: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  const valid = await verifyPassword(password, user?.passwordHash ?? (await DUMMY_HASH()));
  if (!valid || !user) throw invalidCredentials();

  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    // A reset may have finished during scrypt. Lock the row until the session is saved
    // so a concurrent reset either invalidates this login or revokes its session.
    const [current] = await tx.$queryRaw<{ password_hash: string }[]>`
      SELECT password_hash FROM users WHERE id = ${user.id}::uuid FOR UPDATE
    `;
    if (current?.password_hash !== user.passwordHash) throw invalidCredentials();

    if (previousToken) await tx.session.deleteMany({ where: { tokenHash: hashToken(previousToken) } });
    await tx.session.deleteMany({ where: { userId: user.id, expiresAt: { lte: now } } });
    await tx.session.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        createdAt: now,
        lastUsedAt: now,
        expiresAt: new Date(now.getTime() + idle),
      },
    });
  });
  return { user: toPublicUser(user), token };
}

export async function logout(token?: string) {
  if (token) await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}

export async function findSession(token?: string) {
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!session) return null;
  const now = Date.now();
  const deadline = session.createdAt.getTime() + lifetime;
  if (now >= deadline || now >= session.expiresAt.getTime()) return null;
  if (now - session.lastUsedAt.getTime() > hour) {
    // Concurrent requests may have already renewed or deleted this session.
    await prisma.session.updateMany({
      where: { id: session.id, lastUsedAt: session.lastUsedAt },
      data: {
        lastUsedAt: new Date(now),
        expiresAt: new Date(Math.min(now + idle, deadline)),
      },
    });
  }
  return { id: session.id, user: toPublicUser(session.user) };
}
