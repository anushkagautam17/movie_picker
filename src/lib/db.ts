import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * One client for the whole process.
 *
 * Next's dev server re-evaluates modules on every edit, so without stashing it
 * on globalThis you'd leak a new connection pool per hot reload.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient(): PrismaClient {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.");

  // Prisma 7 requires a driver adapter; better-sqlite3 ships prebuilt binaries,
  // so this needs no compiler toolchain on Windows.
  return new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }) });
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
