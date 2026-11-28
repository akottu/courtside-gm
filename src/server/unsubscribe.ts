import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signed unsubscribe links. The signature is an HMAC of the user id, so only
 * the person who received the email can unsubscribe that account. The key is
 * derived from the service-role key, so there is no extra env var to manage.
 */
function key(): string | null {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return secret ? createHmac("sha256", secret).update("unsubscribe-v1").digest("hex") : null;
}

export function unsubscribeSignature(userId: string): string | null {
  const k = key();
  return k ? createHmac("sha256", k).update(userId).digest("base64url") : null;
}

export function verifyUnsubscribe(userId: string, signature: string): boolean {
  const expected = unsubscribeSignature(userId);
  if (!expected) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Signed one-click link, or the profile page if signing isn't configured. */
export function unsubscribeUrl(siteUrl: string, userId: string): string {
  const sig = unsubscribeSignature(userId);
  if (!sig) return `${siteUrl}/profile`;
  return `${siteUrl}/api/unsubscribe?uid=${encodeURIComponent(userId)}&sig=${sig}`;
}

/** RFC 8058 headers: mail apps show their own "Unsubscribe" button. */
export function unsubscribeHeaders(siteUrl: string, userId: string): Record<string, string> {
  const url = unsubscribeUrl(siteUrl, userId);
  if (!url.includes("sig=")) return {};
  return { "List-Unsubscribe": `<${url}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" };
}
