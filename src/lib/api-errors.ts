import type { ApiErrorBody } from "./api-types";
import { MissingTokenError, TmdbError } from "./tmdb";

/**
 * Turn a thrown error into a response the UI can act on.
 *
 * A missing token is a setup problem with a specific fix, so it gets its own
 * code and the UI shows instructions instead of a generic failure.
 */
export function errorResponse(error: unknown): Response {
  if (error instanceof MissingTokenError) {
    return json(
      { code: "NO_API_KEY", error: "No TMDB token configured. See the README to set one up." },
      503,
    );
  }
  if (error instanceof TmdbError) {
    if (error.status === 404) {
      return json({ code: "NOT_FOUND", error: "TMDB has no such film." }, 404);
    }
    // Status 0 means we never got a response at all.
    if (error.status === 0) {
      return json(
        {
          code: "TMDB_ERROR",
          error: "Couldn't reach TMDB — the connection dropped. Try again in a moment.",
        },
        502,
      );
    }
    return json({ code: "TMDB_ERROR", error: `TMDB request failed (${error.status}).` }, 502);
  }
  return json({ code: "TMDB_ERROR", error: "Something went wrong fetching recommendations." }, 500);
}

export function json(body: ApiErrorBody, status: number): Response {
  return Response.json(body, { status });
}

export function badRequest(message: string): Response {
  return json({ code: "BAD_REQUEST", error: message }, 400);
}
