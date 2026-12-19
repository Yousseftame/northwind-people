import { Router } from "express";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../lib/errors.js";
export const healthRoutes = Router();
healthRoutes.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    throw new AppError(503, "SERVICE_UNAVAILABLE", "Database unavailable");
  }
  res.json({ status: "ok", db: "ok" });
});
