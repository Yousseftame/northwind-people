import { z } from "zod";
import { loadEnvFile } from "node:process";
import { existsSync } from "node:fs";

const file = new URL("../../.env", import.meta.url);
if (existsSync(file)) loadEnvFile(file);

const config = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    TRUST_PROXY: z.string().regex(/^\d+$/).default("0").transform(Number).pipe(z.int().nonnegative()),
    WEB_DIST_DIR: z.string().trim().min(1).optional(),
    SEED_ADMIN_PASSWORD: z.string().optional(),
    SEED_VIEWER_PASSWORD: z.string().optional(),
    HOST: z.string().trim().min(1).default("127.0.0.1"),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    CORS_ORIGIN: z
      .string()
      .transform((value) => value.split(",").map((origin) => origin.trim()))
      .pipe(z.array(z.url({ protocol: /^https?$/ }))),
    LOG_LEVEL: z.enum(["trace", "debug", "info", "warn", "error", "fatal", "silent"]).default("info"),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  })
  .safeParse(process.env);
if (!config.success)
  throw new Error(
    "Invalid environment variables: " + config.error.issues.map((issue) => issue.path.join(".")).join(", "),
  );
export const env = config.data;
