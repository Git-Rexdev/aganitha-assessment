import { randomBytes } from "crypto";

export type CreateInput = {
  content: string;
  ttlSeconds: number | null;
  maxViews: number | null;
};

export type ValidationResult =
  | { ok: true; value: CreateInput }
  | { ok: false; error: string };

function optionalPositiveInt(
  body: Record<string, unknown>,
  key: string,
): { ok: true; value: number | null } | { ok: false; error: string } {
  const v = body[key];
  if (v === undefined || v === null) return { ok: true, value: null };
  if (typeof v !== "number" || !Number.isInteger(v) || v < 1) {
    return { ok: false, error: `${key} must be an integer >= 1` };
  }
  return { ok: true, value: v };
}

export function validateCreate(body: unknown): ValidationResult {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }
  const b = body as Record<string, unknown>;
  if (typeof b.content !== "string" || b.content.trim().length === 0) {
    return { ok: false, error: "content is required and must be a non-empty string" };
  }
  const ttl = optionalPositiveInt(b, "ttl_seconds");
  if (!ttl.ok) return ttl;
  const views = optionalPositiveInt(b, "max_views");
  if (!views.ok) return views;
  return {
    ok: true,
    value: { content: b.content, ttlSeconds: ttl.value, maxViews: views.value },
  };
}

export function newId(): string {
  // 9 random bytes -> 12 url-safe chars
  return randomBytes(9).toString("base64url");
}

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
export function isValidId(id: string): boolean {
  return ID_RE.test(id);
}

/**
 * Current time in ms. With TEST_MODE=1, a valid `x-test-now-ms` header
 * overrides the clock so expiry can be tested deterministically.
 */
export function nowMs(headers: Headers): number {
  if (process.env.TEST_MODE === "1") {
    const raw = headers.get("x-test-now-ms");
    if (raw !== null && /^\d+$/.test(raw.trim())) {
      const n = Number(raw.trim());
      if (Number.isSafeInteger(n)) return n;
    }
  }
  return Date.now();
}

export function originFrom(headers: Headers, fallbackUrl: string): string {
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  if (host) {
    const proto =
      headers.get("x-forwarded-proto")?.split(",")[0].trim() ||
      (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
    return `${proto}://${host.split(",")[0].trim()}`;
  }
  return new URL(fallbackUrl).origin;
}
