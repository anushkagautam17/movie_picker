"use client";

import { useEffect, useState } from "react";
import { PickerControls } from "./PickerControls";
import { ResultCard } from "./ResultCard";
import { SetupNotice } from "./SetupNotice";
import type { ApiErrorBody, PickResponse, RecommendResponse } from "@/lib/api-types";
import { getMood, type MoodId } from "@/lib/moods";
import type { TimeBucketId } from "@/lib/time";
import type { MoviePick } from "@/lib/tmdb";

type Status = "idle" | "loading" | "ready" | "empty" | "error";

export function Picker() {
  const [moodId, setMoodId] = useState<MoodId | null>(null);
  const [genreOverride, setGenreOverride] = useState<number[]>([]);
  const [timeBucket, setTimeBucket] = useState<TimeBucketId>("any");
  const [onlyMyServices, setOnlyMyServices] = useState(false);

  const [status, setStatus] = useState<Status>("idle");
  const [pick, setPick] = useState<MoviePick | null>(null);
  const [queue, setQueue] = useState<number[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMorePages, setHasMorePages] = useState(false);
  const [error, setError] = useState<ApiErrorBody | null>(null);
  /**
   * Films marked seen since the page loaded. The server already filters the
   * durable list, but the queue in memory was fetched before the mark.
   */
  const [skipped, setSkipped] = useState<Set<number>>(new Set());
  const [savedIds, setSavedIds] = useState<Set<number>>(new Set());

  const busy = status === "loading";

  // Without this, a film you saved yesterday would show an empty heart today.
  useEffect(() => {
    let cancelled = false;
    void fetch("/api/saved")
      .then((response) => (response.ok ? response.json() : []))
      .then((entries: { tmdbId: number }[]) => {
        if (!cancelled) setSavedIds(new Set(entries.map((entry) => entry.tmdbId)));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  async function fetchRecommendation(nextPage: number) {
    if (!moodId) return;
    setStatus("loading");
    setError(null);

    try {
      const response = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moodId, genreOverride, timeBucket, onlyMyServices, page: nextPage }),
      });

      if (!response.ok) {
        setError((await response.json()) as ApiErrorBody);
        setStatus("error");
        return;
      }

      const data = (await response.json()) as RecommendResponse;
      setMessage(data.message);
      setPage(data.page);
      setHasMorePages(data.hasMorePages);
      setQueue(data.queue.filter((id) => !skipped.has(id)));

      if (data.pick) {
        setPick(data.pick);
        setStatus("ready");
      } else {
        setPick(null);
        setStatus("empty");
      }
    } catch {
      setError({ code: "TMDB_ERROR", error: "Couldn't reach the server." });
      setStatus("error");
    }
  }

  async function showQueued(ids: number[]) {
    setStatus("loading");
    try {
      // The server walks the queue: it skips films whose real runtime
      // contradicts TMDB's own runtime filter.
      const response = await fetch("/api/pick", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ queue: ids, timeBucket }),
      });
      if (!response.ok) {
        setError((await response.json()) as ApiErrorBody);
        setStatus("error");
        return;
      }

      const data = (await response.json()) as PickResponse;
      setQueue(data.queue);
      setMessage(data.message);

      if (data.pick) {
        setPick(data.pick);
        setStatus("ready");
      } else {
        // The queue was all unusable; go back to TMDB.
        void fetchRecommendation(hasMorePages ? page + 1 : 1);
      }
    } catch {
      setError({ code: "TMDB_ERROR", error: "Couldn't reach the server." });
      setStatus("error");
    }
  }

  /**
   * Prefer the queue we already have; only go back to TMDB once it's empty.
   * Past the last page we reshuffle page 1 rather than dead-ending.
   */
  function another(excluding: Set<number> = skipped) {
    const remaining = queue.filter((id) => !excluding.has(id));
    if (remaining.length > 0) {
      void showQueued(remaining);
    } else if (hasMorePages) {
      void fetchRecommendation(page + 1);
    } else {
      void fetchRecommendation(1);
    }
  }

  /**
   * Waits for the write before moving on. Firing and forgetting loses the
   * record if you navigate straight after, which defeats the whole point of
   * a durable seen list.
   */
  async function markSeen() {
    if (!pick) return;
    const next = new Set(skipped).add(pick.id);
    setSkipped(next);
    setStatus("loading");

    try {
      await fetch("/api/seen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tmdbId: pick.id, title: pick.title }),
      });
    } catch {
      // Still move on; the in-memory skip keeps this session sensible.
    }

    another(next);
  }

  /**
   * The heart flips only once the write lands, so what you see always matches
   * what's on disk — an optimistic flip can survive a request that didn't.
   */
  async function toggleSave() {
    if (!pick) return;
    const alreadySaved = savedIds.has(pick.id);

    try {
      if (alreadySaved) {
        await fetch(`/api/saved?id=${pick.id}`, { method: "DELETE" });
      } else {
        await fetch("/api/saved", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tmdbId: pick.id,
            title: pick.title,
            posterUrl: pick.posterUrl,
            year: pick.year,
          }),
        });
      }
    } catch {
      return;
    }

    setSavedIds((current) => {
      const next = new Set(current);
      if (alreadySaved) next.delete(pick.id);
      else next.add(pick.id);
      return next;
    });
  }

  function toggleGenre(id: number) {
    setGenreOverride((current) =>
      current.includes(id) ? current.filter((g) => g !== id) : [...current, id],
    );
  }

  return (
    <div className="flex flex-col gap-10">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void fetchRecommendation(1);
        }}
      >
        <PickerControls
          moodId={moodId}
          onMoodChange={setMoodId}
          genreOverride={genreOverride}
          onGenreToggle={toggleGenre}
          onGenreClear={() => setGenreOverride([])}
          timeBucket={timeBucket}
          onTimeChange={setTimeBucket}
          onlyMyServices={onlyMyServices}
          onServicesChange={setOnlyMyServices}
          disabled={!moodId || busy}
        />
      </form>

      {status === "error" && error ? <ErrorPanel error={error} /> : null}

      {message && (status === "ready" || status === "empty") ? (
        <p className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-muted">
          {message}
        </p>
      ) : null}

      {status === "empty" ? (
        <p className="rounded-lg border border-border bg-surface px-4 py-3 text-sm">
          Nothing left to suggest for that combination — try a different mood or a longer runtime.
        </p>
      ) : null}

      {pick && moodId && status !== "error" ? (
        <ResultCard
          pick={pick}
          why={getMood(moodId).blurb}
          busy={busy}
          saved={savedIds.has(pick.id)}
          onAnother={() => another()}
          onSeen={() => void markSeen()}
          onToggleSave={() => void toggleSave()}
        />
      ) : null}
    </div>
  );
}

function ErrorPanel({ error }: { error: ApiErrorBody }) {
  if (error.code === "NO_API_KEY") return <SetupNotice />;
  return (
    <p className="rounded-lg border border-border bg-surface px-4 py-3 text-sm">{error.error}</p>
  );
}
