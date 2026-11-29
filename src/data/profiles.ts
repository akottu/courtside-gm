import type { SupabaseClient } from "@supabase/supabase-js";

/** What anyone may see about a player (the public columns of `profiles`). */
export interface PublicProfile {
  id: string;
  display_name: string;
  avatar_url: string | null;
  username: string | null;
  gm_title: string | null;
  gm_title_reason: string | null;
}

/** A player's rating in one mode (`ratings.format` is the mode id). */
export interface ModeRatingRow {
  format: string;
  rating: number;
  wins: number;
  losses: number;
}

export async function fetchPublicProfile(client: SupabaseClient, id: string): Promise<PublicProfile | null> {
  const { data, error } = await client
    .from("profiles")
    .select("id, display_name, avatar_url, username, gm_title, gm_title_reason")
    .eq("id", id)
    .maybeSingle();
  return error || !data ? null : (data as PublicProfile);
}

/** The player id for a username, or null when no one has it. */
export async function profileIdByUsername(client: SupabaseClient, username: string): Promise<string | null> {
  const { data, error } = await client.rpc("get_profile_by_username", { uname: username });
  return error || !data?.id ? null : (data.id as string);
}

export async function fetchModeRatings(client: SupabaseClient, userId: string): Promise<ModeRatingRow[]> {
  const { data, error } = await client.from("ratings").select("format, rating, wins, losses").eq("user_id", userId);
  if (error) throw new Error(error.message);
  return (data ?? []) as ModeRatingRow[];
}
