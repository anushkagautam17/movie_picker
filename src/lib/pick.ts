import { fitsBucket, getTimeBucket, type TimeBucketId } from "./time";
import type { MoviePick } from "./tmdb";

/**
 * How many candidates to hydrate before settling for an overshoot.
 *
 * TMDB's runtime filter leaks badly — a "under 90 minutes" search can come back
 * more than half full of longer films — so for moods that skew long this needs
 * to be generous or you get told "nothing that short matched" too often.
 */
export const MAX_HYDRATE_ATTEMPTS = 10;

/** Candidates per concurrent round, after the first. */
const BATCH_SIZE = 5;

export interface ChosenPick {
  pick: MoviePick | null;
  /** Candidate ids still unexamined, in order. */
  remaining: number[];
  /**
   * True when every candidate we looked at overshot the bucket and we settled
   * for one anyway — the UI says so rather than quietly lying about the length.
   */
  runtimeCompromise: boolean;
}

/**
 * Hydrate candidates and return the first whose real runtime fits the bucket.
 *
 * The first candidate is probed on its own, since it usually fits and that
 * keeps the common case to a single TMDB call. Only when it doesn't do the
 * rest get hydrated concurrently, so a bad run costs round trips rather than
 * one per candidate.
 */
export async function choosePick(
  queue: readonly number[],
  timeBucketId: TimeBucketId,
  getMovie: (id: number) => Promise<MoviePick>,
  maxAttempts = MAX_HYDRATE_ATTEMPTS,
): Promise<ChosenPick> {
  const bucket = getTimeBucket(timeBucketId);
  const limit = Math.min(queue.length, maxAttempts);

  let fallback: MoviePick | null = null;
  let index = 0;

  while (index < limit) {
    const size = index === 0 ? 1 : Math.min(BATCH_SIZE, limit - index);
    const movies = await Promise.all(queue.slice(index, index + size).map(getMovie));

    for (const [offset, movie] of movies.entries()) {
      if (fitsBucket(movie.runtime, bucket)) {
        return {
          pick: movie,
          remaining: queue.slice(index + offset + 1),
          runtimeCompromise: false,
        };
      }
      fallback ??= movie;
    }

    index += size;
  }

  // Everything examined overshot. Drop those ids rather than offering them
  // again on the next shuffle.
  return fallback
    ? { pick: fallback, remaining: queue.slice(limit), runtimeCompromise: true }
    : { pick: null, remaining: [], runtimeCompromise: false };
}
