import { badRequest, errorResponse } from "@/lib/api-errors";
import type { RecommendResponse } from "@/lib/api-types";
import { getSeenIds } from "@/lib/library";
import { parsePickerRequest } from "@/lib/parse";
import { choosePick } from "@/lib/pick";
import { findCandidates } from "@/lib/recommend";
import { runtimeCompromiseMessage } from "@/lib/messages";
import { discover, getMovie } from "@/lib/tmdb";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Body must be valid JSON");
  }

  const parsed = parsePickerRequest(body);
  if (!parsed.ok) return badRequest(parsed.error);

  try {
    const seen = await getSeenIds();
    const search = await findCandidates(parsed.value, seen, { discover });

    const chosen = await choosePick(
      search.candidates.map((movie) => movie.id),
      parsed.value.timeBucket,
      getMovie,
    );

    const response: RecommendResponse = {
      pick: chosen.pick,
      queue: chosen.remaining,
      message: chosen.runtimeCompromise
        ? runtimeCompromiseMessage(chosen.pick?.runtime ?? null)
        : search.message,
      step: search.step,
      page: parsed.value.page,
      hasMorePages: search.hasMorePages,
    };
    return Response.json(response);
  } catch (error) {
    return errorResponse(error);
  }
}
