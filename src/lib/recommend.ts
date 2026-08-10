import { buildDiscoverQueries, type DiscoverQuery, type PickerRequest } from "./query";
import { relaxationLadder, type RelaxStep } from "./relax";
import type { DiscoverResult } from "./tmdb";

export interface CandidateSearch {
  /** Shuffled and language-interleaved, minus anything excluded. */
  candidates: DiscoverResult[];
  /** Which rung of the ladder produced these. */
  step: RelaxStep;
  /** What to tell the user, or null if nothing was given up. */
  message: string | null;
  /** True when TMDB has further pages for the rung that succeeded. */
  hasMorePages: boolean;
}

export interface RecommendDeps {
  discover: (query: DiscoverQuery) => Promise<{
    results: DiscoverResult[];
    total_pages: number;
  }>;
  /** Injectable for deterministic tests. */
  random?: () => number;
}

/** Fisher-Yates, on a copy. */
export function shuffle<T>(items: T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Round-robin the per-language lists together.
 *
 * Straight concatenation would bury every Hindi and Korean title behind a wall
 * of English ones, and the queue is consumed from the front.
 */
export function interleave<T>(lists: T[][]): T[] {
  const out: T[] = [];
  const longest = Math.max(0, ...lists.map((list) => list.length));
  for (let i = 0; i < longest; i++) {
    for (const list of lists) {
      if (i < list.length) out.push(list[i]);
    }
  }
  return out;
}

/** Keep the first occurrence of each film, so shuffle never offers a repeat. */
export function dedupeById(movies: DiscoverResult[]): DiscoverResult[] {
  const seen = new Set<number>();
  return movies.filter((movie) => {
    if (seen.has(movie.id)) return false;
    seen.add(movie.id);
    return true;
  });
}

/**
 * Walk down the relaxation ladder until a rung returns something.
 *
 * Each rung is a fresh set of per-language queries; the first rung that yields
 * any candidate wins, and its message explains what was given up to get there.
 */
export async function findCandidates(
  request: PickerRequest,
  excludeIds: ReadonlySet<number>,
  deps: RecommendDeps,
): Promise<CandidateSearch> {
  const random = deps.random ?? Math.random;
  const ladder = relaxationLadder(request);
  let lastRung = ladder[ladder.length - 1];

  for (const rung of ladder) {
    lastRung = rung;
    const queries = buildDiscoverQueries(request, rung.relaxation);
    const responses = await Promise.all(queries.map((query) => deps.discover(query)));

    const lists = responses.map((response) =>
      shuffle(
        response.results.filter((movie) => !excludeIds.has(movie.id)),
        random,
      ),
    );
    const candidates = dedupeById(interleave(lists));

    if (candidates.length > 0) {
      const maxPages = Math.max(...responses.map((r) => r.total_pages));
      return {
        candidates,
        step: rung.step,
        message: rung.message,
        hasMorePages: request.page < maxPages,
      };
    }
  }

  return {
    candidates: [],
    step: lastRung.step,
    message: lastRung.message,
    hasMorePages: false,
  };
}
