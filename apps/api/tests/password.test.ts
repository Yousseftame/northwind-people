import { expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../src/lib/password.js";

it("uses a fresh salt and checks the whole password including spaces", async () => {
  const password = " a test password ";
  const hash = await hashPassword(password);
  expect(hash).not.toBe(await hashPassword(password));
  expect(await verifyPassword(password, hash)).toBe(true);
  expect(await verifyPassword(password, password.trim())).toBe(false);
  for (const bad of ["", "bad", hash + "!", hash.slice(0, -4), hash.replace("ln=16", "ln=30")]) {
    expect(await verifyPassword(password, bad)).toBe(false);
  }
});
