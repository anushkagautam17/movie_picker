import { prisma } from "./db";

export interface SavedEntry {
  tmdbId: number;
  title: string;
  posterUrl: string | null;
  year: number | null;
  savedAt: string;
}

/** Every film to keep out of recommendations. */
export async function getSeenIds(): Promise<Set<number>> {
  const rows = await prisma.seenMovie.findMany({ select: { tmdbId: true } });
  return new Set(rows.map((row) => row.tmdbId));
}

/** Idempotent: marking the same film twice is not an error. */
export async function markSeen(tmdbId: number, title: string): Promise<void> {
  await prisma.seenMovie.upsert({
    where: { tmdbId },
    create: { tmdbId, title },
    update: {},
  });
}

export async function unmarkSeen(tmdbId: number): Promise<void> {
  await prisma.seenMovie.deleteMany({ where: { tmdbId } });
}

export async function listSaved(): Promise<SavedEntry[]> {
  const rows = await prisma.savedMovie.findMany({ orderBy: { savedAt: "desc" } });
  return rows.map((row) => ({
    tmdbId: row.tmdbId,
    title: row.title,
    posterUrl: row.posterUrl,
    year: row.year,
    savedAt: row.savedAt.toISOString(),
  }));
}

export async function save(entry: {
  tmdbId: number;
  title: string;
  posterUrl: string | null;
  year: number | null;
}): Promise<void> {
  await prisma.savedMovie.upsert({
    where: { tmdbId: entry.tmdbId },
    create: entry,
    update: { title: entry.title, posterUrl: entry.posterUrl, year: entry.year },
  });
}

export async function unsave(tmdbId: number): Promise<void> {
  await prisma.savedMovie.deleteMany({ where: { tmdbId } });
}

export async function isSaved(tmdbId: number): Promise<boolean> {
  return (await prisma.savedMovie.count({ where: { tmdbId } })) > 0;
}
