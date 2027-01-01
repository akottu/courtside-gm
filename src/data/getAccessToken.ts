import { supabase } from "./supabase";

/**
 * Get a valid access token, refreshing if the current one is expired.
 * Returns null if not signed in or refresh fails.
 */
export async function getAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  const session = data.session;
  if (!session) return null;

  // If token is expired or about to expire (within 60s), refresh it
  if (session.expires_at && session.expires_at * 1000 < Date.now() + 60_000) {
    const { data: refreshed } = await supabase.auth.refreshSession();
    return refreshed.session?.access_token ?? null;
  }

  return session.access_token;
}

/**
 * POST JSON to one of our API routes: as the signed-in user when there is one, else as a guest (a route that's open
 * to guests). Resolves to the parsed response body, with `ok` false (and `error`) on failure.
 */
export async function postAsCaller<T = Record<string, unknown>>(
  path: string,
  body: unknown,
): Promise<({ ok: true } & T) | { ok: false; error: string }> {
  return post<T>(path, body, await getAccessToken());
}

/**
 * POST JSON to one of our API routes as the signed-in user. Resolves to the
 * parsed response body, with `ok` false (and `error`) on failure or when
 * signed out.
 */
export async function postAsUser<T = Record<string, unknown>>(
  path: string,
  body: unknown,
): Promise<({ ok: true } & T) | { ok: false; error: string }> {
  const token = await getAccessToken();
  if (!token) return { ok: false, error: "Not signed in" };
  return post<T>(path, body, token);
}

async function post<T>(
  path: string,
  body: unknown,
  token: string | null,
): Promise<({ ok: true } & T) | { ok: false; error: string }> {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) return { ok: false, error: typeof data.error === "string" ? data.error : "Something went wrong" };
    return { ...(data as T), ok: true };
  } catch {
    return { ok: false, error: "Network error" };
  }
}
