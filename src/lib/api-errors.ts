import type { ApiErrorBody } from "./api-types";
import { MissingTokenError, TmdbError } from "./tmdb";

/**
 * Does this error come from the database rather than TMDB?
 *
 * Prisma's error classes aren't worth importing just for an `instanceof`, and
 * the generated client makes that awkward anyway. Every Prisma error carries a
 * `PrismaClient*` name, and connection-level ones also carry a `P####` code.
 */
export function isDatabaseError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const { name, code } = error as { name?: unknown; code?: unknown };
  if (typeof name === "string" && name.startsWith("PrismaClient")) return true;
  return typeof code === "string" && /^P\d{4}$/.test(code);
}

/**
 * Turn a thrown error into a response the UI can act on.
 *
 * Each failure names its own cause. A database outage used to fall through to
 * "something went wrong fetching recommendations", which pointed at TMDB and
 * sent you looking in the wrong place entirely.
 */
export function errorResponse(error: unknown): Response {
  if (error instanceof MissingTokenError) {
    return json(
      { code: "NO_API_KEY", error: "No TMDB token configured. See the README to set one up." },
      503,
    );
  }

  if (isDatabaseError(error)) {
    const code = (error as { code?: string }).code;
    // P1001 is "can't reach database server" — by far the most likely one here,
    // and the one a deleted or paused database produces.
    const detail =
      code === "P1001"
        ? "Can't reach the database. Check DATABASE_URL — if it was a temporary database, it may have expired."
        : "The database rejected the request.";
    return json({ code: "DATABASE_ERROR", error: detail }, 503);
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
