import type { ErrorRequestHandler } from "express";
import type { ApiErrorResponse } from "@ems/contracts";
import { AppError } from "../lib/errors.js";

function classify(error: unknown) {
  if (error instanceof AppError) return error;
  if (error instanceof Error && "type" in error) {
    if (error.type === "entity.parse.failed") return new AppError(400, "INVALID_JSON", "Malformed JSON");
    if (error.type === "entity.too.large")
      return new AppError(413, "PAYLOAD_TOO_LARGE", "Body exceeds 100 kB");
  }
  return new AppError(500, "INTERNAL_ERROR", "Internal server error");
}
export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, next) => {
  if (res.headersSent) return next(error);
  const { status, code, message, details } = classify(error);
  // The CLIENT gets a generic message; the SERVER LOG gets the full error (message + stack) for debugging.
  if (status === 500) req.log.error({ err: error }, "Unexpected request failure");
  const response: ApiErrorResponse = { error: { code, message, details, requestId: String(req.id) } };
  res.status(status).json(response);
};
