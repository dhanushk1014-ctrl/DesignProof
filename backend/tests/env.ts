import { config } from "dotenv";
import os from "node:os";
import path from "node:path";

config({ path: ".env.test", quiet: true } as never);

const url = process.env.TEST_DATABASE_URL;
// Tests wipe every table, so refuse to run against anything that is not clearly a test database.
if (!url || !new URL(url).pathname.toLowerCase().includes("test")) {
  throw new Error("Set TEST_DATABASE_URL (in .env.test) to a database whose name contains 'test'");
}
Object.assign(process.env, {
  NODE_ENV: "test",
  DATABASE_URL: url,
  JWT_SECRET: "test-only-secret-not-used-anywhere-else-123",
  STORAGE_DRIVER: "local",
  LOCAL_STORAGE_DIR: path.join(os.tmpdir(), "designproof-test-uploads"),
  MAX_FILE_MB: "1",
});
