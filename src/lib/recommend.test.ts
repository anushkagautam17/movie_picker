import { describe, expect, it, vi } from "vitest";
import type { DiscoverQuery, PickerRequest } from "./query";
import { dedupeById, findCandidates, interleave, shuffle } from "./recommend";
import type { DiscoverResult } from "./tmdb";

function request(overrides: Partial<PickerRequest> = {}): PickerRequest {
  return {
    moodId: "cozy",
    genreOverride: [],
    timeBucket: "standard",
    onlyMyServices: false,
    page: 1,
    ...overrides,
  };
}

function movie(id: number, language: string): DiscoverResult {
  return {
    id,
    title: `Movie ${id}`,
    original_language: language,
    poster_path: null,
    backdrop_path: null,
    vote_average: 7,
    overview: "",
  };
}

/** A discover stub that answers per language code. */
function stubDiscover(byLanguage: Record<string, DiscoverResult[]>, totalPages = 5) {
  return vi.fn(async (query: DiscoverQuery) => ({
    results: byLanguage[query.language] ?? [],
    total_pages: totalPages,
  }));
}

describe("shuffle", () => {
  it("keeps every item", () => {
    const items = [1, 2, 3, 4, 5];
    expect([...shuffle(items, () => 0.5)].sort()).toEqual(items);
  });

  it("does not mutate the input", () => {
    const items = [1, 2, 3];
    shuffle(items, () => 0.5);
    expect(items).toEqual([1, 2, 3]);
  });
});

describe("interleave", () => {
  it("round-robins across lists", () => {
    expect(interleave([["a1", "a2"], ["b1", "b2"], ["c1"]])).toEqual([
      "a1",
      "b1",
      "c1",
      "a2",
      "b2",
    ]);
  });

  it("handles empty lists", () => {
    expect(interleave([[], [], []])).toEqual([]);
  });
});

describe("dedupeById", () => {
  it("keeps the first occurrence of a repeated film", () => {
    const deduped = dedupeById([movie(1, "en"), movie(2, "hi"), movie(1, "en")]);
    expect(deduped.map((m) => m.id)).toEqual([1, 2]);
  });
});

describe("findCandidates", () => {
  const deps = (discover: ReturnType<typeof stubDiscover>) => ({
    discover,
    random: () => 0.5,
  });

  it("queries once per language", async () => {
    const discover = stubDiscover({ en: [movie(1, "en")] });
    await findCandidates(request(), new Set(), deps(discover));
    expect(discover).toHaveBeenCalledTimes(3);
  });

  it("interleaves languages so non-English titles surface early", async () => {
    const discover = stubDiscover({
      en: [movie(1, "en"), movie(2, "en")],
      hi: [movie(10, "hi")],
      ko: [movie(20, "ko")],
    });
    const { candidates } = await findCandidates(request(), new Set(), deps(discover));
    expect(candidates.slice(0, 3).map((m) => m.original_language)).toEqual(["en", "hi", "ko"]);
  });

  it("reports no relaxation when the first attempt works", async () => {
    const discover = stubDiscover({ en: [movie(1, "en")] });
    const result = await findCandidates(request(), new Set(), deps(discover));
    expect(result.step).toBe("none");
    expect(result.message).toBeNull();
  });

  it("excludes ids you've already seen", async () => {
    const discover = stubDiscover({ en: [movie(1, "en"), movie(2, "en")] });
    const { candidates } = await findCandidates(request(), new Set([1]), deps(discover));
    expect(candidates.map((m) => m.id)).toEqual([2]);
  });

  it("walks down the ladder until a rung returns something", async () => {
    let call = 0;
    const discover = vi.fn(async () => {
      call += 1;
      // First rung (3 language calls) is empty; the second rung finds one.
      return call <= 3
        ? { results: [], total_pages: 0 }
        : { results: [movie(7, "en")], total_pages: 2 };
    });
    const result = await findCandidates(
      request({ onlyMyServices: true }),
      new Set(),
      deps(discover as unknown as ReturnType<typeof stubDiscover>),
    );
    expect(result.step).toBe("streaming");
    expect(result.message).toContain("your services");
    expect(result.candidates).toHaveLength(1);
  });

  it("treats a page full of seen films as an empty rung", async () => {
    const discover = stubDiscover({ en: [movie(1, "en")], hi: [], ko: [] });
    const result = await findCandidates(request({ timeBucket: "any" }), new Set([1]), {
      discover,
      random: () => 0.5,
    });
    // Every rung returns the same already-seen film, so nothing is left.
    expect(result.candidates).toEqual([]);
  });

  it("reports whether more pages exist", async () => {
    const discover = stubDiscover({ en: [movie(1, "en")] }, 5);
    const onPageOne = await findCandidates(request({ page: 1 }), new Set(), deps(discover));
    expect(onPageOne.hasMorePages).toBe(true);

    const onLastPage = await findCandidates(request({ page: 5 }), new Set(), deps(discover));
    expect(onLastPage.hasMorePages).toBe(false);
  });
});
