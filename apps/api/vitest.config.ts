import { defineConfig } from "vitest/config";
import { parse } from "dotenv";
import { readFileSync } from "node:fs";
import { checkUrl } from "./tests/guard.js";
const testEnv = parse(readFileSync(new URL("./.env.test", import.meta.url)));
checkUrl(testEnv.DATABASE_URL);
Object.assign(process.env, testEnv);
export default defineConfig({
  test: {
    env: testEnv,
    fileParallelism: false,
    globalSetup: "./tests/globalSetup.ts",
    setupFiles: ["./tests/setup.ts"],
  },
});
