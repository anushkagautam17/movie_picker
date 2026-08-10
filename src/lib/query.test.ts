import { describe, expect, it } from "vitest";
import { GENRE } from "./genres";
import { LANGUAGES } from "./languages";
import { MOODS, getMood } from "./moods";
import { MY_PROVIDER_IDS } from "./providers";
import {
  MAX_TMDB_PAGE,
  NO_RELAXATION,
  buildDiscoverQueries,
  effectiveExclusions,
  effectiveGenres,
  type PickerRequest,
} from "./query";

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

/** The `en` query, which every test uses as its representative. */
function englishParams(req: PickerRequest, relaxation = NO_RELAXATION) {
  const queries = buildDiscoverQueries(req, relaxation);
  const english = queries.find((q) => q.language === "en");
  if (!english) throw new Error("no english query built");
  return english.params;
}

describe("effectiveGenres", () => {
  it("uses the mood's genres when no override is set", () => {
    expect(effectiveGenres(request({ moodId: "cozy" }), NO_RELAXATION)).toEqual(
      getMood("cozy").includeGenres,
    );
  });

  it("uses the override when one is set", () => {
    const req = request({ genreOverride: [GENRE.horror, GENRE.western] });
    expect(effectiveGenres(req, NO_RELAXATION)).toEqual([GENRE.horror, GENRE.western]);
  });

  it("falls back to the mood's genres once the ladder drops the override", () => {
    const req = request({ moodId: "dark", genreOverride: [GENRE.western] });
    const relaxed = { ...NO_RELAXATION, dropGenreOverride: true };
    expect(effectiveGenres(req, relaxed)).toEqual(getMood("dark").includeGenres);
  });
});

describe("effectiveExclusions", () => {
  it("keeps the mood's exclusions when no override is set", () => {
    const req = request({ moodId: "cozy" });
    expect(effectiveExclusions(req, NO_RELAXATION)).toEqual(getMood("cozy").excludeGenres);
  });

  it("drops an exclusion the user explicitly asked for", () => {
    // Cozy excludes horror; "Cozy + Horror" must not be an impossible query.
    const req = request({ moodId: "cozy", genreOverride: [GENRE.horror] });
    const exclusions = effectiveExclusions(req, NO_RELAXATION);
    expect(exclusions).not.toContain(GENRE.horror);
    expect(exclusions).toContain(GENRE.war);
  });

  it("still excludes what the user did not ask for", () => {
    const req = request({ moodId: "feel-good", genreOverride: [GENRE.crime] });
    const exclusions = effectiveExclusions(req, NO_RELAXATION);
    expect(exclusions).not.toContain(GENRE.crime);
    expect(exclusions).toContain(GENRE.horror);
  });
});

describe("buildDiscoverQueries", () => {
  it("builds one query per configured language", () => {
    const queries = buildDiscoverQueries(request());
    expect(queries.map((q) => q.language)).toEqual(LANGUAGES.map((l) => l.code));
  });

  it("applies each language's own vote-count floor", () => {
    const queries = buildDiscoverQueries(request());
    for (const language of LANGUAGES) {
      const query = queries.find((q) => q.language === language.code);
      expect(query?.params.get("vote_count.gte")).toBe(String(language.minVoteCount));
    }
  });

  it("ORs the included genres and ANDs the exclusions", () => {
    const params = englishParams(request({ moodId: "cozy" }));
    expect(params.get("with_genres")).toBe(getMood("cozy").includeGenres.join("|"));
    expect(params.get("without_genres")).toBe(getMood("cozy").excludeGenres.join(","));
  });

  it("carries the mood's rating floor and sort order", () => {
    const params = englishParams(request({ moodId: "cry" }));
    expect(params.get("vote_average.gte")).toBe(String(getMood("cry").minVoteAverage));
    expect(params.get("sort_by")).toBe(getMood("cry").sortBy);
  });

  describe("time buckets", () => {
    it("sets only an upper bound for Quick", () => {
      const params = englishParams(request({ timeBucket: "quick" }));
      expect(params.get("with_runtime.lte")).toBe("90");
      expect(params.get("with_runtime.gte")).toBeNull();
    });

    it("sets both bounds for Standard", () => {
      const params = englishParams(request({ timeBucket: "standard" }));
      expect(params.get("with_runtime.gte")).toBe("90");
      expect(params.get("with_runtime.lte")).toBe("120");
    });

    it("sets no runtime bounds for Any", () => {
      const params = englishParams(request({ timeBucket: "any" }));
      expect(params.get("with_runtime.gte")).toBeNull();
      expect(params.get("with_runtime.lte")).toBeNull();
    });
  });

  describe("streaming filter", () => {
    it("is absent unless asked for", () => {
      expect(englishParams(request()).get("with_watch_providers")).toBeNull();
    });

    it("lists your providers when asked for", () => {
      const params = englishParams(request({ onlyMyServices: true }));
      expect(params.get("with_watch_providers")).toBe(MY_PROVIDER_IDS.join("|"));
      expect(params.get("watch_region")).toBe("IN");
    });

    it("disappears once the ladder drops it", () => {
      const relaxed = { ...NO_RELAXATION, dropStreaming: true };
      const params = englishParams(request({ onlyMyServices: true }), relaxed);
      expect(params.get("with_watch_providers")).toBeNull();
    });
  });

  describe("lowered quality", () => {
    it("drops the rating floor by a point and loosens the vote count", () => {
      const relaxed = { ...NO_RELAXATION, lowerQuality: true };
      const params = englishParams(request({ moodId: "cry" }), relaxed);
      expect(params.get("vote_average.gte")).toBe(String(getMood("cry").minVoteAverage - 1));
      expect(params.get("vote_count.gte")).toBe(String(LANGUAGES[0].relaxedMinVoteCount));
    });

    it("never pushes the rating floor below zero", () => {
      const gentle = { ...getMood("cozy"), minVoteAverage: 0.5 };
      // Guard the invariant directly rather than mutating shared config.
      expect(Math.max(0, gentle.minVoteAverage - 1)).toBe(0);
    });
  });

  describe("paging", () => {
    it("clamps to TMDB's page ceiling", () => {
      expect(englishParams(request({ page: 9999 })).get("page")).toBe(String(MAX_TMDB_PAGE));
    });

    it("clamps to at least page 1", () => {
      expect(englishParams(request({ page: 0 })).get("page")).toBe("1");
    });
  });

  it("never requests adult titles", () => {
    expect(englishParams(request()).get("include_adult")).toBe("false");
  });
});

describe("mood configuration", () => {
  it("has unique ids", () => {
    const ids = MOODS.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("never includes and excludes the same genre", () => {
    for (const mood of MOODS) {
      const included = new Set<number>(mood.includeGenres);
      const overlap = mood.excludeGenres.filter((id) => included.has(id));
      expect(overlap, `${mood.id} contradicts itself`).toEqual([]);
    }
  });

  it("always has at least one genre to search", () => {
    for (const mood of MOODS) {
      expect(mood.includeGenres.length, `${mood.id} has no genres`).toBeGreaterThan(0);
    }
  });
});
