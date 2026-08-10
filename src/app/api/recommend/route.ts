import { badRequest, errorResponse } from "@/lib/api-errors";
import type { RecommendResponse } from "@/lib/api-types";
import { getSeenIds } from "@/lib/library";
import { parsePickerRequest } from "@/lib/parse";
import { findCandidates } from "@/lib/recommend";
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

    const [first, ...rest] = search.candidates;
    const pick = first ? await getMovie(first.id) : null;

    const response: RecommendResponse = {
      pick,
      queue: rest.map((movie) => movie.id),
      message: search.message,
      step: search.step,
      page: parsed.value.page,
      hasMorePages: search.hasMorePages,
    };
    return Response.json(response);
  } catch (error) {
    return errorResponse(error);
  }
}
