import { describe, expect, it } from "vitest";
import { GENRE } from "./genres";
import type { PickerRequest } from "./query";
import { relaxationLadder } from "./relax";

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

describe("relaxationLadder", () => {
  it("always starts with an untouched attempt", () => {
    const [first] = relaxationLadder(request());
    expect(first.step).toBe("none");
    expect(first.message).toBeNull();
    expect(first.relaxation).toEqual({
      dropStreaming: false,
      dropRuntime: false,
      dropGenreOverride: false,
      lowerQuality: false,
    });
  });

  it("drops constraints in the agreed order", () => {
    const ladder = relaxationLadder(
      request({ onlyMyServices: true, timeBucket: "quick", genreOverride: [GENRE.horror] }),
    );
    expect(ladder.map((rung) => rung.step)).toEqual([
      "none",
      "streaming",
      "runtime",
      "genres",
      "quality",
    ]);
  });

  it("accumulates: later rungs keep the earlier drops", () => {
    const ladder = relaxationLadder(request({ onlyMyServices: true, timeBucket: "quick" }));
    const last = ladder[ladder.length - 1];
    expect(last.step).toBe("quality");
    expect(last.relaxation).toEqual({
      dropStreaming: true,
      dropRuntime: true,
      dropGenreOverride: false,
      lowerQuality: true,
    });
  });

  it("skips the streaming rung when the filter was never on", () => {
    const steps = relaxationLadder(request({ onlyMyServices: false })).map((r) => r.step);
    expect(steps).not.toContain("streaming");
  });

  it("skips the runtime rung for Any length", () => {
    const steps = relaxationLadder(request({ timeBucket: "any" })).map((r) => r.step);
    expect(steps).not.toContain("runtime");
  });

  it("skips the genre rung when no override was set", () => {
    const steps = relaxationLadder(request({ genreOverride: [] })).map((r) => r.step);
    expect(steps).not.toContain("genres");
  });

  it("still offers a quality rung when nothing else can be dropped", () => {
    const ladder = relaxationLadder(request({ timeBucket: "any" }));
    expect(ladder.map((r) => r.step)).toEqual(["none", "quality"]);
  });

  it("explains every rung except the first", () => {
    const ladder = relaxationLadder(
      request({ onlyMyServices: true, timeBucket: "quick", genreOverride: [GENRE.horror] }),
    );
    for (const rung of ladder.slice(1)) {
      expect(rung.message, `${rung.step} has no message`).toBeTruthy();
    }
  });
});
