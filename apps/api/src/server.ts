import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { prisma } from "./lib/prisma.js";
const base = `http://${env.HOST}:${env.PORT}/api`;
const server = createApp().listen(env.PORT, env.HOST, (error?: Error) => {
  if (error) {
    logger.fatal({ err: error }, "Listen failed");
    process.exit(1);
  }
  logger.info({ api: base + "/v1", docs: base + "/docs" }, "Listening");
});
function shutdown() {
  if (!server.listening) return;
  logger.info("Stopping server");
  const deadline = setTimeout(() => process.exit(1), 10000);
  server.close(async () => {
    try {
      await prisma.$disconnect();
    } catch {
      logger.error("Disconnect failed");
      process.exitCode = 1;
    } finally {
      clearTimeout(deadline);
    }
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
