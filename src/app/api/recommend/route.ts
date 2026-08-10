import { badRequest, errorResponse } from "@/lib/api-errors";
import { parsePickerRequest } from "@/lib/parse";
import { findCandidates } from "@/lib/recommend";
import { discover, getMovie, type MoviePick } from "@/lib/tmdb";
import type { RelaxStep } from "@/lib/relax";

export interface RecommendResponse {
  /** The film to show, already hydrated with runtime and providers. */
  pick: MoviePick | null;
  /** TMDB ids to fall back on for "Show me another", in order. */
  queue: number[];
  /** Set when the relaxation ladder had to give something up. */
  message: string | null;
  step: RelaxStep;
  page: number;
  hasMorePages: boolean;
}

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
    const search = await findCandidates(parsed.value, new Set(), { discover });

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
