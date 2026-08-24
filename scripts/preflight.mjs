/**
 * Fail a deploy with an actionable message instead of Prisma's
 * "Connection url is empty", which doesn't say which variable is missing
 * or where to set it.
 *
 * Runs before `prisma migrate deploy` in the vercel-build script.
 */
const REQUIRED = [
  ["DATABASE_URL", "PostgreSQL connection string used by the running app"],
  ["DIRECT_URL", "connection string used by `prisma migrate` (same value on Prisma Postgres)"],
  ["TMDB_ACCESS_TOKEN", "TMDB API Read Access Token"],
];

const missing = REQUIRED.filter(([name]) => !process.env[name]?.trim());

if (missing.length > 0) {
  console.error("\nDeploy stopped: required environment variables are not set.\n");
  for (const [name, why] of missing) console.error(`  missing  ${name}  - ${why}`);
  console.error(
    "\nSet them in Vercel: Project > Settings > Environment Variables,\n" +
      "with the Production environment ticked, then redeploy.\n" +
      "Locally they belong in .env - see .env.example.\n",
  );
  process.exit(1);
}

const database = process.env.DATABASE_URL ?? "";
if (!/^postgres(ql)?:\/\//.test(database)) {
  console.error("\nDeploy stopped: DATABASE_URL is not a PostgreSQL URL.\n");
  console.error("  It should start with postgres:// or postgresql://\n");
  process.exit(1);
}

// A schema override is for the e2e suite only; in production it would point the
// app at empty tables.
try {
  const schema = new URL(database).searchParams.get("schema");
  if (schema && schema !== "public" && process.env.VERCEL) {
    console.error(`\nDeploy stopped: DATABASE_URL sets ?schema=${schema}.\n`);
    console.error("  That is the e2e test schema. Production must use the default.\n");
    process.exit(1);
  }
} catch {
  // Unparseable but postgres-prefixed: let Prisma produce the error.
}

// A warning, not a failure: Vercel's own deployment protection is a valid
// alternative, and blocking the deploy over it would be presumptuous.
if (process.env.VERCEL && !process.env.APP_PASSWORD?.trim()) {
  console.warn(
    "\npreflight WARNING: APP_PASSWORD is not set, so this deployment has no\n" +
      "password gate. Anyone with the URL can read and change the watchlist.\n" +
      "Set APP_PASSWORD, or turn on Vercel's Deployment Protection.\n",
  );
}

console.log("preflight: environment looks good");
