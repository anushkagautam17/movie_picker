import { NO_RELAXATION, type PickerRequest, type Relaxation } from "./query";

export type RelaxStep = "none" | "streaming" | "runtime" | "genres" | "quality";

export interface LadderRung {
  step: RelaxStep;
  relaxation: Relaxation;
  /** What to tell the user, or null for the untouched first attempt. */
  message: string | null;
}

const MESSAGES: Record<Exclude<RelaxStep, "none">, string> = {
  streaming: "Nothing on your services fit, so this one's from further afield.",
  runtime: "Nothing that short fit the rest, so here's a longer one.",
  genres: "Your genre picks were too narrow — back to the mood's own genres.",
  quality: "Slim pickings, so this reaches into lesser-known films.",
};

/**
 * The order constraints get dropped when a search comes back empty: the ones
 * you're least attached to first, your mood last.
 *
 * Rungs that would change nothing are skipped — there's no point re-running the
 * same query with the streaming filter "dropped" if it was never on.
 */
export function relaxationLadder(request: PickerRequest): LadderRung[] {
  const rungs: LadderRung[] = [{ step: "none", relaxation: NO_RELAXATION, message: null }];
  let current = NO_RELAXATION;

  const add = (step: Exclude<RelaxStep, "none">, change: Partial<Relaxation>) => {
    current = { ...current, ...change };
    rungs.push({ step, relaxation: current, message: MESSAGES[step] });
  };

  if (request.onlyMyServices) add("streaming", { dropStreaming: true });
  if (request.timeBucket !== "any") add("runtime", { dropRuntime: true });
  if (request.genreOverride.length > 0) add("genres", { dropGenreOverride: true });
  add("quality", { lowerQuality: true });

  return rungs;
}
