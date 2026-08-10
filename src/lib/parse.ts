import { SELECTABLE_GENRES } from "./genres";
import { isMoodId } from "./moods";
import type { PickerRequest } from "./query";
import { isTimeBucketId } from "./time";

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

const KNOWN_GENRE_IDS = new Set<number>(SELECTABLE_GENRES.map((g) => g.id));

/**
 * Validate a request body from the browser.
 *
 * Unknown genre IDs are rejected rather than ignored: silently dropping one
 * would return results the user didn't ask for and give no clue why.
 */
export function parsePickerRequest(input: unknown): ParseResult<PickerRequest> {
  if (typeof input !== "object" || input === null) {
    return { ok: false, error: "Expected a JSON object" };
  }
  const body = input as Record<string, unknown>;

  if (!isMoodId(body.moodId)) {
    return { ok: false, error: `Unknown mood: ${String(body.moodId)}` };
  }
  if (!isTimeBucketId(body.timeBucket)) {
    return { ok: false, error: `Unknown time bucket: ${String(body.timeBucket)}` };
  }

  const rawGenres = body.genreOverride ?? [];
  if (!Array.isArray(rawGenres)) {
    return { ok: false, error: "genreOverride must be an array" };
  }
  const genreOverride: number[] = [];
  for (const value of rawGenres) {
    if (typeof value !== "number" || !KNOWN_GENRE_IDS.has(value)) {
      return { ok: false, error: `Unknown genre: ${String(value)}` };
    }
    if (!genreOverride.includes(value)) genreOverride.push(value);
  }

  const onlyMyServices = body.onlyMyServices ?? false;
  if (typeof onlyMyServices !== "boolean") {
    return { ok: false, error: "onlyMyServices must be a boolean" };
  }

  const rawPage = body.page ?? 1;
  if (typeof rawPage !== "number" || !Number.isFinite(rawPage) || rawPage < 1) {
    return { ok: false, error: "page must be a positive number" };
  }

  return {
    ok: true,
    value: {
      moodId: body.moodId,
      genreOverride,
      timeBucket: body.timeBucket,
      onlyMyServices,
      page: Math.trunc(rawPage),
    },
  };
}
