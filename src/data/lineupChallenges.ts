import { supabase } from "./supabase";
import { teamStrength } from "@/domain/simulation/simulation";
import type { Player, Roster } from "@/domain/types";
import type { SeriesResult } from "@/domain/simulation/simulation";

export interface Challenge {
  id: string;
  creator_id: string;
  creator_name: string;
  creator_avatar: string | null;
  category: string;
  pool: number[]; // player IDs in draft order
  creator_roster: Roster;
  creator_series: SeriesResult;
  creator_team_rating: number;
  challenger_id: string | null;
  challenger_name: string | null;
  challenger_avatar: string | null;
  challenger_roster: Roster | null;
  challenger_series: SeriesResult | null;
  challenger_team_rating: number | null;
  completed_at: string | null;
  created_at: string;
}

/** Create a "Beat my lineup" challenge from a finished game. */
export async function createChallenge(
  creatorId: string,
  creatorName: string,
  creatorAvatar: string | null,
  category: string,
  pool: Player[],
  userRoster: Roster,
  series: SeriesResult,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (!supabase) return { ok: false, error: "Not connected" };

  const { data, error } = await supabase
    .from("challenges")
    .insert({
      creator_id: creatorId,
      creator_name: creatorName,
      creator_avatar: creatorAvatar,
      category,
      pool: pool.map((p) => p.id),
      creator_roster: userRoster,
      creator_series: series,
      creator_team_rating: teamStrength(userRoster),
    })
    .select("id")
    .single();

  if (error) return { ok: false, error: error.message };
  return { ok: true, id: data.id };
}

/** Fetch a challenge by ID. */
export async function fetchChallenge(
  id: string,
): Promise<{ ok: true; challenge: Challenge } | { ok: false; error: string }> {
  if (!supabase) return { ok: false, error: "Not connected" };

  const { data, error } = await supabase.from("challenges").select("*").eq("id", id).single();

  if (error || !data) return { ok: false, error: error?.message ?? "Not found" };
  return { ok: true, challenge: data as Challenge };
}

/** Submit the challenger's result. */
export async function completeChallenge(
  challengeId: string,
  challengerId: string,
  challengerName: string,
  challengerAvatar: string | null,
  challengerRoster: Roster,
  challengerSeries: SeriesResult,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!supabase) return { ok: false, error: "Not connected" };

  const { error } = await supabase
    .from("challenges")
    .update({
      challenger_id: challengerId,
      challenger_name: challengerName,
      challenger_avatar: challengerAvatar,
      challenger_roster: challengerRoster,
      challenger_series: challengerSeries,
      challenger_team_rating: teamStrength(challengerRoster),
      completed_at: new Date().toISOString(),
    })
    .eq("id", challengeId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
