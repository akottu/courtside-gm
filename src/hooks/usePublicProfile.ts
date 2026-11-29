"use client";

import { fetchUserGames } from "@/data/gameRecords";
import {
  fetchModeRatings,
  fetchPublicProfile,
  profileIdByUsername,
  type PublicProfile,
  type ModeRatingRow,
} from "@/data/profiles";
import { supabase } from "@/data/supabase";
import type { GameRecord } from "@/domain/gameRecord";
import { useAsync, type AsyncState } from "./useAsync";

export interface PublicProfileData {
  profile: PublicProfile;
  games: GameRecord[];
  ratings: ModeRatingRow[];
}

/** A player's public profile, games and mode ratings; data is null when there's no such player. */
export function usePublicProfile(userId: string): AsyncState<PublicProfileData | null> {
  return useAsync(async () => {
    if (!supabase) return null;
    const profile = await fetchPublicProfile(supabase, userId);
    if (!profile) return null;
    const [games, ratings] = await Promise.all([fetchUserGames(supabase, userId), fetchModeRatings(supabase, userId)]);
    if (!games.ok) throw new Error(games.error);
    return { profile, games: games.games, ratings };
  }, [userId]);
}

/** A player's public profile by id (null for no id, or no such player). */
export function useProfileSummary(userId: string | null): PublicProfile | null {
  const state = useAsync(async () => (supabase && userId ? fetchPublicProfile(supabase, userId) : null), [userId]);
  return state.status === "done" ? state.data : null;
}

/** The player id behind a /u/<username> link; data is null when no one has that username. */
export function useProfileIdByUsername(username: string): AsyncState<string | null> {
  return useAsync(async () => (supabase ? profileIdByUsername(supabase, username) : null), [username]);
}
