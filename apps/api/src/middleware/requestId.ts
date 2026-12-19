import { randomUUID } from "node:crypto";
import { pino } from "pino";
import { pinoHttp } from "pino-http";
import { logger } from "../lib/logger.js";
export const requestLog = pinoHttp({
  logger,
  genReqId(_req, res) {
    const id = randomUUID();
    res.setHeader("X-Request-Id", id);
    return id;
  },
  wrapSerializers: false,
  serializers: {
    req: (req) => ({ requestId: req.id, method: req.method, path: req.url?.split("?")[0] }),
    res: (res) => ({ status: res.statusCode }),
    // Full error details (message, stack) stay in server logs only; request bodies are never logged.
    err: pino.stdSerializers.err,
  },
});
