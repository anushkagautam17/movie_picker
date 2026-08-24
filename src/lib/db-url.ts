/**
 * Read `?schema=` out of a PostgreSQL connection string.
 *
 * The Prisma CLI honours that parameter, but `pg` ignores it — so unless it is
 * passed to the adapter explicitly, the app silently uses `public` while
 * migrations target the named schema. That mismatch let the e2e suite write to
 * real data once; it must not happen again.
 *
 * Lives apart from db.ts so it can be tested without constructing a client.
 */
export function schemaFromUrl(connectionString: string): string | undefined {
  try {
    return new URL(connectionString).searchParams.get("schema") ?? undefined;
  } catch {
    return undefined;
  }
}
