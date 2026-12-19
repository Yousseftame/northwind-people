import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { newPasswordSchema } from "@ems/contracts";
import { Prisma } from "../src/generated/prisma/client.js";
import { prisma } from "../src/lib/prisma.js";
import { hashPassword } from "../src/lib/password.js";
import { ZodError } from "zod";

export async function readPasswordHash() {
  const terminal = Boolean(process.stdin.isTTY);
  // Keep readline's terminal editing but discard its echo, including pasted text.
  const muted = new Writable({
    write(_chunk, _encoding, done) {
      done();
    },
  });
  const lines = createInterface({ input: process.stdin, output: muted, terminal, historySize: 0 });
  try {
    const input = lines[Symbol.asyncIterator]();
    if (terminal) process.stderr.write("Password: ");
    const password = newPasswordSchema.parse((await input.next()).value);
    if (terminal) {
      process.stderr.write("\nConfirm password: ");
      if ((await input.next()).value !== password) throw new Error("Passwords do not match");
    }
    return hashPassword(password);
  } finally {
    lines.close();
    if (terminal) process.stderr.write("\n");
  }
}

export async function run(action: () => Promise<void>) {
  try {
    await action();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
      console.error("A user with this email already exists");
    else if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025")
      console.error("No user with this email");
    else if (error instanceof ZodError) console.error("Password: " + error.issues[0]?.message);
    else if (error instanceof Error && error.message === "Passwords do not match")
      console.error(error.message);
    else console.error("Account operation failed. Check arguments and database configuration.");
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
