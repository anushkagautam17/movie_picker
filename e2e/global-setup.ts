import { execSync } from "node:child_process";

/**
 * Give the suite an empty set of tables to work against.
 *
 * The test tables live in their own PostgreSQL schema inside the same database
 * as the app, so there is nothing to expire and no second set of credentials.
 * That makes the schema guard below the only thing standing between this suite
 * and your real watchlist — it is not optional.
 *
 * `migrate deploy` + `TRUNCATE` rather than `migrate reset`: same clean slate,
 * but scoped to two named tables instead of dropping a whole schema.
 */
export default function globalSetup() {
  const testUrl = process.env.TEST_DATABASE_URL;

  if (!testUrl) {
    throw new Error("TEST_DATABASE_URL is not set — see .env.example.");
  }

  const schema = new URL(testUrl).searchParams.get("schema");

  if (!schema) {
    throw new Error(
      "TEST_DATABASE_URL has no ?schema= parameter. The suite empties its " +
        "tables, so it must be pointed at a schema of its own.",
    );
  }

  if (schema === "public") {
    throw new Error(
      'TEST_DATABASE_URL uses the "public" schema, which is where the app keeps ' +
        "your real data. Point it at a separate schema, e.g. ?schema=e2e_test.",
    );
  }

  if (testUrl === process.env.DATABASE_URL) {
    throw new Error("TEST_DATABASE_URL is identical to DATABASE_URL.");
  }

  // prisma.config.ts prefers DIRECT_URL, so both must be overridden or the
  // commands below would run against the app's schema instead.
  const env = {
    ...process.env,
    DATABASE_URL: testUrl,
    DIRECT_URL: testUrl,
    // Pooled endpoints break Prisma's session-scoped advisory lock, which then
    // times out. Nothing else migrates this schema, so the lock buys nothing.
    PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK: "true",
  };

  const run = (command: string, input?: string) =>
    execSync(command, {
      cwd: process.cwd(),
      stdio: input === undefined ? "inherit" : ["pipe", "inherit", "inherit"],
      input,
      env,
    });

  // Prisma migrates into this schema but won't create it.
  run("npx prisma db execute --stdin", `CREATE SCHEMA IF NOT EXISTS "${schema}";`);
  run("npx prisma migrate deploy");

  // Schema-qualified on purpose: this must not depend on the search path
  // resolving the way we expect.
  run(
    "npx prisma db execute --stdin",
    `TRUNCATE TABLE "${schema}"."SeenMovie", "${schema}"."SavedMovie";`,
  );

  console.log(`e2e: schema "${schema}" migrated and emptied`);
}
