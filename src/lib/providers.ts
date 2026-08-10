/** TMDB region used for every watch-provider lookup. */
export const WATCH_REGION = "IN";

export interface Provider {
  /** TMDB `provider_id`. Confirm with `npm run tmdb:check`. */
  id: number;
  /** TMDB `provider_name`, used to match the live API when verifying. */
  name: string;
  /** Short label for the UI. */
  label: string;
}

/**
 * The services you subscribe to. Edit this list when your subscriptions change —
 * it drives both the "only what I can stream" filter and the highlighted logos
 * on the result card.
 *
 * Provider IDs are TMDB's own and are region-independent, but the *catalogue*
 * behind them is not. `npm run tmdb:check` verifies these IDs against
 * `/watch/providers/movie?watch_region=IN` so a rename (Hotstar → JioHotstar)
 * can't silently break the filter.
 */
export const MY_PROVIDERS: Provider[] = [
  { id: 8, name: "Netflix", label: "Netflix" },
  { id: 119, name: "Amazon Prime Video", label: "Prime Video" },
  // 2336, not the 122 of the old Disney+ Hotstar listing.
  { id: 2336, name: "JioHotstar", label: "JioHotstar" },
];

export const MY_PROVIDER_IDS = MY_PROVIDERS.map((p) => p.id);

const BY_ID = new Map(MY_PROVIDERS.map((p) => [p.id, p]));

export function isMyProvider(providerId: number): boolean {
  return BY_ID.has(providerId);
}
