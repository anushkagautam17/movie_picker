import { formatRuntime } from "./format";

/**
 * Said when every candidate overshot the time bucket.
 *
 * TMDB's runtime filter and its runtime data disagree, so this is common
 * enough to deserve an honest sentence rather than a silently wrong length.
 */
export function runtimeCompromiseMessage(runtime: number | null): string {
  const formatted = formatRuntime(runtime);
  return formatted
    ? `Nothing that short matched, so this one runs ${formatted}.`
    : "Nothing that short matched, so this one runs longer.";
}
