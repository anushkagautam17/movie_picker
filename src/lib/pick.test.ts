import { describe, expect, it, vi } from "vitest";
import { MAX_HYDRATE_ATTEMPTS, choosePick } from "./pick";
import type { MoviePick } from "./tmdb";

function movie(id: number, runtime: number | null): MoviePick {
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

/** Hydrator backed by a fixed id -> runtime table. */
function hydrator(runtimes: Record<number, number | null>) {
  return vi.fn(async (id: number) => movie(id, runtimes[id] ?? null));
}

describe("choosePick", () => {
  it("takes the first candidate when it fits", async () => {
    const getMovie = hydrator({ 1: 85, 2: 80 });
    const result = await choosePick([1, 2], "quick", getMovie);

    expect(result.pick?.id).toBe(1);
    expect(result.remaining).toEqual([2]);
    expect(result.runtimeCompromise).toBe(false);
    expect(getMovie).toHaveBeenCalledTimes(1);
  });

  it("skips films TMDB's runtime filter got wrong", async () => {
    // TMDB returns all three for with_runtime.lte=90; only the last really is.
    const getMovie = hydrator({ 1: 115, 2: 92, 3: 88, 4: 80 });
    const result = await choosePick([1, 2, 3, 4], "quick", getMovie);

    expect(result.pick?.id).toBe(3);
    expect(result.pick?.runtime).toBe(88);
    expect(result.runtimeCompromise).toBe(false);
    expect(result.remaining).toEqual([4]);
  });

  it("probes the first candidate alone, so the common case costs one call", async () => {
    const getMovie = hydrator({ 1: 85, 2: 80, 3: 80 });
    await choosePick([1, 2, 3], "quick", getMovie);
    expect(getMovie).toHaveBeenCalledTimes(1);
  });

  it("enforces the lower bound too", async () => {
    const getMovie = hydrator({ 1: 70, 2: 100 });
    const result = await choosePick([1, 2], "standard", getMovie);

    expect(result.pick?.id).toBe(2);
  });

  it("settles for an overshoot rather than showing nothing, and says so", async () => {
    const getMovie = hydrator({ 1: 120, 2: 130 });
    const result = await choosePick([1, 2], "quick", getMovie);

    expect(result.pick?.id).toBe(1);
    expect(result.runtimeCompromise).toBe(true);
    // Both were examined and both overshot, so neither is worth offering again.
    expect(result.remaining).toEqual([]);
  });

  it("keeps unexamined candidates after settling", async () => {
    const getMovie = hydrator({ 1: 120, 2: 130, 3: 140 });
    const result = await choosePick([1, 2, 3], "quick", getMovie, 2);

    expect(result.runtimeCompromise).toBe(true);
    expect(result.remaining).toEqual([3]);
  });

  it("accepts an unknown runtime rather than dropping the film", async () => {
    const getMovie = hydrator({ 1: null });
    const result = await choosePick([1], "quick", getMovie);

    expect(result.pick?.id).toBe(1);
    expect(result.runtimeCompromise).toBe(false);
  });

  it("never checks anything for Any length", async () => {
    const getMovie = hydrator({ 1: 240 });
    const result = await choosePick([1], "any", getMovie);

    expect(result.pick?.id).toBe(1);
    expect(result.runtimeCompromise).toBe(false);
  });

  it("bounds how many details calls it makes", async () => {
    const runtimes = Object.fromEntries(
      Array.from({ length: 20 }, (_, i) => [i + 1, 200]),
    ) as Record<number, number>;
    const getMovie = hydrator(runtimes);

    const result = await choosePick(
      Array.from({ length: 20 }, (_, i) => i + 1),
      "quick",
      getMovie,
    );

    expect(getMovie).toHaveBeenCalledTimes(MAX_HYDRATE_ATTEMPTS);
    expect(result.runtimeCompromise).toBe(true);
  });

  it("returns nothing for an empty queue", async () => {
    const result = await choosePick([], "quick", hydrator({}));
    expect(result.pick).toBeNull();
    expect(result.remaining).toEqual([]);
  });
});
