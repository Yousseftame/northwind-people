import cookieParser from "cookie-parser";
import { extname, resolve } from "node:path";
import { originCheck, authenticate } from "./middleware/auth.js";
import { createAuthRoutes } from "./modules/auth/auth.routes.js";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import swagger from "swagger-ui-express";
import { env } from "./config/env.js";
import { requestLog } from "./middleware/requestId.js";
import { requireJson } from "./middleware/validate.js";
import { notFound } from "./middleware/notFound.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { healthRoutes } from "./modules/health/health.routes.js";
import { departmentRoutes } from "./modules/departments/department.routes.js";
import { employeeRoutes } from "./modules/employees/employee.routes.js";
import { openapi } from "./docs/openapi.js";

export function createApp() {
  const app = express();
  if (env.TRUST_PROXY > 0) app.set("trust proxy", env.TRUST_PROXY);
  app.disable("x-powered-by");
  app.use(requestLog);
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN, exposedHeaders: ["Location", "X-Request-Id"] }));
  app.use(originCheck, cookieParser());
  app.use(express.json({ limit: "100kb" }));
  app.use("/api/v1/auth", createAuthRoutes());
  app.use(requireJson);
  app.use("/api/v1", healthRoutes, departmentRoutes);
  app.use("/api/v1/employees", authenticate, employeeRoutes);
  app.get("/api/openapi.json", (_req, res) => {
    res.json(openapi);
  });
  app.use(
    "/api/docs",
    helmet.contentSecurityPolicy({ directives: { upgradeInsecureRequests: null } }),
    swagger.serve,
    swagger.setup(openapi),
  );
  if (env.WEB_DIST_DIR) {
    const dir = resolve(env.WEB_DIST_DIR);
    const staticFiles = express.static(dir, {
      index: false,
      setHeaders(res, file) {
        if (file.startsWith(resolve(dir, "assets") + "/"))
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        else if (file === resolve(dir, "index.html")) res.setHeader("Cache-Control", "no-cache");
      },
    });
    app.use((req, res, next) => {
      // Never let an SPA route hide a missing API endpoint.
      if (req.path.startsWith("/api") || !["GET", "HEAD"].includes(req.method)) return next();
      staticFiles(req, res, (error) => {
        // A missing FILE (e.g. /assets/old-build.js after a redeploy) must be a real 404, not index.html:
        // serving HTML as JavaScript breaks the page with a confusing "Unexpected token <".
        if (error || extname(req.path) || !req.accepts("html")) return next(error);
        res.setHeader("Cache-Control", "no-cache");
        res.sendFile(resolve(dir, "index.html"));
      });
    });
  }
  app.use(notFound, errorHandler);
  return app;
}
