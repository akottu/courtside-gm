/**
 * Starting states, ending-state reads and race set-ups for the economy API
 * tests (tests/api/purchase, tests/api/franchise, tests/api/rewards), against
 * the local Supabase stack. Every row made here belongs to the calling test's
 * own players; nothing touches another test's rows.
 */
import { randomUUID } from "node:crypto";
import { mock } from "node:test";
import { franchisePlayers, type LotTier } from "@/domain/modes/franchise";
import { newSignedInPlayer, useLocalStack, type TestPlayer } from "./localSupabase";

const db = () => useLocalStack().admin;

function check<T>(result: { data: T; error: { message: string } | null }, what: string): T {
  if (result.error) throw new Error(`${what}: ${result.error.message}`);
  return result.data;
}

// ── Profiles ──────────────────────────────────────────────────────────────────

/** Starting state: a signed-in player whose profile has these columns set (coins, purchased_cosmetics…). */
export async function playerWithProfile(profile: Record<string, unknown>): Promise<TestPlayer> {
  const player = await newSignedInPlayer();
  check(await db().from("profiles").update(profile).eq("id", player.id), "profile");
  return player;
}

/** Starting state: the server has recorded these achievements as the player's (achievement_unlocks). */
export async function earnAchievements(userId: string, ids: string[]): Promise<void> {
  const at = new Date().toISOString();
  check(
    await db()
      .from("achievement_unlocks")
      .insert(ids.map((id) => ({ user_id: userId, achievement_id: id, unlocked_at: at }))),
    "achievement_unlocks",
  );
}

/** Ending state: these columns of the player's profile, as stored. */
export async function profileOf<T = Record<string, unknown>>(id: string, columns: string): Promise<T> {
  return check(await db().from("profiles").select(columns).eq("id", id).single(), "profile") as T;
}

// ── A real competing write, just before the route's own ──────────────────────

export interface OutgoingRequest {
  method: string;
  url: URL;
}

/**
 * Runs `action` with every outgoing request passed to `matches`; for each one
 * that matches, `before` runs (and finishes) before that request is sent. Use
 * it to make a real competing write with `admin` at the moment the route's
 * conditional write goes out. Keeps calling the current fetch (so the
 * local-only guard stays) and restores it afterwards. Returns how many
 * requests matched.
 */
export async function raceBefore(
  matches: (req: OutgoingRequest) => boolean,
  before: () => Promise<void>,
  action: () => Promise<void>,
): Promise<number> {
  const current = globalThis.fetch;
  let matched = 0;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    if (matches({ method, url })) {
      matched++;
      await before();
    }
    return current(input, init);
  }) as typeof fetch;
  try {
    await action();
  } finally {
    globalThis.fetch = current;
  }
  return matched;
}

/**
 * A PostgREST write to `table` filtered on `column` (`?column=eq.…`) and on
 * `owner` (`[column, value]`, `?column=eq.value`): only this test's player's
 * write matches, even with other tests running at the same time.
 */
export const writeTo =
  (table: string, method: string, column: string, [ownerColumn, ownerValue]: [string, string]) =>
  ({ method: m, url }: OutgoingRequest) =>
    m === method &&
    url.pathname === `/rest/v1/${table}` &&
    (url.searchParams.get(column) ?? "").startsWith("eq.") &&
    url.searchParams.get(ownerColumn) === `eq.${ownerValue}`;

// ── Franchise ─────────────────────────────────────────────────────────────────

/**
 * Runs `action` with the clock (Date only) frozen at `at`, then restores it.
 * The franchise route reads the month and day from `new Date()`; freezing it
 * puts every franchise test in a fixed month of its own.
 */
export async function atTime<T>(at: Date, action: () => Promise<T>): Promise<T> {
  mock.timers.enable({ apis: ["Date"], now: at });
  try {
    return await action();
  } finally {
    mock.timers.reset();
  }
}

/** Real NBA players the franchise board can list, best first. */
export const FRANCHISE_STARS = franchisePlayers()
  .filter((p) => p.rating >= 85)
  .sort((a, b) => b.rating - a.rating);

export interface LotSpec {
  month: string;
  /** A player's lot; for a head coach's lot leave it out and give `coach`. */
  playerId?: number;
  /** A head coach's id (src/content/coaches.ts). */
  coach?: string;
  startPrice: number;
  listedAt: Date;
  tier?: LotTier;
  claimedBy?: string | null;
  droppedAt?: Date | null;
}

/**
 * Starting state: a lot on a month's board, in a spot of its own (far past the
 * real board's spots, so it never collides with the shared board or another
 * test's lot). Returns its id. Remember it in `lots` to drop it afterwards.
 */
export async function insertLot(spec: LotSpec, lots: string[]): Promise<string> {
  const row = check(
    await db()
      .from("franchise_lots")
      .insert({
        month: spec.month,
        slot: 100_000 + Math.floor(Math.random() * 1_000_000_000),
        tier: spec.coach ? "coach" : (spec.tier ?? "star"),
        player_id: spec.coach ? null : spec.playerId,
        coach: spec.coach ?? null,
        start_price: spec.startPrice,
        listed_at: spec.listedAt.toISOString(),
        claimed_by: spec.claimedBy ?? null,
        dropped_at: spec.droppedAt?.toISOString() ?? null,
      })
      .select("id")
      .single(),
    "lot",
  ) as { id: string };
  lots.push(row.id);
  return row.id;
}

