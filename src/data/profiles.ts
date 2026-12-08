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

/** A player's picture and look (profiles.avatar_url, src/domain/progression/cosmetics), or null. */
export async function fetchAvatarUrl(client: SupabaseClient, id: string): Promise<string | null> {
  const { data, error } = await client.from("profiles").select("avatar_url").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.avatar_url as string | null | undefined) ?? null;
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

/** One player in search results. */
export interface ProfileMatch {
  id: string;
  display_name: string;
  avatar_url: string | null;
  username: string | null;
}

/** Searches shorter than this return nothing (every name matches one letter). */
export const MIN_SEARCH_LENGTH = 2;

/**
 * The PostgREST `or` filter for "display name or username contains `query`".
 * Typed text is escaped twice: for LIKE (`%`, `_` and `\` match literally) and
 * for PostgREST (the value is double-quoted, so commas, dots and parentheses
 * can't break the filter or add conditions to it). PostgREST reads every `*` as
 * `%`, escaped or not, so a `*` is sent as `_` (any one character) and
 * searchProfiles keeps only the names that really contain it.
 */
export function profileSearchFilter(query: string): string {
  const like = `%${query
    .trim()
    .replace(/[\\%_]/g, (c) => `\\${c}`)
    .replace(/\*/g, "_")}%`;
  const quoted = `"${like.replace(/["\\]/g, (c) => `\\${c}`)}"`;
  return `display_name.ilike.${quoted},username.ilike.${quoted}`;
}

/** Players whose display name or username contains `query`, never `excludeId` (yourself). */
export async function searchProfiles(
  client: SupabaseClient,
  query: string,
  { excludeId, limit }: { excludeId: string | null; limit: number },
): Promise<ProfileMatch[]> {
  if (query.trim().length < MIN_SEARCH_LENGTH) return [];
  let q = client
    .from("profiles")
    .select("id, display_name, avatar_url, username")
    .or(profileSearchFilter(query))
    .limit(limit);
  if (excludeId) q = q.neq("id", excludeId);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as ProfileMatch[];
  if (!query.includes("*")) return rows;
  // The filter matched any character for each `*` (profileSearchFilter): keep the real matches.
  const text = query.trim().toLowerCase();
  return rows.filter((r) => `${r.display_name}\n${r.username ?? ""}`.toLowerCase().includes(text));
}

/**
 * Whether the signed-in player gets the daily email (`profiles.email_notifications`,
 * on unless turned off). Private, so it comes through get_my_profile().
 */
export async function fetchEmailNotifications(client: SupabaseClient): Promise<boolean> {
  const { data, error } = await client.rpc("get_my_profile").select("email_notifications").maybeSingle();
  if (error) throw new Error(error.message);
  return typeof data?.email_notifications === "boolean" ? data.email_notifications : true;
}

export async function saveEmailNotifications(client: SupabaseClient, userId: string, on: boolean): Promise<void> {
  const { error } = await client.from("profiles").update({ email_notifications: on }).eq("id", userId);
  if (error) throw new Error(error.message);
}
