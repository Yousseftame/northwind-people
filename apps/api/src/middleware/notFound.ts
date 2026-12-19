import type { RequestHandler } from "express";
import { AppError } from "../lib/errors.js";
export const notFound: RequestHandler = () => {
  throw new AppError(404, "NOT_FOUND", "Route not found");
};
