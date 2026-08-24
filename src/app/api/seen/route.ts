import { badRequest, errorResponse } from "@/lib/api-errors";
import { markSeen, unmarkSeen } from "@/lib/library";

/** Mark a film watched so it never comes back. */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Body must be valid JSON");
  }

  const { tmdbId, title } = (body ?? {}) as { tmdbId?: unknown; title?: unknown };
  if (!Number.isInteger(tmdbId) || (tmdbId as number) <= 0) {
    return badRequest("tmdbId must be a positive integer");
  }
  if (typeof title !== "string" || title.trim() === "") {
    return badRequest("title is required");
  }

  try {
    await markSeen(tmdbId as number, title);
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

/** Undo, for when you mark something seen by accident. */
export async function DELETE(request: Request) {
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return badRequest("id must be a positive integer");

  try {
    await unmarkSeen(id);
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
