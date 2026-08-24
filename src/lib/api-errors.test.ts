import { describe, expect, it } from "vitest";
import { errorResponse, isDatabaseError } from "./api-errors";
import { MissingTokenError, TmdbError } from "./tmdb";

/** Shaped like the errors Prisma actually throws. */
function prismaError(name: string, code?: string) {
  const error = new Error("boom") as Error & { code?: string };
  error.name = name;
  if (code) error.code = code;
  return error;
}

describe("isDatabaseError", () => {
  it("recognises a Prisma error by class name", () => {
    expect(isDatabaseError(prismaError("PrismaClientInitializationError"))).toBe(true);
    expect(isDatabaseError(prismaError("PrismaClientKnownRequestError", "P2002"))).toBe(true);
  });

  it("recognises a Prisma error by its P-code alone", () => {
    expect(isDatabaseError({ code: "P1001" })).toBe(true);
  });

  it("does not claim ordinary errors", () => {
    expect(isDatabaseError(new Error("nope"))).toBe(false);
    expect(isDatabaseError(new TmdbError(500, "boom"))).toBe(false);
    expect(isDatabaseError(null)).toBe(false);
    expect(isDatabaseError("P1001")).toBe(false);
  });

  it("is not fooled by a non-Prisma code", () => {
    expect(isDatabaseError({ code: "ECONNRESET" })).toBe(false);
  });
});

describe("errorResponse", () => {
  it("blames the database, not TMDB, when the database is unreachable", async () => {
    // The bug this replaces: a dead database reported "something went wrong
    // fetching recommendations", pointing at the wrong system entirely.
    const response = errorResponse(prismaError("PrismaClientInitializationError", "P1001"));
    expect(response.status).toBe(503);

    const body = await response.json();
    expect(body.code).toBe("DATABASE_ERROR");
    expect(body.error).toContain("database");
    expect(body.error).not.toContain("recommendations");
  });

  it("mentions expiry for P1001, since that's the usual cause here", async () => {
    const body = await errorResponse(prismaError("PrismaClientInitializationError", "P1001")).json();
    expect(body.error).toContain("expired");
  });

  it("still reports other Prisma failures as database errors", async () => {
    const response = errorResponse(prismaError("PrismaClientKnownRequestError", "P2002"));
    expect(response.status).toBe(503);
    expect((await response.json()).code).toBe("DATABASE_ERROR");
  });

  it("keeps the missing-token path intact", async () => {
    const response = errorResponse(new MissingTokenError());
    expect(response.status).toBe(503);
    expect((await response.json()).code).toBe("NO_API_KEY");
  });

  it("keeps TMDB failures pointing at TMDB", async () => {
    const response = errorResponse(new TmdbError(500, "boom"));
    expect(response.status).toBe(502);
    expect((await response.json()).code).toBe("TMDB_ERROR");
  });

  it("maps an unreachable TMDB to its own message", async () => {
    const body = await errorResponse(new TmdbError(0, "unreachable")).json();
    expect(body.error).toContain("TMDB");
  });

  it("maps a 404 to NOT_FOUND", async () => {
    const response = errorResponse(new TmdbError(404, "missing"));
    expect(response.status).toBe(404);
    expect((await response.json()).code).toBe("NOT_FOUND");
  });
});
