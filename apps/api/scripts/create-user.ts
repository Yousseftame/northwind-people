import { parseArgs } from "node:util";
import { emailField, roleSchema } from "@ems/contracts";
import { prisma } from "../src/lib/prisma.js";
import { readPasswordHash, run } from "./account.js";

await run(async () => {
  const { values } = parseArgs({
    options: { email: { type: "string" }, name: { type: "string" }, role: { type: "string" } },
  });
  const email = emailField.safeParse(values.email);
  const role = roleSchema.safeParse(values.role);
  const name = values.name?.trim();
  if (!email.success || !role.success || !name || name.length > 100) {
    console.error(
      'Provide --email user@example.com --name "Full Name" (1–100 characters) --role ADMIN|VIEWER',
    );
    process.exitCode = 1;
    return;
  }
  const passwordHash = await readPasswordHash();
  await prisma.user.create({ data: { email: email.data, name, role: role.data, passwordHash } });
  console.log("User created");
});