/** Takes the file's own lots that are still open off the board, so the month's board isn't left with them. */
export async function dropOwnLots(lots: string[]): Promise<void> {
  const ids = lots.splice(0);
  if (ids.length === 0) return;
  check(
    await db()
      .from("franchise_lots")
      .update({ dropped_at: new Date(0).toISOString() })
      .in("id", ids)
      .is("claimed_by", null)
      .is("dropped_at", null),
    "drop lots",
  );
}

export interface LotRowRead {
  claimed_by: string | null;
  price_paid: number | null;
  dropped_at: string | null;
}

/** Ending state: who holds the lot, what they paid, whether it was dropped. */
export async function lotOf(id: string): Promise<LotRowRead> {
  return check(
    await db().from("franchise_lots").select("claimed_by, price_paid, dropped_at").eq("id", id).single(),
    "lot",
  ) as LotRowRead;
}

export interface TeamRowRead {
  joined_day: number;
  roster: { player_id: number; season?: number; paid: number; at: string }[];
  /** The head coach and what he cost. */
  coach?: { id: string; paid: number; at: string } | null;
  spent: number;
  version: number;
}

/** Ending state: the player's team for a month, or null if they haven't joined. */
export async function teamOf(month: string, userId: string): Promise<TeamRowRead | null> {
  return check(
    await db()
      .from("franchise_teams")
      .select("joined_day, roster, spent, version")
      .eq("month", month)
      .eq("user_id", userId)
      .maybeSingle(),
    "team",
  ) as TeamRowRead | null;
}

/** Ending state: the head coach on the player's team this month (null for none), and what the team has spent. */
export async function coachOf(
  month: string,
  userId: string,
): Promise<{ coach: { id: string; paid: number } | null; spent: number } | null> {
  const row = check(
    await db().from("franchise_teams").select("coach, spent").eq("month", month).eq("user_id", userId).maybeSingle(),
    "team",
  ) as { coach: { id: string; paid: number; at: string } | null; spent: number } | null;
  return row && { coach: row.coach && { id: row.coach.id, paid: row.coach.paid }, spent: row.spent };
}

/** Starting state: the player already has a team this month. */
export async function insertTeam(month: string, userId: string, team: Partial<TeamRowRead>): Promise<void> {
  check(
    await db()
      .from("franchise_teams")
      .insert({ month, user_id: userId, ...team }),
    "team",
  );
}

/** Ending state: the days (0 = the 1st) the player has checked in this month. */
export async function checkinDays(month: string, userId: string): Promise<number[]> {
  const rows = check(
    await db().from("franchise_checkins").select("day").eq("month", month).eq("user_id", userId).order("day"),
    "checkins",
  ) as { day: number }[];
  return rows.map((r) => r.day);
}

// ── Saved games and the coin ledger ───────────────────────────────────────────

export interface GameSpec {
  mode?: string;
  won: boolean;
  seriesResult: string;
  playedAt?: Date;
  roster?: number[];
  category?: string;
  /** A group game's series (mode "group" rows must name one). */
  groupSeries?: string;
  /** Resigned during the draft (a loss). */
  resigned?: boolean;
}

/** Starting state: a game the player has just saved (as the browser inserts it). Returns its id. */
export async function savedGame(userId: string, spec: GameSpec): Promise<string> {
  const id = randomUUID();
  const roster = (spec.roster ?? []).map((player_id) => ({ player_id }));
  check(
    await db()
      .from("games")
      .insert({
        id,
        user_id: userId,
        mode: spec.mode ?? "cpu",
        category: spec.category ?? "all-time",
        user_roster: roster,
        cpu_roster: [],
        user_avg_rating: 80,
        cpu_avg_rating: 80,
        series_result: spec.seriesResult,
        user_won: spec.won,
        played_at: (spec.playedAt ?? new Date()).toISOString(),
        ...(spec.groupSeries ? { group_series: spec.groupSeries } : {}),
        ...(spec.resigned ? { resigned: true } : {}),
      }),
    "game",
  );
  return id;
}

export interface Award {
  source: string;
  ref: string;
  amount: number;
}

/** Ending state: every coin_awards row of the player, sorted by source then ref. */
export async function awardsOf(userId: string): Promise<Award[]> {
  const rows = check(
    await db().from("coin_awards").select("source, ref, amount").eq("user_id", userId),
    "coin_awards",
  ) as Award[];
  return rows.sort((a, b) => a.source.localeCompare(b.source) || a.ref.localeCompare(b.ref));
}

/** Starting state: an award already in the player's ledger. */
export async function insertAward(userId: string, award: Award & { day: string }): Promise<void> {
  check(
    await db()
      .from("coin_awards")
      .insert({ user_id: userId, ...award }),
    "coin_awards",
  );
}
