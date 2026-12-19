import { execFileSync } from "node:child_process";
import { Client } from "pg";
import { checkUrl, checkDatabase } from "./guard.js";
export default async function setup() {
  const connectionString = checkUrl(process.env.DATABASE_URL);
  const client = new Client({ connectionString });
  try {
    await client.connect();
    checkDatabase((await client.query("SELECT current_database() AS name")).rows);
  } finally {
    await client.end();
  }
  execFileSync("npm", ["run", "db:deploy"], {
    cwd: new URL("../", import.meta.url),
    env: { ...process.env, DATABASE_URL: connectionString },
    stdio: "inherit",
  });
}
