import { getMood, type MoodId } from "./moods";
import { getTimeBucket, type TimeBucketId } from "./time";
import { LANGUAGES, type LanguageCode } from "./languages";
import { MY_PROVIDER_IDS, WATCH_REGION } from "./providers";

/** What the picker UI sends to the server. */
export interface PickerRequest {
  moodId: MoodId;
  /** Empty means "use the mood's own genres". */
  genreOverride: number[];
  timeBucket: TimeBucketId;
  onlyMyServices: boolean;
  /** TMDB page, 1-based. TMDB refuses anything above 500. */
  page: number;
}

/** Which constraints the relaxation ladder has given up on. */
export interface Relaxation {
  dropStreaming: boolean;
  dropRuntime: boolean;
  dropGenreOverride: boolean;
  lowerQuality: boolean;
}

export const NO_RELAXATION: Relaxation = {
  dropStreaming: false,
  dropRuntime: false,
  dropGenreOverride: false,
  lowerQuality: false,
};

export interface DiscoverQuery {
  language: LanguageCode;
  params: URLSearchParams;
}

export const MAX_TMDB_PAGE = 500;

/** How far the rating floor drops once the ladder reaches its last rung. */
const RELAXED_RATING_DROP = 1;

/**
 * Which genres actually get queried: the user's override if they set one and
 * the ladder hasn't dropped it, otherwise the mood's own genres.
 */
export function effectiveGenres(request: PickerRequest, relaxation: Relaxation): number[] {
  const mood = getMood(request.moodId);
  const useOverride = request.genreOverride.length > 0 && !relaxation.dropGenreOverride;
  return useOverride ? request.genreOverride : [...mood.includeGenres];
}

/**
 * The mood's exclusions, minus anything the user explicitly asked for.
 *
 * Cozy excludes horror, but "Cozy + Horror" should mean the cozy end of horror
 * rather than an impossible query that returns nothing.
 */
export function effectiveExclusions(request: PickerRequest, relaxation: Relaxation): number[] {
  const mood = getMood(request.moodId);
  const wanted = new Set(effectiveGenres(request, relaxation));
  return mood.excludeGenres.filter((id) => !wanted.has(id));
}

/**
 * Build one `/discover/movie` query per configured language.
 *
 * TMDB accepts only a single `with_original_language` per call, so a
 * multi-language pool means several parallel calls that get merged afterwards.
 */
export function buildDiscoverQueries(
  request: PickerRequest,
  relaxation: Relaxation = NO_RELAXATION,
): DiscoverQuery[] {
  const mood = getMood(request.moodId);
  const bucket = getTimeBucket(request.timeBucket);
  const genres = effectiveGenres(request, relaxation);
  const exclusions = effectiveExclusions(request, relaxation);

  const minVoteAverage = relaxation.lowerQuality
    ? Math.max(0, mood.minVoteAverage - RELAXED_RATING_DROP)
    : mood.minVoteAverage;

  const page = Math.min(Math.max(1, Math.trunc(request.page)), MAX_TMDB_PAGE);

  return LANGUAGES.map((language) => {
    const params = new URLSearchParams({
      include_adult: "false",
      include_video: "false",
      language: "en-US",
      watch_region: WATCH_REGION,
      with_original_language: language.code,
      sort_by: mood.sortBy,
      page: String(page),
      "vote_average.gte": String(minVoteAverage),
      "vote_count.gte": String(
        relaxation.lowerQuality ? language.relaxedMinVoteCount : language.minVoteCount,
      ),
    });

    if (genres.length > 0) params.set("with_genres", genres.join("|"));
    if (exclusions.length > 0) params.set("without_genres", exclusions.join(","));

    if (!relaxation.dropRuntime) {
      if (bucket.runtimeGte !== undefined) {
        params.set("with_runtime.gte", String(bucket.runtimeGte));
      }
      if (bucket.runtimeLte !== undefined) {
        params.set("with_runtime.lte", String(bucket.runtimeLte));
      }
    }

    if (request.onlyMyServices && !relaxation.dropStreaming) {
      params.set("with_watch_providers", MY_PROVIDER_IDS.join("|"));
    }

    return { language: language.code, params };
  });
}
