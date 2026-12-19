import type { Request, RequestHandler } from "express";
import type { Role, User } from "@ems/contracts";
import { env } from "../config/env.js";
import { AppError } from "../lib/errors.js";
import { findSession } from "../modules/auth/auth.service.js";

declare module "express-serve-static-core" {
  interface Request {
    user?: User;
    sessionId?: string;
  }
}

const secure = env.NODE_ENV === "production";
export const cookieName = secure ? "__Host-ems_session" : "ems_session";
export const cookieOptions = { httpOnly: true, sameSite: "lax", path: "/", secure } as const;
export function sessionToken(req: Request) {
  const token: unknown = req.cookies[cookieName];
  return typeof token === "string" ? token : undefined;
}

export const authenticate: RequestHandler = async (req, _res, next) => {
  const session = await findSession(sessionToken(req));
  if (!session) throw new AppError(401, "UNAUTHENTICATED", "Please sign in");
  req.user = session.user;
  req.sessionId = session.id;
  next();
};

export function requireRole(role: Role): RequestHandler {
  return (req, _res, next) => {
    if (req.user?.role !== role)
      throw new AppError(403, "FORBIDDEN", "You do not have permission to do this");
    next();
  };
}

export const originCheck: RequestHandler = (req, _res, next) => {
  const origin = req.get("origin");
  if (
    ["POST", "PUT", "PATCH", "DELETE"].includes(req.method) &&
    origin !== undefined &&
    origin !== req.protocol + "://" + req.get("host") &&
    !env.CORS_ORIGIN.includes(origin)
  ) {
    throw new AppError(403, "FORBIDDEN", "Cross-site request blocked");
  }
  next();
};
