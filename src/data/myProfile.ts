import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * The signed-in player's whole profile row (get_my_profile(): coins, purchases, streak, settings), shared by
 * everything that shows a piece of it: the header's coins, the shop, the streak, the account. Asked for at the
 * same moment by several parts of a page (a page load, the tab coming back into view), it's fetched once; a
 * result under FRESH_MS old is reused. `fresh` skips the reuse: after a purchase or a game, when coins changed.
 */
const FRESH_MS = 10_000;

export type MyProfileResult = { data: Record<string, unknown> | null; error: { message: string } | null };

let last: { userId: string; at: number; result: Promise<MyProfileResult> } | null = null;

export function fetchMyProfile(
  client: SupabaseClient,
  userId: string,
  { fresh = false }: { fresh?: boolean } = {},
): Promise<MyProfileResult> {
  const now = Date.now();
  if (!fresh && last && last.userId === userId && now - last.at < FRESH_MS) return last.result;
  const result = Promise.resolve(client.rpc("get_my_profile").maybeSingle()).then(({ data, error }) => {
    // A failed fetch isn't kept: the next caller tries again.
    if (error && last?.result === result) last = null;
    return { data: (data as Record<string, unknown> | null) ?? null, error: error ? { message: error.message } : null };
  });
  last = { userId, at: now, result };
  return result;
}

/** Forget the shared copy (signing out, or a write the next read must see). */
export function forgetMyProfile(): void {
  last = null;
}
