import { badRequest, errorResponse } from "@/lib/api-errors";
import type { PickResponse } from "@/lib/api-types";
import { runtimeCompromiseMessage } from "@/lib/messages";
import { choosePick } from "@/lib/pick";
import { isTimeBucketId } from "@/lib/time";
import { getMovie } from "@/lib/tmdb";

/**
 * Hydrates the next film from a queue the browser already holds.
 *
 * Takes the whole queue rather than one id so the runtime rule stays on the
 * server: TMDB's runtime filter lies, and skipping the films it got wrong
 * needs to happen in exactly one place.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Body must be valid JSON");
  }

  const { queue, timeBucket } = (body ?? {}) as Record<string, unknown>;

  if (!Array.isArray(queue) || queue.some((id) => !Number.isInteger(id) || id <= 0)) {
    return badRequest("queue must be an array of positive integers");
  }
  if (!isTimeBucketId(timeBucket)) {
    return badRequest(`Unknown time bucket: ${String(timeBucket)}`);
  }

  try {
    const chosen = await choosePick(queue as number[], timeBucket, getMovie);
    const response: PickResponse = {
      pick: chosen.pick,
      queue: chosen.remaining,
      message: chosen.runtimeCompromise
        ? runtimeCompromiseMessage(chosen.pick?.runtime ?? null)
        : null,
    };
    return Response.json(response);
  } catch (error) {
    return errorResponse(error);
  }
}
