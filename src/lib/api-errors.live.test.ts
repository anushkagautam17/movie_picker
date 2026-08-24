import { describe, expect, it } from "vitest";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { errorResponse, isDatabaseError } from "./api-errors";

/**
 * Verifies the detector against an error Prisma actually threw, rather than one
 * shaped by hand — the whole fix rests on assumptions about Prisma's error
 * fields, and a hand-made fake would keep passing if those assumptions broke.
 *
 * Hermetic: a closed port on localhost refuses immediately, no network needed.
 */
describe("database errors, end to end", () => {
  it("maps a real unreachable-database error to DATABASE_ERROR", async () => {
    const prisma = new PrismaClient({
      adapter: new PrismaPg({
        connectionString: "postgres://u:p@127.0.0.1:59999/nope?sslmode=disable",
      }),
    });

    try {
      await prisma.seenMovie.findMany();
      throw new Error("expected the connection to fail");
    } catch (error) {
      expect(isDatabaseError(error)).toBe(true);

      const response = errorResponse(error);
      expect(response.status).toBe(503);

      const body = await response.json();
      expect(body.code).toBe("DATABASE_ERROR");
      // The regression guard: this must not blame TMDB.
      expect(body.error).not.toContain("recommendations");
    } finally {
      await prisma.$disconnect().catch(() => {});
    }
  }, 30_000);
});
