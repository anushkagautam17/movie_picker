"use client";

import Image from "next/image";
import type { MoviePick } from "@/lib/tmdb";

interface ResultCardProps {
  pick: MoviePick;
  /** The mood's blurb — the "why this matched" line. */
  why: string;
  busy: boolean;
  saved: boolean;
  onAnother: () => void;
  onSeen: () => void;
  onToggleSave: () => void;
}

export function formatRuntime(minutes: number | null): string | null {
  if (!minutes || minutes <= 0) return null;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}m`;
  if (rest === 0) return `${hours}h`;
  return `${hours}h ${rest}m`;
}

export function ResultCard({
  pick,
  why,
  busy,
  saved,
  onAnother,
  onSeen,
  onToggleSave,
}: ResultCardProps) {
  const runtime = formatRuntime(pick.runtime);
  const facts = [pick.year, runtime, pick.rating > 0 ? `★ ${pick.rating.toFixed(1)}` : null].filter(
    Boolean,
  );

  return (
    <article className="relative overflow-hidden rounded-2xl border border-border bg-surface">
      {pick.backdropUrl ? (
        <div aria-hidden className="absolute inset-0">
          <Image
            src={pick.backdropUrl}
            alt=""
            fill
            sizes="100vw"
            priority
            className="scale-110 object-cover blur-2xl"
          />
          <div className="absolute inset-0 bg-background/80" />
        </div>
      ) : null}

      <div className="relative flex flex-col gap-6 p-6 sm:flex-row sm:p-8">
        {pick.posterUrl ? (
          <Image
            src={pick.posterUrl}
            alt={`${pick.title} poster`}
            width={220}
            height={330}
            priority
            className="w-40 shrink-0 self-start rounded-lg shadow-2xl sm:w-[220px]"
          />
        ) : (
          <div className="flex h-[330px] w-40 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-raised text-sm text-muted sm:w-[220px]">
            No poster
          </div>
        )}

        <div className="flex min-w-0 flex-col gap-4">
          <div>
            <h2 className="text-3xl leading-tight font-semibold text-balance sm:text-4xl">
              {pick.title}
            </h2>
            <p className="mt-2 text-sm text-muted">{facts.join(" · ")}</p>
          </div>

          {pick.genres.length > 0 ? (
            <p className="text-sm text-muted">{pick.genres.join(" · ")}</p>
          ) : null}

          <p className="text-sm text-accent italic">{why}</p>

          {pick.overview ? (
            <p className="max-w-prose text-sm leading-relaxed text-foreground/85">
              {pick.overview}
            </p>
          ) : null}

          <Providers pick={pick} />

          <div className="mt-2 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onAnother}
              disabled={busy}
              className="rounded-full bg-accent px-6 py-2.5 font-medium text-accent-ink transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              {busy ? "Finding…" : "Show me another"}
            </button>
            <button
              type="button"
              onClick={onSeen}
              disabled={busy}
              className="rounded-full border border-border px-6 py-2.5 transition-colors hover:border-muted hover:bg-surface-raised disabled:opacity-40"
            >
              Seen it
            </button>
            <button
              type="button"
              onClick={onToggleSave}
              aria-pressed={saved}
              className={[
                "rounded-full border px-6 py-2.5 transition-colors",
                saved
                  ? "border-accent text-accent"
                  : "border-border hover:border-muted hover:bg-surface-raised",
              ].join(" ")}
            >
              {saved ? "♥ Saved" : "♡ Save"}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

function Providers({ pick }: { pick: MoviePick }) {
  if (pick.providers.length === 0) {
    return <p className="text-sm text-muted">Not streaming in India right now.</p>;
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted">Streaming on</span>
      {pick.providers.map((provider) => (
        <span
          key={provider.id}
          title={provider.name}
          className={[
            "flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-xs",
            provider.mine ? "border-accent text-foreground" : "border-border text-muted",
          ].join(" ")}
        >
          {provider.logoUrl ? (
            <Image
              src={provider.logoUrl}
              alt=""
              width={20}
              height={20}
              className="size-5 rounded-full"
            />
          ) : null}
          {provider.name}
        </span>
      ))}
    </div>
  );
}
