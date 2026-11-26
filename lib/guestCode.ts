import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Guest rejoin codes. A guest has no account, so their browser holds a secret
 * token. To rejoin from another device they enter their name plus this short
 * code, which only they were shown. The code is derived from the guest id
 * with a server-side key, so nothing extra is stored and anyone else in the
 * lobby (who can see the name) can't take the guest over.
 */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I
const LENGTH = 6;

export function rejoinCode(guestId: string): string | null {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) return null;
  const digest = createHmac("sha256", createHmac("sha256", secret).update("guest-rejoin-v1").digest())
    .update(guestId)
    .digest();
  let code = "";
  for (let i = 0; i < LENGTH; i++) code += ALPHABET[digest[i] % ALPHABET.length];
  return code;
}

/** Case-insensitive; ignores spaces and dashes. */
export function checkRejoinCode(guestId: string, entered: string): boolean {
  const expected = rejoinCode(guestId);
  if (!expected) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(entered.toUpperCase().replace(/[\s-]/g, ""));
  return a.length === b.length && timingSafeEqual(a, b);
}
