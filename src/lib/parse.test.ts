import { describe, expect, it } from "vitest";
import { GENRE } from "./genres";
import { parsePickerRequest } from "./parse";

const valid = {
  moodId: "cozy",
  genreOverride: [GENRE.comedy],
  timeBucket: "quick",
  onlyMyServices: true,
  page: 2,
};

describe("parsePickerRequest", () => {
  it("accepts a well-formed body", () => {
    const result = parsePickerRequest(valid);
    expect(result).toEqual({ ok: true, value: valid });
  });

  it("defaults the optional fields", () => {
    const result = parsePickerRequest({ moodId: "dark", timeBucket: "any" });
    expect(result.ok && result.value).toEqual({
      moodId: "dark",
      genreOverride: [],
      timeBucket: "any",
      onlyMyServices: false,
      page: 1,
    });
  });

  it("de-duplicates repeated genres", () => {
    const result = parsePickerRequest({
      ...valid,
      genreOverride: [GENRE.comedy, GENRE.comedy, GENRE.horror],
    });
    expect(result.ok && result.value.genreOverride).toEqual([GENRE.comedy, GENRE.horror]);
  });

  it("rejects an unknown mood", () => {
    const result = parsePickerRequest({ ...valid, moodId: "hangry" });
    expect(result).toEqual({ ok: false, error: "Unknown mood: hangry" });
  });

  it("rejects an unknown time bucket", () => {
    const result = parsePickerRequest({ ...valid, timeBucket: "eternal" });
    expect(result.ok).toBe(false);
  });

  it("rejects an unknown genre rather than ignoring it", () => {
    const result = parsePickerRequest({ ...valid, genreOverride: [999999] });
    expect(result).toEqual({ ok: false, error: "Unknown genre: 999999" });
  });

  it("rejects a non-array genre override", () => {
    expect(parsePickerRequest({ ...valid, genreOverride: "comedy" }).ok).toBe(false);
  });

  it("rejects page zero and negatives", () => {
    expect(parsePickerRequest({ ...valid, page: 0 }).ok).toBe(false);
    expect(parsePickerRequest({ ...valid, page: -3 }).ok).toBe(false);
  });

  it("truncates a fractional page", () => {
    const result = parsePickerRequest({ ...valid, page: 3.7 });
    expect(result.ok && result.value.page).toBe(3);
  });

  it("rejects non-objects", () => {
    expect(parsePickerRequest(null).ok).toBe(false);
    expect(parsePickerRequest("cozy").ok).toBe(false);
  });
});
