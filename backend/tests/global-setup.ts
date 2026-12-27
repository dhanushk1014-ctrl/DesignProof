import { execSync } from "node:child_process";
import { config } from "dotenv";

export default function setup() {
  config({ path: ".env.test" });
  const url = process.env.TEST_DATABASE_URL;
  if (!url || !new URL(url).pathname.toLowerCase().includes("test")) {
    throw new Error("TEST_DATABASE_URL must point to a database whose name contains 'test'");
  }
  if (process.env.SKIP_TEST_MIGRATE) return;
  execSync("npx prisma migrate deploy", { stdio: "inherit", env: { ...process.env, DATABASE_URL: url } });
}
