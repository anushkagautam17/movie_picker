import { execSync } from "node:child_process";

/**
 * Start every run from an empty database.
 *
 * The suite asserts that a film marked seen never comes back, which only means
 * anything if the seen list starts empty. `migrate reset` drops and recreates
 * the schema, so this must never point at a database you care about.
 */
export default function globalSetup() {
  const testUrl = process.env.TEST_DATABASE_URL;

  if (!testUrl) {
    throw new Error(
      "TEST_DATABASE_URL is not set. The e2e suite wipes its database, so it " +
        "needs a Neon branch of its own — see .env.example.",
    );
  }

  // A typo here would drop your real data. Refuse rather than risk it.
  if (testUrl === process.env.DATABASE_URL || testUrl === process.env.DIRECT_URL) {
    throw new Error(
      "TEST_DATABASE_URL matches your app database. Point it at a separate " +
        "Neon branch — this suite wipes it on every run.",
    );
  }

  execSync("npx prisma migrate reset --force --skip-generate", {
    cwd: process.cwd(),
    stdio: "inherit",
    // Override both: prisma.config.ts prefers DIRECT_URL, and leaving the real
    // one in scope would send the reset to the wrong database.
    env: { ...process.env, DATABASE_URL: testUrl, DIRECT_URL: testUrl },
  });
}
