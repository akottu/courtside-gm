import type { SupabaseClient } from "@supabase/supabase-js";
import type { AchievementEvent } from "@/domain/progression/achievements";
import type { GameRecord } from "@/domain/gameRecord";
import { ACHIEVEMENT_GAME_COLUMNS } from "./gameRecords";

/**
 * What achievements are worked out from, read with any client: the browser's (a GM's own) or the
 * server's (the bot pass, src/server/achievementsServer). Times are ISO strings (toISOString), so
 * events from any of these sort and compare as text.
 */

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

/** Games read per request when paging through a whole history. */
const PAGE = 500;

const iso = (at: string) => new Date(at).toISOString();

/** Every game a GM played after `after` (all of them with null), oldest first, as achievement events. */
export async function fetchGameEvents(
  client: SupabaseClient,
  userId: string,
  after: string | null,
): Promise<Result<AchievementEvent[]>> {
  const events: AchievementEvent[] = [];
  let cursor = after;
  for (;;) {
    let q = client.from("games").select(ACHIEVEMENT_GAME_COLUMNS).eq("user_id", userId);
    if (cursor) q = q.gt("played_at", cursor);
    const { data, error } = await q.order("played_at", { ascending: true }).limit(PAGE);
    if (error) return { ok: false, error: error.message };
    const games = (data ?? []) as unknown as GameRecord[];
    for (const game of games) {
      const at = iso(game.played_at);
      events.push({ kind: "game", at, game: { ...game, played_at: at } });
    }
    if (games.length < PAGE) return { ok: true, value: events };
    // The raw value, not the rounded one: rounding to milliseconds could read the last game again.
    cursor = games[games.length - 1].played_at;
  }
}

/** A GM's finishes in group drafts (place set, draft done) after `after` (all with null). */
export async function fetchGroupEvents(
  client: SupabaseClient,
  userId: string,
  after: string | null,
): Promise<Result<AchievementEvent[]>> {
  const { data: mem, error } = await client
    .from("group_members")
    .select("match_id, place")
    .eq("user_id", userId)
    .not("place", "is", null);
  if (error) return { ok: false, error: error.message };
  const ids = (mem ?? []).map((m) => m.match_id as string);
  if (!ids.length) return { ok: true, value: [] };
  let q = client
    .from("group_matches")
    .select("id, results, last_move_at, seats:state->seats")
    .in("id", ids)
    .eq("status", "done");
  if (after) q = q.gt("last_move_at", after);
  const { data: groups, error: groupError } = await q;
  if (groupError) return { ok: false, error: groupError.message };
  // Some group modes (Gauntlet) keep no seat list: their size is the number of members, and the seed is unknown (0).
  const unseated = (groups ?? []).filter((gm) => !((gm.seats ?? []) as unknown[]).length).map((gm) => gm.id as string);
  const memberCount = new Map<string, number>();
  if (unseated.length) {
    const { data: members, error: memberError } = await client
      .from("group_members")
      .select("match_id")
      .in("match_id", unseated);
    if (memberError) return { ok: false, error: memberError.message };
    for (const m of members ?? [])
      memberCount.set(m.match_id as string, (memberCount.get(m.match_id as string) ?? 0) + 1);
  }
  const events: AchievementEvent[] = [];
  for (const gm of groups ?? []) {
    const seats = (gm.seats ?? []) as { userId: string }[];
    const seeds = ((gm.results as { seeds?: number[] } | null)?.seeds ?? []) as number[];
    const place = (mem ?? []).find((m) => m.match_id === gm.id)?.place as number;
    if (!place) continue;
    const seat = seats.findIndex((s) => s.userId === userId);
    if (seats.length && seat < 0) continue;
    events.push({
      kind: "group",
      at: iso(gm.last_move_at as string),
      id: gm.id as string,
      size: seats.length || (memberCount.get(gm.id as string) ?? 0),
      place,
      seed: seat >= 0 ? seeds.indexOf(seat) + 1 : 0,
    });
  }
  return { ok: true, value: events };
}

/** The Franchise months in which a GM's team reached 100 power (Triple Digits), after `after` (all with null). */
export async function fetchCenturyEvents(
  client: SupabaseClient,
  userId: string,
  after: string | null,
): Promise<Result<AchievementEvent[]>> {
  let q = client
    .from("franchise_teams")
    .select("month, century_at")
    .eq("user_id", userId)
    .not("century_at", "is", null);
  if (after) q = q.gt("century_at", after);
  const { data, error } = await q;
  if (error) return { ok: false, error: error.message };
  return {
    ok: true,
    value: (data ?? []).map((c) => ({
      kind: "century" as const,
      at: iso(c.century_at as string),
      month: c.month as string,
    })),
  };
}

/** Every achievement event a GM has after `after` (all with null): games, group finishes and Triple Digits. */
export async function fetchAchievementEvents(
  client: SupabaseClient,
  userId: string,
  after: string | null,
): Promise<Result<AchievementEvent[]>> {
  const parts = await Promise.all([
    fetchGameEvents(client, userId, after),
    fetchGroupEvents(client, userId, after),
    fetchCenturyEvents(client, userId, after),
  ]);
  const events: AchievementEvent[] = [];
  for (const p of parts) {
    if (!p.ok) return p;
    events.push(...p.value);
  }
  return { ok: true, value: events };
}

/** A GM's saved unlocks (achievement_unlocks): achievement id → when it unlocked (ISO). */
export async function fetchSavedUnlocks(client: SupabaseClient, userId: string): Promise<Result<Map<string, string>>> {
  const { data, error } = await client
    .from("achievement_unlocks")
    .select("achievement_id, unlocked_at")
    .eq("user_id", userId);
  if (error) return { ok: false, error: error.message };
  return {
    ok: true,
    value: new Map((data ?? []).map((r) => [r.achievement_id as string, iso(r.unlocked_at as string)])),
  };
}
