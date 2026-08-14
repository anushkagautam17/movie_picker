import "dotenv/config";
import { defineConfig } from "prisma/config";

/**
 * Used by the Prisma CLI only (migrate, generate, studio) — never at runtime.
 *
 * Migrations run DDL, which Neon's connection pooler can't do, so they go to
 * the direct endpoint. The app itself uses the pooled one via src/lib/db.ts.
 */
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env["DIRECT_URL"] ?? process.env["DATABASE_URL"],
  },
});
