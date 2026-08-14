/**
 * Restores the rows captured from the old SQLite database into PostgreSQL.
 *
 * Idempotent — every row is an upsert, so running it twice changes nothing.
 * Safe to run against a database that already has data.
 *
 * Run: npm run db:restore
 */
import { readFileSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";

interface Backup {
  seen: { tmdbId: number; title: string; seenAt: string }[];
  saved: {
    tmdbId: number;
    title: string;
    posterUrl: string | null;
    year: number | null;
    savedAt: string;
  }[];
}

const BACKUP_FILE = new URL("../prisma/backup-2026-08-14.json", import.meta.url);

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  console.error("Neither DIRECT_URL nor DATABASE_URL is set. See .env.example.");
  process.exit(1);
}

const backup = JSON.parse(readFileSync(BACKUP_FILE, "utf8")) as Backup;
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

try {
  for (const row of backup.seen) {
    await prisma.seenMovie.upsert({
      where: { tmdbId: row.tmdbId },
      create: { tmdbId: row.tmdbId, title: row.title, seenAt: new Date(row.seenAt) },
      update: { title: row.title, seenAt: new Date(row.seenAt) },
    });
    console.log(`  seen   ${row.tmdbId}  ${row.title}`);
  }

  for (const row of backup.saved) {
    await prisma.savedMovie.upsert({
      where: { tmdbId: row.tmdbId },
      create: {
        tmdbId: row.tmdbId,
        title: row.title,
        posterUrl: row.posterUrl,
        year: row.year,
        savedAt: new Date(row.savedAt),
      },
      update: {
        title: row.title,
        posterUrl: row.posterUrl,
        year: row.year,
        savedAt: new Date(row.savedAt),
      },
    });
    console.log(`  saved  ${row.tmdbId}  ${row.title}`);
  }

  const [seen, saved] = await Promise.all([prisma.seenMovie.count(), prisma.savedMovie.count()]);
  console.log(`\nDone. SeenMovie: ${seen}, SavedMovie: ${saved}.`);
} finally {
  await prisma.$disconnect();
}
