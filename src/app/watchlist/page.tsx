import Link from "next/link";
import { isDatabaseError } from "@/lib/api-errors";
import { listSaved, type SavedEntry } from "@/lib/library";
import { WatchlistGrid } from "@/components/WatchlistGrid";

export const dynamic = "force-dynamic";

export default async function WatchlistPage() {
  let saved: SavedEntry[] = [];
  let dbError: string | null = null;

  // A server component that throws takes the whole page down. A database that's
  // unreachable should show a sentence explaining that, not an error screen.
  try {
    saved = await listSaved();
  } catch (error) {
    if (!isDatabaseError(error)) throw error;
    dbError = "Can't reach the database, so your watchlist can't be loaded right now.";
  }

  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-12 sm:py-16">
      <header className="mb-10 flex items-baseline justify-between gap-4">
        <div>
          <h1 className="text-4xl font-semibold tracking-tight">Watchlist</h1>
          <p className="mt-2 text-muted">
            {dbError
              ? "Unavailable"
              : saved.length === 0
                ? "Nothing saved yet."
                : `${saved.length} film${saved.length === 1 ? "" : "s"} saved for later.`}
          </p>
        </div>
        <Link href="/" className="text-sm text-accent underline underline-offset-4">
          Back to the picker
        </Link>
      </header>

      {dbError ? (
        <p className="rounded-lg border border-accent/40 bg-surface px-4 py-3 text-sm">
          {dbError} Check <code className="rounded bg-surface-raised px-1">DATABASE_URL</code> in{" "}
          <code className="rounded bg-surface-raised px-1">.env</code> — see the README.
        </p>
      ) : saved.length === 0 ? (
        <p className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-muted">
          Hit &#9825; Save on a recommendation and it&apos;ll show up here.
        </p>
      ) : (
        <WatchlistGrid entries={saved} />
      )}
    </main>
  );
}
