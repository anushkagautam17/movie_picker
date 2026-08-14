import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * One client for the whole process.
 *
 * Next's dev server re-evaluates modules on every edit, so without stashing it
 * on globalThis you'd leak a connection pool per hot reload — and on Neon,
 * leaked pools burn through the connection limit fast.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env.");
  }

  // Must be Neon's *pooled* endpoint (the host containing `-pooler`). Serverless
  // functions open a connection each, and a direct endpoint runs out of them.
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
