export type TimeBucketId = "quick" | "standard" | "long" | "any";

export interface TimeBucket {
  id: TimeBucketId;
  label: string;
  hint: string;
  /** TMDB `with_runtime.gte` / `with_runtime.lte`, in minutes. */
  runtimeGte?: number;
  runtimeLte?: number;
}

export const TIME_BUCKETS: TimeBucket[] = [
  { id: "quick", label: "Quick", hint: "under 90 min", runtimeLte: 90 },
  { id: "standard", label: "Standard", hint: "90–120 min", runtimeGte: 90, runtimeLte: 120 },
  { id: "long", label: "Long haul", hint: "2–3 hours", runtimeGte: 120, runtimeLte: 180 },
  { id: "any", label: "Any length", hint: "no limit" },
];

const BUCKETS_BY_ID = new Map(TIME_BUCKETS.map((b) => [b.id, b]));

export function getTimeBucket(id: TimeBucketId): TimeBucket {
  const bucket = BUCKETS_BY_ID.get(id);
  if (!bucket) throw new Error(`Unknown time bucket: ${id}`);
  return bucket;
}

export function isTimeBucketId(value: unknown): value is TimeBucketId {
  return typeof value === "string" && BUCKETS_BY_ID.has(value as TimeBucketId);
}

/**
 * Does a film's real runtime satisfy the bucket?
 *
 * TMDB's `with_runtime` filter disagrees with TMDB's own details endpoint — a
 * `with_runtime.lte=90` search happily returns 115-minute films. So the bound
 * gets enforced here, against the runtime we actually display.
 *
 * An unknown runtime passes: we can't prove it violates the bucket, and
 * rejecting it would silently drop films over missing metadata.
 */
export function fitsBucket(runtime: number | null | undefined, bucket: TimeBucket): boolean {
  if (runtime === null || runtime === undefined || runtime <= 0) return true;
  if (bucket.runtimeGte !== undefined && runtime < bucket.runtimeGte) return false;
  if (bucket.runtimeLte !== undefined && runtime > bucket.runtimeLte) return false;
  return true;
}
