import { badRequest, errorResponse } from "@/lib/api-errors";
import { getMovie } from "@/lib/tmdb";

/** Hydrates a queued candidate when the user shuffles to it. */
export async function GET(_request: Request, context: RouteContext<"/api/movie/[id]">) {
  const { id } = await context.params;
  const movieId = Number(id);

  if (!Number.isInteger(movieId) || movieId <= 0) {
    return badRequest(`Not a movie id: ${id}`);
  }

  try {
    return Response.json(await getMovie(movieId));
  } catch (error) {
    return errorResponse(error);
  }
}
