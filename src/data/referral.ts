import { postAsUser } from "./getAccessToken";

const KEY = "cgm_ref";
const CODE = /^[A-Za-z0-9_.-]{1,64}$/;
// postAsUser's own failures, and the server being down: worth trying again later.
const RETRY = /not signed in|network error|something went wrong|not configured/i;

/** Remembers ?ref=<code> from an invite link, so it survives the Google sign-in round trip. */
export function rememberReferralParam() {
  if (typeof window === "undefined") return;
  const code = new URLSearchParams(window.location.search).get("ref");
  if (!code || !CODE.test(code)) return;
  try {
    // The first link someone followed is the one that counts.
    if (!localStorage.getItem(KEY)) localStorage.setItem(KEY, code);
  } catch {
    // Storage blocked (private window): the invite just isn't credited.
  }
}

/**
 * Once signed in, tells the server which invite link this player came from.
 * The stored code is cleared whatever the answer (the server says when it
 * doesn't count: an older account, your own link), except when the request
 * couldn't be made at all, so it's tried again next visit.
 */
export async function claimStoredReferral(): Promise<void> {
  let code: string | null = null;
  try {
    code = localStorage.getItem(KEY);
  } catch {
    return;
  }
  if (!code) return;
  const res = await postAsUser("/api/account/referral", { code });
  if (res.ok || !RETRY.test(res.error)) {
    try {
      localStorage.removeItem(KEY);
    } catch {
      // Nothing to clear if storage is blocked.
    }
  }
}
