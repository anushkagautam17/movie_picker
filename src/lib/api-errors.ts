import { MissingTokenError, TmdbError } from "./tmdb";

export interface ApiErrorBody {
  code: "NO_API_KEY" | "TMDB_ERROR" | "BAD_REQUEST" | "NOT_FOUND";
  error: string;
}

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
    const status = error.status === 404 ? 404 : 502;
    return json(
      {
        code: error.status === 404 ? "NOT_FOUND" : "TMDB_ERROR",
        error: `TMDB request failed (${error.status}).`,
      },
      status,
    );
  }
  return json({ code: "TMDB_ERROR", error: "Something went wrong fetching recommendations." }, 500);
}

export function json(body: ApiErrorBody, status: number): Response {
  return Response.json(body, { status });
}

export function badRequest(message: string): Response {
  return json({ code: "BAD_REQUEST", error: message }, 400);
}
