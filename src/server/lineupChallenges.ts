import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { HttpError } from "./apiServer";
import {
  CHALLENGE_MAX_ATTEMPTS,
  challengeName,
  challengeRoster,
  parseChallengeDraft,
  type ChallengeDraftInput,
} from "@/domain/pvp/lineupChallenge";
import { isUuid } from "@/domain/ids";

/** Who is making or taking a challenge: a signed-in player (from their token), or a guest with no account. */
export type ChallengeCaller = { kind: "player"; id: string } | { kind: "guest" };

/** A signed-in caller's name and picture as the board shows them (their profile's), or a guest's typed name. */
async function shownAs(
  db: SupabaseClient,
  caller: ChallengeCaller,
  guestName: unknown,
): Promise<{ userId: string | null; name: string; avatar: string | null }> {
  if (caller.kind === "guest") return { userId: null, name: challengeName(guestName), avatar: null };
  const { data, error } = await db.from("profiles").select("display_name, avatar_url").eq("id", caller.id).single();
  if (error || !data) throw new HttpError(404, "Your profile wasn't found.");
  return { userId: caller.id, name: challengeName(data.display_name), avatar: (data.avatar_url as string) ?? null };
}

function draftOf(body: unknown): ChallengeDraftInput {
  const parsed = parseChallengeDraft((body as { draft?: unknown } | null)?.draft);
  if (!parsed.ok) throw new HttpError(400, parsed.error);
  return parsed.value;
}

/**
 * Saves a finished draft as a challenge: its pool, its roster rebuilt from the real players, and the series.
 * POST body `{ draft, name? }` (`name`: a guest's name for the board). Returns the new challenge's id.
 */
export async function createLineupChallenge(
  db: SupabaseClient,
  caller: ChallengeCaller,
  body: unknown,
): Promise<string> {
  const draft = draftOf(body);
  const built = challengeRoster(draft.category, draft.roster);
  if (!built) throw new HttpError(400, "A player on the roster isn't in that pool.");
  const who = await shownAs(db, caller, (body as { name?: unknown }).name);
  const { data, error } = await db
    .from("challenges")
    .insert({
      creator_id: who.userId,
      creator_name: who.name,
      creator_avatar: who.avatar,
      category: draft.category,
      pool: draft.pool,
      creator_roster: built.roster,
      creator_series: draft.series,
      creator_team_rating: built.teamRating,
    })
    .select("id")
    .single();
  if (error || !data) throw new Error(error?.message ?? "challenge not saved");
  return data.id as string;
}

/**
 * Saves a try at a challenge: the same players the challenge dealt, rebuilt from the real data. POST body
 * `{ draft, name? }`. 404 for an unknown challenge, 400 for a roster with a player it didn't deal, 403 for its maker,
 * 409 for a signed-in player's second try or a challenge already holding CHALLENGE_MAX_ATTEMPTS.
 */
export async function addChallengeAttempt(
  db: SupabaseClient,
  caller: ChallengeCaller,
  challengeId: string,
  body: unknown,
): Promise<string> {
  if (!isUuid(challengeId)) throw new HttpError(404, "That challenge doesn't exist.");
  const draft = draftOf(body);
  const { data: challenge, error } = await db
    .from("challenges")
    .select("id, creator_id, category, pool")
    .eq("id", challengeId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!challenge) throw new HttpError(404, "That challenge doesn't exist.");
  if (caller.kind === "player" && caller.id === challenge.creator_id)
    throw new HttpError(403, "That's your own challenge.");
  const dealt = new Set(challenge.pool as number[]);
  if (!draft.roster.every((s) => !s || dealt.has(s.playerId)))
    throw new HttpError(400, "A player on the roster wasn't dealt in this challenge.");
  const built = challengeRoster(challenge.category as string, draft.roster);
  if (!built) throw new HttpError(400, "A player on the roster isn't in that pool.");

  const { count, error: countError } = await db
    .from("challenge_attempts")
    .select("id", { count: "exact", head: true })
    .eq("challenge_id", challengeId);
  if (countError) throw new Error(countError.message);
  if ((count ?? 0) >= CHALLENGE_MAX_ATTEMPTS) throw new HttpError(409, "This challenge's board is full.");

  const who = await shownAs(db, caller, (body as { name?: unknown }).name);
  const { data, error: insertError } = await db
    .from("challenge_attempts")
    .insert({
      challenge_id: challengeId,
      user_id: who.userId,
      name: who.name,
      avatar: who.avatar,
      roster: built.roster,
      series: draft.series,
      team_rating: built.teamRating,
    })
    .select("id")
    .single();
  if (insertError?.code === "23505") throw new HttpError(409, "You've already taken this challenge.");
  if (insertError || !data) throw new Error(insertError?.message ?? "attempt not saved");
  return data.id as string;
}
