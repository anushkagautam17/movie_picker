import { cookies } from "next/headers";
import {
  SESSION_COOKIE,
  SESSION_TTL_MS,
  configuredPassword,
  createSessionToken,
  secretsMatch,
} from "@/lib/auth";

export async function POST(request: Request) {
  const password = configuredPassword();
  if (!password) {
    // Nothing to log in to.
    return Response.json({ ok: true, authDisabled: true });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Body must be valid JSON" }, { status: 400 });
  }

  const submitted = (body as { password?: unknown })?.password;
  if (typeof submitted !== "string" || !secretsMatch(submitted, password)) {
    // Deliberately vague, and no hint about length or which part was wrong.
    return Response.json({ ok: false, error: "Incorrect password." }, { status: 401 });
  }

  const expiresAt = Date.now() + SESSION_TTL_MS;
  const store = await cookies();
  store.set(SESSION_COOKIE, createSessionToken(password, expiresAt), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(expiresAt),
  });

  return Response.json({ ok: true });
}

/** Sign out. */
export async function DELETE() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  return Response.json({ ok: true });
}
