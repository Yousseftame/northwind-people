import { authenticate } from "../../middleware/auth.js";
import { Router } from "express";
import { listDepartments } from "./department.service.js";
export const departmentRoutes = Router();
departmentRoutes.get("/departments", authenticate, async (_req, res) => {
  res.json({ data: await listDepartments() });
});
