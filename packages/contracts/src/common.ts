import { z } from "zod";

/** Every error response from the API has exactly this shape. */
export const ERROR_CODES = [
  "VALIDATION_ERROR",
  "INVALID_JSON",
  "NOT_FOUND",
  "EMAIL_TAKEN",
  "PAYLOAD_TOO_LARGE",
  "UNSUPPORTED_MEDIA_TYPE",
  /** 401: no valid session (not logged in, logged out, or expired). */
  "UNAUTHENTICATED",
  /** 401: login failed. Same code for unknown email and wrong password (no account enumeration). */
  "INVALID_CREDENTIALS",
  /** 403: logged in, but the role does not allow this action (or a cross-site request was blocked). */
  "FORBIDDEN",
  /** 429: too many login attempts. */
  "TOO_MANY_REQUESTS",
  "INTERNAL_ERROR",
  "SERVICE_UNAVAILABLE",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export const errorDetailSchema = z.object({
  /** Dot path of the invalid field, e.g. "email". "" means the whole body/query. */
  path: z.string(),
  message: z.string(),
});
export type ErrorDetail = z.infer<typeof errorDetailSchema>;

export const apiErrorResponseSchema = z.object({
  error: z.object({
    code: z.enum(ERROR_CODES),
    message: z.string(),
    details: z.array(errorDetailSchema).optional(),
    requestId: z.string().optional(),
  }),
});
export type ApiErrorResponse = z.infer<typeof apiErrorResponseSchema>;

export const idParamsSchema = z.strictObject({
  id: z.uuid({ message: "Must be a valid UUID" }),
});
export type IdParams = z.infer<typeof idParamsSchema>;

export const healthResponseSchema = z.object({
  status: z.literal("ok"),
  db: z.literal("ok"),
});
export type HealthResponse = z.infer<typeof healthResponseSchema>;
