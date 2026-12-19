import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { AppError, invalid } from "../lib/errors.js";

export const requireJson: RequestHandler = (req, _res, next) => {
  if (
    ["POST", "PATCH"].includes(req.method) &&
    req.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json"
  ) {
    throw new AppError(415, "UNSUPPORTED_MEDIA_TYPE", "Use application/json");
  }
  next();
};

// Return the parsed value directly so controllers never mutate req.query.
export function validate<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success)
    throw invalid(
      result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
    );
  return result.data;
}
