import { timingSafeEqual } from "node:crypto";

/** Bearer token for the beta read API. Empty means the beta is not configured. */
export function betaTokenConfigured(secret: string | undefined): boolean {
  return Boolean(secret?.trim());
}

export function betaRequestAllowed(authorization: string | null, secret: string | undefined): boolean {
  const token = secret?.trim() ?? "";
  if (!token || !authorization) return false;
  const expected = `Bearer ${token}`;
  const left = Buffer.from(authorization);
  const right = Buffer.from(expected);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}
