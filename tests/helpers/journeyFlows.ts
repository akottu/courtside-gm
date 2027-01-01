/**
 * Builders for the coin, profile and seasonal journeys (tests/e2e/journeys/
 * shop, profile, seasonal, challenge): a signed-in player with a starting
 * state set through the local stack's `admin` client, and reads of what the
 * header and the database show. Every row made here belongs to the test that
 * asked for it.
 */
import assert from "node:assert/strict";
import type { Browser } from "playwright";
import { franchiseMonth, franchisePlayers, type LotTier } from "@/domain/modes/franchise";
import { ACHIEVEMENTS } from "@/domain/progression/achievements";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { drawPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { DEFAULT_POOL } from "@/domain/types";
import { appUrl, signedInPage, type JourneyPage } from "./journey";
import { playerId, savedGameOf, setProfile, settledName, uniqueAccountName } from "./journeyPages";
import { useLocalStack } from "./localSupabase";
import { insertLot } from "./economyApi";
import { baseRow } from "./savedGame";

const admin = () => useLocalStack().admin;

function must<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data as T;
}

export interface Player {
  jp: JourneyPage;
  id: string;
  /** The GM name the app gave them on their first load. */
  name: string;
}

/**
 * Starting state: a new signed-in player whose first-load name write has
 * settled, with these profile columns set (coins, purchased_pools, …) and
 * `wins` saved wins against the CPU. The page is reloaded on `path` so it
 * reads that state.
 */
export async function playerWith(
  browser: Browser,
  { profile = {}, wins = 0, path = "/" }: { profile?: Record<string, unknown>; wins?: number; path?: string } = {},
): Promise<Player> {
  const jp = await signedInPage(browser, uniqueAccountName());
  const id = playerId(jp);
  const name = await settledName(id);
  if (Object.keys(profile).length > 0) await setProfile(id, profile);
  for (let i = 0; i < wins; i++) await savedGameOf(id);
  // Every achievement counts as already shown on this device, on every load:
  // saved wins would otherwise open a full-screen "unlocked…" toast over the page.
  await jp.context.addInitScript(([key, ids]) => localStorage.setItem(key, JSON.stringify(ids)), [
    `cgm-achievements-seen:${id}`,
    ACHIEVEMENTS.map((a) => a.id),
  ] as const);
  await jp.page.goto(appUrl(path));
  await jp.page.getByRole("button", { name: "Account menu" }).waitFor();
  return { jp, id, name };
}

/** Ending state: these columns of a profile, as stored (null once it's gone). */
export async function profileRow<T = Record<string, unknown>>(id: string, columns: string): Promise<T | null> {
  return must(await admin().from("profiles").select(columns).eq("id", id).maybeSingle(), "profile") as T | null;
}

/** The header's coin balance, once it shows `expected` (fails after `timeout` ms with what it shows instead). */
export async function headerCoinsShow(jp: JourneyPage, expected: number, timeout = 10_000): Promise<void> {
  const link = jp.page.locator('header a[title="Coins"]');
  const deadline = Date.now() + timeout;
  let shown = "";
  while (Date.now() < deadline) {
    shown = ((await link.textContent().catch(() => "")) ?? "").trim();
    if (shown === expected.toLocaleString("en-US")) return;
    await jp.page.waitForTimeout(250);
  }
  assert.fail(`the header shows ${shown || "no"} coins, expected ${expected.toLocaleString("en-US")}`);
}

/** Waits until `read` returns something `done` accepts (the database catches up with the page). */
export async function eventually<T>(read: () => Promise<T>, done: (v: T) => boolean, what: string): Promise<T> {
  let last: T | undefined;
  for (let i = 0; i < 50; i++) {
    last = await read();
    if (done(last)) return last;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`${what}: still ${JSON.stringify(last)}`);
}

// ── Saved games ───────────────────────────────────────────────────────────────

export interface GameRow {
  id: string;
  category: string;
  challenge_week: string | null;
  user_won: boolean;
  series_result: string;
  user_avg_rating: number;
  /** The final team score (chemistry in), as the results screen and the daily board show it; null on older games. */
  user_final_rating: number | null;
}

/** Ending state: every game the player has saved. */
export async function gamesOf(id: string): Promise<GameRow[]> {
  return must(
    await admin()
      .from("games")
      .select("id, category, challenge_week, user_won, series_result, user_avg_rating, user_final_rating")
      .eq("user_id", id),
    "games",
  ) as GameRow[];
}

