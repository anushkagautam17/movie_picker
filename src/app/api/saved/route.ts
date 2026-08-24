import { badRequest, errorResponse } from "@/lib/api-errors";
import { listSaved, save, unsave } from "@/lib/library";

export async function GET() {
  try {
    return Response.json(await listSaved());
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Body must be valid JSON");
  }

  const { tmdbId, title, posterUrl, year } = (body ?? {}) as Record<string, unknown>;
  if (!Number.isInteger(tmdbId) || (tmdbId as number) <= 0) {
    return badRequest("tmdbId must be a positive integer");
  }
  if (typeof title !== "string" || title.trim() === "") {
    return badRequest("title is required");
  }
  if (posterUrl !== null && posterUrl !== undefined && typeof posterUrl !== "string") {
    return badRequest("posterUrl must be a string or null");
  }
  if (year !== null && year !== undefined && !Number.isInteger(year)) {
    return badRequest("year must be an integer or null");
  }

  try {
    await save({
      tmdbId: tmdbId as number,
      title,
      posterUrl: (posterUrl as string | undefined) ?? null,
      year: (year as number | undefined) ?? null,
    });
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request) {
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return badRequest("id must be a positive integer");

  try {
    await unsave(id);
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
