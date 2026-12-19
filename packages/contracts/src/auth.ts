import { z } from "zod";
import { emailField } from "./employee.js";

// ---------- Roles (authorization) ----------

/** ADMIN can create, edit and delete. VIEWER can only read. The API enforces this; the UI only hides buttons. */
export const ROLES = ["ADMIN", "VIEWER"] as const;
export const roleSchema = z.enum(ROLES);
export type Role = z.infer<typeof roleSchema>;

// ---------- Passwords ----------

/**
 * Rules for NEW passwords (user creation / reset), following NIST SP 800-63B:
 * length matters, composition rules ("one symbol, one digit") do not.
 */
export const PASSWORD_RULES = { minLength: 12, maxLength: 128 } as const;
export const newPasswordSchema = z
  .string({ message: "Required" })
  .min(PASSWORD_RULES.minLength, `Must be at least ${PASSWORD_RULES.minLength} characters`)
  .max(PASSWORD_RULES.maxLength, `Must be at most ${PASSWORD_RULES.maxLength} characters`);

// ---------- Requests ----------

/**
 * Login only checks the shape. It deliberately does NOT apply the new-password rules:
 * telling an attacker "too short" would leak the policy, and old passwords must keep working.
 * Passwords are never trimmed (a space can be part of a password).
 */
export const loginSchema = z.strictObject({
  email: emailField,
  password: z.string({ message: "Required" }).min(1, "Required").max(PASSWORD_RULES.maxLength, "Too long"),
});
export type LoginInput = z.input<typeof loginSchema>;
export type Login = z.output<typeof loginSchema>;

// ---------- Responses ----------

/** The public view of a user. It never contains the password hash. */
export const userSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  name: z.string(),
  role: roleSchema,
});
export type User = z.infer<typeof userSchema>;

export const authUserResponseSchema = z.object({ data: userSchema });
export type AuthUserResponse = z.infer<typeof authUserResponseSchema>;
