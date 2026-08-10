import { beforeEach, describe, expect, it, vi } from "vitest";
import { MissingTokenError, TmdbError, type MoviePick } from "@/lib/tmdb";

const discover = vi.fn();
const getMovie = vi.fn();
const getSeenIds = vi.fn(async () => new Set<number>());

// Keep the route off the real SQLite file.
vi.mock("@/lib/library", () => ({ getSeenIds: () => getSeenIds() }));

vi.mock("@/lib/tmdb", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/tmdb")>();
  return { ...actual, discover: (...a: unknown[]) => discover(...a), getMovie: (...a: unknown[]) => getMovie(...a) };
});

const { POST } = await import("./route");

function post(body: unknown): Request {
  return new Request("http://localhost/api/recommend", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

const validBody = {
  moodId: "cozy",
  genreOverride: [],
  timeBucket: "standard",
  onlyMyServices: false,
  page: 1,
};

function pick(id: number): MoviePick {
  return {
    id,
    title: `Movie ${id}`,
    year: 2016,
    runtime: 116,
    rating: 7.9,
    genres: ["Drama"],
    overview: "",
    posterUrl: null,
    backdropUrl: null,
    providers: [],
  };
}

beforeEach(() => {
  discover.mockReset();
  getMovie.mockReset();
  getSeenIds.mockReset();
  getSeenIds.mockResolvedValue(new Set<number>());
});

describe("POST /api/recommend", () => {
  it("returns a hydrated pick and a queue of the rest", async () => {
    discover.mockResolvedValue({
      results: [
        { id: 1, title: "A", original_language: "en", poster_path: null, backdrop_path: null, vote_average: 7, overview: "" },
        { id: 2, title: "B", original_language: "en", poster_path: null, backdrop_path: null, vote_average: 7, overview: "" },
      ],
      total_pages: 3,
    });
    getMovie.mockImplementation(async (id: number) => pick(id));

    const response = await POST(post(validBody));
    expect(response.status).toBe(200);

    const body = await response.json();
    expect([1, 2]).toContain(body.pick.id);
    // The film on screen must never also be sitting in the shuffle queue.
    expect(body.queue).not.toContain(body.pick.id);
    expect(body.queue.length).toBeGreaterThan(0);
    expect(body.message).toBeNull();
    expect(body.hasMorePages).toBe(true);
  });

  it("hydrates only the film it shows", async () => {
    discover.mockResolvedValue({
      results: Array.from({ length: 5 }, (_, i) => ({
        id: i + 1,
        title: `M${i}`,
        original_language: "en",
        poster_path: null,
        backdrop_path: null,
        vote_average: 7,
        overview: "",
      })),
      total_pages: 1,
    });
    getMovie.mockResolvedValue(pick(1));

    await POST(post(validBody));
    expect(getMovie).toHaveBeenCalledTimes(1);
  });

  it("never recommends a film already marked seen", async () => {
    getSeenIds.mockResolvedValue(new Set([1]));
    discover.mockResolvedValue({
      results: [
        { id: 1, title: "Seen", original_language: "en", poster_path: null, backdrop_path: null, vote_average: 7, overview: "" },
        { id: 2, title: "Fresh", original_language: "en", poster_path: null, backdrop_path: null, vote_average: 7, overview: "" },
      ],
      total_pages: 1,
    });
    getMovie.mockImplementation(async (id: number) => pick(id));

    const body = await (await POST(post(validBody))).json();
    expect(body.pick.id).toBe(2);
    expect(body.queue).not.toContain(1);
  });

  it("returns a null pick when nothing matches at any rung", async () => {
    discover.mockResolvedValue({ results: [], total_pages: 0 });

    const body = await (await POST(post(validBody))).json();
    expect(body.pick).toBeNull();
    expect(body.queue).toEqual([]);
    expect(getMovie).not.toHaveBeenCalled();
  });

  it("passes the relaxation message through when a rung had to give something up", async () => {
    let call = 0;
    discover.mockImplementation(async () => {
      call += 1;
      return call <= 3
        ? { results: [], total_pages: 0 }
        : {
            results: [
              { id: 9, title: "C", original_language: "en", poster_path: null, backdrop_path: null, vote_average: 7, overview: "" },
            ],
            total_pages: 1,
          };
    });
    getMovie.mockResolvedValue(pick(9));

    const body = await (await POST(post({ ...validBody, onlyMyServices: true }))).json();
    expect(body.step).toBe("streaming");
    expect(body.message).toContain("your services");
  });

  it("rejects an unknown mood with 400", async () => {
    const response = await POST(post({ ...validBody, moodId: "sleepy" }));
    expect(response.status).toBe(400);
    expect((await response.json()).code).toBe("BAD_REQUEST");
    expect(discover).not.toHaveBeenCalled();
  });

  it("rejects a non-JSON body with 400", async () => {
    const response = await POST(
      new Request("http://localhost/api/recommend", { method: "POST", body: "not json" }),
    );
    expect(response.status).toBe(400);
  });

  it("reports a missing token as a setup problem, not a crash", async () => {
    discover.mockRejectedValue(new MissingTokenError());

    const response = await POST(post(validBody));
    expect(response.status).toBe(503);
    expect((await response.json()).code).toBe("NO_API_KEY");
  });

  it("reports a TMDB outage as 502", async () => {
    discover.mockRejectedValue(new TmdbError(500, "boom"));

    const response = await POST(post(validBody));
    expect(response.status).toBe(502);
    expect((await response.json()).code).toBe("TMDB_ERROR");
  });
});
