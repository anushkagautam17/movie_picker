"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { SavedEntry } from "@/lib/library";

export function WatchlistGrid({ entries }: { entries: SavedEntry[] }) {
  const router = useRouter();
  const [removing, setRemoving] = useState<Set<number>>(new Set());

  async function remove(tmdbId: number) {
    setRemoving((current) => new Set(current).add(tmdbId));
    await fetch(`/api/saved?id=${tmdbId}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <ul className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4">
      {entries.map((entry) => (
        <li
          key={entry.tmdbId}
          className={removing.has(entry.tmdbId) ? "opacity-40 transition-opacity" : ""}
        >
          {entry.posterUrl ? (
            <Image
              src={entry.posterUrl}
              alt={`${entry.title} poster`}
              width={200}
              height={300}
              className="w-full rounded-lg border border-border"
            />
          ) : (
            <div className="flex aspect-[2/3] items-center justify-center rounded-lg border border-border bg-surface-raised text-xs text-muted">
              No poster
            </div>
          )}
          <p className="mt-2 text-sm leading-snug font-medium">{entry.title}</p>
          {entry.year ? <p className="text-xs text-muted">{entry.year}</p> : null}
          <button
            type="button"
            onClick={() => void remove(entry.tmdbId)}
            disabled={removing.has(entry.tmdbId)}
            className="mt-1 text-xs text-muted underline underline-offset-4 hover:text-foreground"
          >
            Remove
          </button>
        </li>
      ))}
    </ul>
  );
}
