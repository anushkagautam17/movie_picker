import { describe, expect, it } from "vitest";
import {
  SESSION_TTL_MS,
  createSessionToken,
  secretsMatch,
  verifySessionToken,
} from "./auth";

const SECRET = "correct horse battery staple";
const NOW = 1_800_000_000_000;

describe("secretsMatch", () => {
  it("accepts an exact match", () => {
    expect(secretsMatch("hunter2", "hunter2")).toBe(true);
  });

  it("rejects a different secret of the same length", () => {
    expect(secretsMatch("hunter2", "hunter3")).toBe(false);
  });

  it("rejects a differing length without throwing", () => {
    expect(secretsMatch("short", "much longer secret")).toBe(false);
  });

  it("rejects a prefix, which a naive comparison might accept", () => {
    expect(secretsMatch("hunt", "hunter2")).toBe(false);
  });
});

describe("session tokens", () => {
  it("accepts a token it just issued", () => {
    const token = createSessionToken(SECRET, NOW + SESSION_TTL_MS);
    expect(verifySessionToken(token, SECRET, NOW)).toBe(true);
  });

  it("rejects a token signed with a different password", () => {
    const token = createSessionToken("old password", NOW + SESSION_TTL_MS);
    expect(verifySessionToken(token, SECRET, NOW)).toBe(false);
  });

  it("rejects an expired token", () => {
    const token = createSessionToken(SECRET, NOW - 1);
    expect(verifySessionToken(token, SECRET, NOW)).toBe(false);
  });

  it("rejects a token whose expiry was tampered with", () => {
    const token = createSessionToken(SECRET, NOW + 1000);
    const [, signature] = token.split(".");
    const forged = `${NOW + SESSION_TTL_MS}.${signature}`;
    expect(verifySessionToken(forged, SECRET, NOW)).toBe(false);
  });

  it("rejects junk", () => {
    expect(verifySessionToken(undefined, SECRET, NOW)).toBe(false);
    expect(verifySessionToken("", SECRET, NOW)).toBe(false);
    expect(verifySessionToken("nonsense", SECRET, NOW)).toBe(false);
    expect(verifySessionToken(".abc", SECRET, NOW)).toBe(false);
    expect(verifySessionToken("abc.", SECRET, NOW)).toBe(false);
  });

  it("never contains the password", () => {
    expect(createSessionToken(SECRET, NOW + SESSION_TTL_MS)).not.toContain(SECRET);
  });
});
