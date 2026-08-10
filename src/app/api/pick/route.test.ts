import { beforeEach, describe, expect, it, vi } from "vitest";
import { MissingTokenError, type MoviePick } from "@/lib/tmdb";

const getMovie = vi.fn();

vi.mock("@/lib/tmdb", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/tmdb")>();
  return { ...actual, getMovie: (id: number) => getMovie(id) };
});

const { POST } = await import("./route");

function post(body: unknown): Request {
  return new Request("http://localhost/api/pick", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

function movie(id: number, runtime: number): MoviePick {
  return {
    id,
    title: `Movie ${id}`,
    year: 2016,
    runtime,
    rating: 7,
    genres: [],
    overview: "",
    posterUrl: null,
    backdropUrl: null,
    providers: [],
  };
}

beforeEach(() => {
  getMovie.mockReset();
});

describe("POST /api/pick", () => {
  it("returns the first queued film that fits the bucket", async () => {
    const runtimes: Record<number, number> = { 1: 130, 2: 85 };
    getMovie.mockImplementation(async (id: number) => movie(id, runtimes[id]));

    const body = await (await POST(post({ queue: [1, 2], timeBucket: "quick" }))).json();
    expect(body.pick.id).toBe(2);
    expect(body.message).toBeNull();
  });

  it("explains an overshoot instead of hiding it", async () => {
    getMovie.mockImplementation(async (id: number) => movie(id, 128));

    const body = await (await POST(post({ queue: [1, 2], timeBucket: "quick" }))).json();
    expect(body.pick).not.toBeNull();
    expect(body.message).toContain("2h 8m");
  });

  it("returns a null pick for an empty queue", async () => {
    const body = await (await POST(post({ queue: [], timeBucket: "any" }))).json();
    expect(body.pick).toBeNull();
    expect(getMovie).not.toHaveBeenCalled();
  });

  it("rejects a malformed queue", async () => {
    const response = await POST(post({ queue: ["nope"], timeBucket: "any" }));
    expect(response.status).toBe(400);
    expect(getMovie).not.toHaveBeenCalled();
  });

  it("rejects an unknown time bucket", async () => {
    const response = await POST(post({ queue: [1], timeBucket: "eternal" }));
    expect(response.status).toBe(400);
  });

  it("reports a missing token as a setup problem", async () => {
    getMovie.mockRejectedValue(new MissingTokenError());

    const response = await POST(post({ queue: [1], timeBucket: "any" }));
    expect(response.status).toBe(503);
    expect((await response.json()).code).toBe("NO_API_KEY");
  });
});
