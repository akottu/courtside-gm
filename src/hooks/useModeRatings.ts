"use client";

import { fetchModeRatings, type ModeRatingRow } from "@/data/profiles";
import { supabase } from "@/data/supabase";
import { useAsync } from "./useAsync";

export type { ModeRatingRow };

/** A player's rating in each mode they've played; null while loading (or with no player). */
export function useModeRatings(userId: string | null): ModeRatingRow[] | null {
  const state = useAsync(async () => (supabase && userId ? fetchModeRatings(supabase, userId) : null), [userId]);
  return state.status === "done" ? state.data : null;
}
