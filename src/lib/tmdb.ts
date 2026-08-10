import { WATCH_REGION, isMyProvider } from "./providers";
import type { DiscoverQuery } from "./query";

/** Overridable so the e2e suite can point at a local stub. */
const TMDB_BASE = process.env.TMDB_BASE_URL ?? "https://api.themoviedb.org/3";
const IMAGE_BASE = "https://image.tmdb.org/t/p";

/** Thrown when `.env` has no TMDB token, so the UI can explain rather than crash. */
export class MissingTokenError extends Error {
  constructor() {
    super("TMDB_ACCESS_TOKEN is not set");
    this.name = "MissingTokenError";
  }
}

/** Thrown when TMDB itself answers with a non-2xx. */
export class TmdbError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "TmdbError";
  }
}

function accessToken(): string {
  const token = process.env.TMDB_ACCESS_TOKEN?.trim();
  if (!token) throw new MissingTokenError();
  return token;
}

/** Attempts per request, including the first. */
export const MAX_ATTEMPTS = 4;

/**
 * Backoff grows 400ms, 1.2s, 3.6s. Observed resets come in bursts lasting
 * several seconds, so retrying immediately just spends attempts inside the
 * same burst.
 */
const RETRY_BASE_DELAY_MS = 400;
const RETRY_FACTOR = 3;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Rate limiting and TMDB's own hiccups are worth another go; a 404 isn't. */
function isRetriableStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

/**
 * Fetch with a couple of retries.
 *
 * Connections to TMDB get reset in bursts on some networks, and an intermittent
 * ECONNRESET shouldn't surface to you as "something went wrong" when the next
 * attempt would have worked.
 */
async function fetchWithRetry(url: string, headers: Record<string, string>): Promise<Response> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const response = await fetch(url, { headers, cache: "no-store" });
      if (isRetriableStatus(response.status) && attempt < MAX_ATTEMPTS) {
        lastError = new TmdbError(response.status, `TMDB ${response.status}`);
      } else {
        return response;
      }
    } catch (error) {
      // A network-level failure: no response at all.
      lastError = error;
      if (attempt === MAX_ATTEMPTS) break;
    }

    await sleep(RETRY_BASE_DELAY_MS * RETRY_FACTOR ** (attempt - 1));
  }

  if (lastError instanceof TmdbError) throw lastError;
  throw new TmdbError(0, `Could not reach TMDB after ${MAX_ATTEMPTS} attempts`);
}

async function tmdbFetch<T>(path: string, params?: URLSearchParams): Promise<T> {
  const url = `${TMDB_BASE}${path}${params ? `?${params}` : ""}`;
  const response = await fetchWithRetry(url, {
    Authorization: `Bearer ${accessToken()}`,
    Accept: "application/json",
  });

  if (!response.ok) {
    throw new TmdbError(response.status, `TMDB ${response.status} for ${path}`);
  }

  return (await response.json()) as T;
}

/** A `/discover/movie` result. Note it carries no runtime — that needs details. */
export interface DiscoverResult {
  id: number;
  title: string;
  original_language: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date?: string;
  vote_average: number;
  overview: string;
}

interface DiscoverResponse {
  page: number;
  total_pages: number;
  total_results: number;
  results: DiscoverResult[];
}

interface MovieDetailsResponse {
  id: number;
  title: string;
  overview: string;
  runtime: number | null;
  release_date?: string;
  vote_average: number;
  poster_path: string | null;
  backdrop_path: string | null;
  genres: { id: number; name: string }[];
  "watch/providers"?: {
    results?: Record<string, { flatrate?: RawProvider[]; free?: RawProvider[] }>;
  };
}

interface RawProvider {
  provider_id: number;
  provider_name: string;
  logo_path: string | null;
}

/** What the UI renders. */
export interface MoviePick {
  id: number;
  title: string;
  year: number | null;
  runtime: number | null;
  rating: number;
  genres: string[];
  overview: string;
  posterUrl: string | null;
  backdropUrl: string | null;
  providers: PickProvider[];
}

export interface PickProvider {
  id: number;
  name: string;
  logoUrl: string | null;
  /** True when it's one of the services you subscribe to. */
  mine: boolean;
}

export function imageUrl(path: string | null, size: string): string | null {
  return path ? `${IMAGE_BASE}/${size}${path}` : null;
}

export async function discover(query: DiscoverQuery): Promise<DiscoverResponse> {
  return tmdbFetch<DiscoverResponse>("/discover/movie", query.params);
}

/**
 * Full details plus streaming availability in one request.
 *
 * `/discover` omits runtime and providers, so the film actually being shown
 * needs this second call — but only that one film, not the whole candidate list.
 */
export async function getMovie(id: number): Promise<MoviePick> {
  const params = new URLSearchParams({
    language: "en-US",
    append_to_response: "watch/providers",
  });
  const movie = await tmdbFetch<MovieDetailsResponse>(`/movie/${id}`, params);
  return toMoviePick(movie);
}

function toMoviePick(movie: MovieDetailsResponse): MoviePick {
  const region = movie["watch/providers"]?.results?.[WATCH_REGION];
  const raw = [...(region?.flatrate ?? []), ...(region?.free ?? [])];

  const seen = new Set<number>();
  const providers: PickProvider[] = [];
  for (const provider of raw) {
    if (seen.has(provider.provider_id)) continue;
    seen.add(provider.provider_id);
    providers.push({
      id: provider.provider_id,
      name: provider.provider_name,
      logoUrl: imageUrl(provider.logo_path, "w92"),
      mine: isMyProvider(provider.provider_id),
    });
  }
  // Your own services first — that's the only bit you act on.
  providers.sort((a, b) => Number(b.mine) - Number(a.mine));

  return {
    id: movie.id,
    title: movie.title,
    year: movie.release_date ? Number(movie.release_date.slice(0, 4)) : null,
    runtime: movie.runtime,
    rating: movie.vote_average,
    genres: movie.genres.map((g) => g.name),
    overview: movie.overview,
    posterUrl: imageUrl(movie.poster_path, "w500"),
    backdropUrl: imageUrl(movie.backdrop_path, "w1280"),
    providers,
  };
}

/** Used by `npm run tmdb:check` to confirm hard-coded provider IDs. */
export async function listWatchProviders(): Promise<RawProvider[]> {
  const params = new URLSearchParams({ watch_region: WATCH_REGION });
  const data = await tmdbFetch<{ results: RawProvider[] }>("/watch/providers/movie", params);
  return data.results;
}

/** Used by `npm run tmdb:check` to confirm hard-coded genre IDs. */
export async function listGenres(): Promise<{ id: number; name: string }[]> {
  const params = new URLSearchParams({ language: "en-US" });
  const data = await tmdbFetch<{ genres: { id: number; name: string }[] }>(
    "/genre/movie/list",
    params,
  );
  return data.genres;
}
