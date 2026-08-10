import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_ATTEMPTS, MissingTokenError, TmdbError, getMovie, imageUrl } from "./tmdb";

const originalFetch = globalThis.fetch;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const movieBody = {
  id: 1,
  title: "Test",
  overview: "",
  runtime: 100,
  release_date: "2016-05-01",
  vote_average: 7.5,
  poster_path: "/p.jpg",
  backdrop_path: null,
  genres: [{ id: 35, name: "Comedy" }],
  "watch/providers": {
    results: {
      IN: {
        flatrate: [
          { provider_id: 999, provider_name: "Someone Else", logo_path: null },
          { provider_id: 8, provider_name: "Netflix", logo_path: "/n.jpg" },
        ],
      },
    },
  },
};

beforeEach(() => {
  process.env.TMDB_ACCESS_TOKEN = "test-token";
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  globalThis.fetch = originalFetch;
});

/**
 * Runs a call while letting the retry backoff timers fire immediately.
 *
 * The rejection handler is attached before the timers advance, otherwise a
 * failing call looks like an unhandled rejection to the test runner.
 */
async function withTimers<T>(run: () => Promise<T>): Promise<T> {
  const settled = run().then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => ({ ok: false as const, error }),
  );
  await vi.runAllTimersAsync();

  const result = await settled;
  if (!result.ok) throw result.error;
  return result.value;
}

describe("imageUrl", () => {
  it("builds a sized TMDB url", () => {
    expect(imageUrl("/abc.jpg", "w500")).toBe("https://image.tmdb.org/t/p/w500/abc.jpg");
  });

  it("passes null through", () => {
    expect(imageUrl(null, "w500")).toBeNull();
  });
});

describe("token handling", () => {
  it("refuses to call TMDB without a token", async () => {
    process.env.TMDB_ACCESS_TOKEN = "";
    globalThis.fetch = vi.fn();
    await expect(getMovie(1)).rejects.toBeInstanceOf(MissingTokenError);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });
});

describe("retrying", () => {
  it("recovers from an intermittent connection reset", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValueOnce(jsonResponse(movieBody));
    globalThis.fetch = fetchMock;

    const movie = await withTimers(() => getMovie(1));
    expect(movie.title).toBe("Test");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("gives up after the attempt limit", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    globalThis.fetch = fetchMock;

    await expect(withTimers(() => getMovie(1))).rejects.toBeInstanceOf(TmdbError);
    expect(fetchMock).toHaveBeenCalledTimes(MAX_ATTEMPTS);
  });

  it("retries a 500", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({}, 500))
      .mockResolvedValueOnce(jsonResponse(movieBody));
    globalThis.fetch = fetchMock;

    await withTimers(() => getMovie(1));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not retry a 404", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({}, 404));
    globalThis.fetch = fetchMock;

    await expect(withTimers(() => getMovie(1))).rejects.toMatchObject({ status: 404 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("getMovie", () => {
  it("maps TMDB's shape onto what the card needs", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(jsonResponse(movieBody));

    const movie = await withTimers(() => getMovie(1));
    expect(movie).toMatchObject({
      id: 1,
      title: "Test",
      year: 2016,
      runtime: 100,
      genres: ["Comedy"],
      posterUrl: "https://image.tmdb.org/t/p/w500/p.jpg",
      backdropUrl: null,
    });
  });

  it("puts your own services first", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(jsonResponse(movieBody));

    const movie = await withTimers(() => getMovie(1));
    expect(movie.providers[0]).toMatchObject({ name: "Netflix", mine: true });
    expect(movie.providers[1]).toMatchObject({ name: "Someone Else", mine: false });
  });

  it("survives a film with no providers in India", async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(jsonResponse({ ...movieBody, "watch/providers": { results: {} } }));

    const movie = await withTimers(() => getMovie(1));
    expect(movie.providers).toEqual([]);
  });
});
