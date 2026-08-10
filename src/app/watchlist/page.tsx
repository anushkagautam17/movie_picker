import Link from "next/link";
import { listSaved } from "@/lib/library";
import { WatchlistGrid } from "@/components/WatchlistGrid";

export const dynamic = "force-dynamic";

export default async function WatchlistPage() {
  const saved = await listSaved();

  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-12 sm:py-16">
      <header className="mb-10 flex items-baseline justify-between gap-4">
        <div>
          <h1 className="text-4xl font-semibold tracking-tight">Watchlist</h1>
          <p className="mt-2 text-muted">
            {saved.length === 0
              ? "Nothing saved yet."
              : `${saved.length} film${saved.length === 1 ? "" : "s"} saved for later.`}
          </p>
        </div>
        <Link href="/" className="text-sm text-accent underline underline-offset-4">
          Back to the picker
        </Link>
      </header>

      {saved.length === 0 ? (
        <p className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-muted">
          Hit ♡ Save on a recommendation and it&apos;ll show up here.
        </p>
      ) : (
        <WatchlistGrid entries={saved} />
      )}
    </main>
  );
}
