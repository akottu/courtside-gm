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