/** Today's Daily Draft as the app works it out (Eastern day): its theme id, name and URL date. */
export function todaysDaily(): { themeId: string; themeName: string; date: string } {
  const d = dailyTheme();
  return { themeId: d.theme.id, themeName: d.theme.name, date: d.dateLabel };
}

// ── Franchise of the Month ────────────────────────────────────────────────────

/** This month's open lots' player ids (the shared board, read only). */
async function playersOnBoard(month: string): Promise<Set<number>> {
  const rows = must(
    await admin()
      .from("franchise_lots")
      .select("player_id")
      .eq("month", month)
      .is("claimed_by", null)
      .is("dropped_at", null),
    "lots",
  ) as { player_id: number }[];
  return new Set(rows.map((r) => r.player_id));
}

/**
 * Starting state: a lot on this month's real board (the app reads the real
 * clock), in a spot of its own far past the board's, for a player who isn't
 * on the board already, so the page shows exactly one card with his name.
 * `pick` chooses among the franchise players, best first. Remember the lot in
 * `lots` and drop it afterwards (`dropOwnLots`).
 */
export async function lotOnBoard(
  lots: string[],
  {
    pick,
    startPrice,
    tier = "star",
  }: {
    pick: (players: ReturnType<typeof franchisePlayers>) => ReturnType<typeof franchisePlayers>;
    startPrice: number;
    tier?: LotTier;
  },
): Promise<{ lotId: string; month: string; player: ReturnType<typeof franchisePlayers>[number] }> {
  const month = franchiseMonth();
  const taken = await playersOnBoard(month);
  const candidates = pick([...franchisePlayers()].sort((a, b) => b.rating - a.rating)).filter((p) => !taken.has(p.id));
  assert.ok(candidates.length > 0, "a franchise player who isn't on this month's board");
  // A random one of the candidates, so files running side by side don't list the same player.
  const player = candidates[Math.floor(Math.random() * Math.min(candidates.length, 20))];
  const lotId = await insertLot({ month, playerId: player.id, startPrice, listedAt: new Date(), tier }, lots);
  return { lotId, month, player };
}

// ── Challenges ────────────────────────────────────────────────────────────────

/**
 * Starting state: a "beat my lineup" challenge made by `creatorId` from a real
 * 10-player Modern Day draft pool (drawn with a fixed seed), not yet taken: a
 * 4-1 win with a 71.5 team rating. Returns its id.
 */
export async function lineupChallengeBy(creatorId: string, creatorName: string): Promise<string> {
  const pool = withSeed("journey-challenge", () => drawPool(DEFAULT_POOL));
  const row = baseRow();
  const data = must(
    await admin()
      .from("challenges")
      .insert({
        creator_id: creatorId,
        creator_name: creatorName,
        category: DEFAULT_POOL,
        pool: pool.map((p) => p.id),
        creator_roster: row.user_roster,
        creator_series: { winner: "user", userWins: 4, cpuWins: 1 },
        creator_team_rating: 71.5,
      })
      .select("id")
      .single(),
    "challenges",
  ) as { id: string };
  return data.id;
}

export interface ChallengeRow {
  id: string;
  creator_id: string | null;
  creator_name: string;
  pool: number[];
  creator_series: { winner: string; userWins: number; cpuWins: number };
}

/** Ending state: the challenges a player made. */
export async function challengesBy(creatorId: string): Promise<ChallengeRow[]> {
  return must(
    await admin()
      .from("challenges")
      .select("id, creator_id, creator_name, pool, creator_series")
      .eq("creator_id", creatorId),
    "challenges",
  ) as ChallengeRow[];
}

/** Ending state: the challenges made under a name (a guest's have no account to find them by). */
export async function challengesNamed(name: string): Promise<ChallengeRow[]> {
  return must(
    await admin()
      .from("challenges")
      .select("id, creator_id, creator_name, pool, creator_series")
      .eq("creator_name", name),
    "challenges",
  ) as ChallengeRow[];
}

export interface AttemptRow {
  user_id: string | null;
  name: string;
  series: { winner: string; userWins: number; cpuWins: number };
}

/** Ending state: every try at a challenge, oldest first. */
export async function attemptsAt(challengeId: string): Promise<AttemptRow[]> {
  return must(
    await admin()
      .from("challenge_attempts")
      .select("user_id, name, series")
      .eq("challenge_id", challengeId)
      .order("created_at"),
    "tries",
  ) as AttemptRow[];
}
