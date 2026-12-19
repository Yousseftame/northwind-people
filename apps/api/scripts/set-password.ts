import { parseArgs } from "node:util";
import { emailField } from "@ems/contracts";
import { prisma } from "../src/lib/prisma.js";
import { readPasswordHash, run } from "./account.js";

await run(async () => {
  const { values } = parseArgs({ options: { email: { type: "string" } } });
  const email = emailField.safeParse(values.email);
  if (!email.success) {
    console.error("Provide --email user@example.com");
    process.exitCode = 1;
    return;
  }
  const passwordHash = await readPasswordHash();
  // A nested write commits the password and session revocation together.
  await prisma.user.update({
    where: { email: email.data },
    data: { passwordHash, sessions: { deleteMany: {} } },
  });
  console.log("Password updated and all sessions revoked");
});
