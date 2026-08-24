import { createHmac, timingSafeEqual } from "node:crypto";

/** Name of the session cookie. */
export const SESSION_COOKIE = "mp_session";

/** How long a login lasts. Long, because it's your own machine and one user. */
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Compare two secrets without leaking their contents through timing.
 *
 * `===` on strings returns as soon as it finds a differing byte, which lets an
 * attacker recover a password one character at a time.
 */
export function secretsMatch(input: string, expected: string): boolean {
  const a = Buffer.from(input);
  const b = Buffer.from(expected);
  // timingSafeEqual throws on length mismatch, so equalise first. The lengths
  // themselves are not secret.
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

/**
 * A session token is just an expiry plus a signature over it.
 *
 * The password never goes into the cookie — only proof that the server saw it.
 * The password doubles as the signing key, so rotating it invalidates every
 * existing session for free.
 */
export function createSessionToken(secret: string, expiresAt: number): string {
  return `${expiresAt}.${sign(String(expiresAt), secret)}`;
}

export function verifySessionToken(
  token: string | undefined,
  secret: string,
  now: number = Date.now(),
): boolean {
  if (!token) return false;

  const separator = token.indexOf(".");
  if (separator <= 0) return false;

  const expiresAt = Number(token.slice(0, separator));
  const signature = token.slice(separator + 1);
  if (!Number.isFinite(expiresAt) || expiresAt <= now) return false;

  return secretsMatch(signature, sign(String(expiresAt), secret));
}

/**
 * Auth is opt-in: with no APP_PASSWORD the app behaves exactly as it always
 * has. That keeps local development and the e2e suite unchanged, while a
 * public deployment can be locked simply by setting the variable.
 */
export function configuredPassword(): string | undefined {
  const password = process.env.APP_PASSWORD?.trim();
  return password ? password : undefined;
}
