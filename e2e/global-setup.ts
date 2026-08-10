import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import path from "node:path";

// Playwright loads this file as CommonJS, so no import.meta here.

const TEST_DB_FILE = "e2e-test.db";
const TEST_DATABASE_URL = `file:./${TEST_DB_FILE}`;

/**
 * Start every run from an empty database.
 *
 * The suite asserts that a film marked seen never comes back, which only means
 * anything if the seen list starts empty.
 */
export default function globalSetup() {
  const root = process.cwd();
  rmSync(path.join(root, TEST_DB_FILE), { force: true });

  execSync("npx prisma migrate deploy", {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
  });
}
