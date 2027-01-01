import { supabase } from "./supabase";
import { postAsCaller } from "./getAccessToken";
import type { ChallengeDraftInput, ChallengeSeries } from "@/domain/pvp/lineupChallenge";
import type { Roster } from "@/domain/types";

/** A "beat my lineup" challenge as the challenge page reads it (src/domain/pvp/lineupChallenge). */
export interface Challenge {
  id: string;
  /** Null for a guest's challenge. */
  creator_id: string | null;
  creator_name: string;
  creator_avatar: string | null;
  category: string;
  /** The players dealt, by id, in the order they came up. */
  pool: number[];
  creator_roster: Roster;
  creator_series: ChallengeSeries;
  creator_team_rating: number;
  created_at: string;
}

/** One try at a challenge. */
export interface ChallengeAttempt {
  id: string;
  user_id: string | null;
  name: string;
  avatar: string | null;
  roster: Roster;
  series: ChallengeSeries;
  team_rating: number;
  created_at: string;
}

type Result<T> = { ok: true } & T;

/** Makes a challenge from a finished draft (/api/challenges): signed in, or as a guest with an optional name. */
export async function createChallenge(
  draft: ChallengeDraftInput,
  guestName?: string | null,
): Promise<Result<{ id: string }> | { ok: false; error: string }> {
  return postAsCaller<{ id: string }>("/api/challenges", { draft, name: guestName ?? undefined });
}

/** Saves a try at a challenge (/api/challenges/[id]/attempts). */
export async function submitAttempt(
  challengeId: string,
  draft: ChallengeDraftInput,
  guestName?: string | null,
): Promise<Result<{ id: string }> | { ok: false; error: string }> {
  return postAsCaller<{ id: string }>(`/api/challenges/${encodeURIComponent(challengeId)}/attempts`, {
    draft,
    name: guestName ?? undefined,
  });
}

/** A challenge and its tries, oldest first (everyone may read both). */
export async function fetchChallenge(
  id: string,
): Promise<{ ok: true; challenge: Challenge; attempts: ChallengeAttempt[] } | { ok: false; error: string }> {
  if (!supabase) return { ok: false, error: "Not connected" };
  const [c, a] = await Promise.all([
    supabase
      .from("challenges")
      .select(
        "id, creator_id, creator_name, creator_avatar, category, pool, creator_roster, creator_series, creator_team_rating, created_at",
      )
      .eq("id", id)
      .single(),
    supabase
      .from("challenge_attempts")
      .select("id, user_id, name, avatar, roster, series, team_rating, created_at")
      .eq("challenge_id", id)
      .order("created_at"),
  ]);
  if (c.error || !c.data) return { ok: false, error: c.error?.message ?? "Not found" };
  if (a.error) return { ok: false, error: a.error.message };
  return { ok: true, challenge: c.data as Challenge, attempts: (a.data ?? []) as ChallengeAttempt[] };
}
