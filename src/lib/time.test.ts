import { describe, expect, it } from "vitest";
import { TIME_BUCKETS, fitsBucket, getTimeBucket } from "./time";

const quick = getTimeBucket("quick");
const standard = getTimeBucket("standard");
const any = getTimeBucket("any");

describe("fitsBucket", () => {
  it("accepts a runtime inside an upper bound", () => {
    expect(fitsBucket(88, quick)).toBe(true);
    expect(fitsBucket(90, quick)).toBe(true);
  });

  it("rejects a runtime past the upper bound", () => {
    // The exact case TMDB's own filter gets wrong.
    expect(fitsBucket(92, quick)).toBe(false);
    expect(fitsBucket(115, quick)).toBe(false);
  });

  it("rejects a runtime below the lower bound", () => {
    expect(fitsBucket(70, standard)).toBe(false);
    expect(fitsBucket(90, standard)).toBe(true);
  });

  it("accepts anything for a bucket with no bounds", () => {
    expect(fitsBucket(240, any)).toBe(true);
  });

  it("accepts an unknown runtime, since it can't be disproved", () => {
    expect(fitsBucket(null, quick)).toBe(true);
    expect(fitsBucket(undefined, quick)).toBe(true);
    expect(fitsBucket(0, quick)).toBe(true);
  });
});

describe("time buckets", () => {
  it("has unique ids", () => {
    const ids = TIME_BUCKETS.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("never has a lower bound above its upper bound", () => {
    for (const bucket of TIME_BUCKETS) {
      if (bucket.runtimeGte !== undefined && bucket.runtimeLte !== undefined) {
        expect(bucket.runtimeGte, `${bucket.id} is inverted`).toBeLessThanOrEqual(
          bucket.runtimeLte,
        );
      }
    }
  });
});
