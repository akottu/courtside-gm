"use client";

import { MIN_SEARCH_LENGTH, searchProfiles, type ProfileMatch } from "@/data/profiles";
import { supabase } from "@/data/supabase";
import { useAsync } from "./useAsync";
import { useDebouncedValue } from "./useDebouncedValue";

export type { ProfileMatch };

export interface ProfileSearch {
  /** True once the typed text is long enough to search. */
  active: boolean;
  /** True while a search for the latest text is still to come back. */
  searching: boolean;
  /** True when the latest search failed (offline, say). */
  failed: boolean;
  results: ProfileMatch[];
}

/** Players matching what's typed, searched after a short pause; never `excludeId`. */
export function useProfileSearch(query: string, excludeId: string | null, limit: number): ProfileSearch {
  const typed = query.trim();
  const settled = useDebouncedValue(typed);
  const state = useAsync(
    async () => (supabase ? searchProfiles(supabase, settled, { excludeId, limit }) : []),
    [settled, excludeId, limit],
  );
  const active = typed.length >= MIN_SEARCH_LENGTH;
  const fresh = settled === typed && state.status !== "loading";
  return {
    active,
    searching: active && !fresh,
    failed: active && fresh && state.status === "failed",
    results: active && state.status === "done" ? state.data : [],
  };
}
