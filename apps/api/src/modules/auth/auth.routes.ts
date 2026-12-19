import { Router, type RequestHandler } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { loginSchema } from "@ems/contracts";
import { AppError } from "../../lib/errors.js";
import { DUMMY_HASH } from "../../lib/password.js";
import { authenticate, cookieName, cookieOptions, sessionToken } from "../../middleware/auth.js";
import { requireJson, validate } from "../../middleware/validate.js";
import { login, logout, lifetime } from "./auth.service.js";

const tooMany: RequestHandler = (_req, _res, next) => {
  next(new AppError(429, "TOO_MANY_REQUESTS", "Too many login attempts. Try again later"));
};

export function createAuthRoutes() {
  const routes = Router();
  void DUMMY_HASH();
  const limits = {
    windowMs: 15 * 60 * 1000,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: tooMany,
  } as const;
  const perIp = rateLimit({ ...limits, limit: 100 });
  const perAccount = rateLimit({
    ...limits,
    limit: 10,
    skipSuccessfulRequests: true,
    keyGenerator: (req, res) =>
      ipKeyGenerator(req.ip ?? req.socket.remoteAddress ?? "unknown") + ":" + res.locals.login.email,
  });
  const validateLogin: RequestHandler = (req, res, next) => {
    res.locals.login = validate(loginSchema, req.body);
    next();
  };
  routes.post("/login", perIp, requireJson, validateLogin, perAccount, async (req, res) => {
    const { email, password } = res.locals.login;
    try {
      const { user, token } = await login(email, password, sessionToken(req));
      req.log.info({ userId: user.id }, "Login succeeded");
      res.cookie(cookieName, token, { ...cookieOptions, maxAge: lifetime }).json({ data: user });
    } catch (error) {
      req.log.warn("Login failed");
      throw error;
    }
  });
  // Bodyless logout needs no content type. Keep the JSON rule for clients sending a body.
  const logoutBody: RequestHandler = (req, res, next) => {
    if (req.get("transfer-encoding") || Number(req.get("content-length")) > 0)
      return requireJson(req, res, next);
    next();
  };
  routes.post("/logout", logoutBody, async (req, res) => {
    await logout(sessionToken(req));
    res.clearCookie(cookieName, cookieOptions).sendStatus(204);
  });
  routes.get("/me", authenticate, (req, res) => {
    res.json({ data: req.user });
  });
  return routes;
}
