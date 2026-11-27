/**
 * Rated games against the CPU (server only).
 *
 * A game against a CPU level counts toward your rating in that mode, the
 * same rating head-to-head games move, and it's still marked as a CPU game.
 * Each CPU level has its own rating in each mode (cpu_ratings), starting at
 * its target (Rookie 300 … Legend 2100) and moving with its results: beat a
 * Legend and it drops a lot; it has to win many games to earn that back.
 *
 * Not rated: the Daily Draft and the weekly challenge (the same CPU and pool
 * for everyone, played again and again), and runs (Gauntlet, Playoff Run,
 * Career), which have their own ratings or none.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { CPU_TIER_IDS, normalizeDifficulty, type CpuDifficulty, type CpuTier } from "./cpu";
import { dailyTheme } from "./dailyThemes";
import { DEFICIT_ELO_PER_DOLLAR } from "./modes";
import { CPU_K, CPU_START_RATINGS, RATING_START, kFor, ratingChange } from "./rating";

/** Game-row mode → the rating it moves. Standard CPU games are saved as "cpu". */
const RATED: Record<string, string> = {
  cpu: "standard",
  standard: "standard",
  blacktop: "blacktop",
  "full-gm": "full-gm",
  deficit: "deficit",
  mystery: "mystery",
  nomination: "nomination",
  "sunk-cost": "sunk-cost",
  xfactor: "xfactor",
  "second-price": "second-price",
  "sealed-list": "sealed-list",
  "package-deal": "package-deal",
  "falling-price": "falling-price",
  downhill: "downhill",
};

export interface CpuRatingResult {
  /** The rating (mode) it moved. */
  format: string;
  tier: CpuTier;
  before: number;
  after: number;
  change: number;
  /** The CPU level's rating going in. */
  cpuRating: number;
}

interface GameRow {
  id: string;
  mode?: string | null;
  category?: string | null;
  challenge_week?: string | null;
  user_won?: boolean | null;
  played_at: string;
  start_budget?: number | null;
}

/** Which rating this game moves, or null when it isn't rated. */
export function ratedFormat(game: Pick<GameRow, "mode" | "category" | "challenge_week" | "played_at">): string | null {
  const format = RATED[game.mode ?? "cpu"];
  if (!format) return null;
  if (game.challenge_week) return null;
  if (format === "standard" && game.category === dailyTheme(new Date(game.played_at)).theme.id) return null;
  return format;
}

/**
 * Rates one CPU game, once (the game row is claimed first, so a second call
 * returns what the first one wrote). Returns null when the game isn't rated
 * or the database doesn't have supabase/rating-scale.sql yet.
 */
export async function rateCpuGame(
  db: SupabaseClient,
  userId: string,
  gameId: string,
  difficulty: string | undefined,
  /** moveCpu false: only the player's rating moves (bots, and old games rated after the fact). */
  { moveCpu = true }: { moveCpu?: boolean } = {},
): Promise<CpuRatingResult | null> {
  if (!difficulty || !(CPU_TIER_IDS as readonly string[]).concat(["easy", "medium", "hard"]).includes(difficulty)) {
    return null;
  }
  const tier = normalizeDifficulty(difficulty as CpuDifficulty) as CpuTier;
  const { data: game, error } = await db
    .from("games")
    .select(
      "id, user_id, mode, category, challenge_week, user_won, played_at, start_budget, cpu_tier, rating_change, rating_after, cpu_rating",
    )
    .eq("id", gameId)
    .maybeSingle();
  if (error || !game || game.user_id !== userId) return null;
  const format = ratedFormat(game as GameRow);
  if (!format) return null;

  // Already rated: show what it did.
  if (game.rating_change !== null && game.rating_change !== undefined) {
    return {
      format,
      tier: (game.cpu_tier as CpuTier) ?? tier,
      before: (game.rating_after as number) - (game.rating_change as number),
      after: game.rating_after as number,
      change: game.rating_change as number,
      cpuRating: (game.cpu_rating as number) ?? CPU_START_RATINGS[tier],
    };
  }

  // Claim the game: only one request gets to rate it.
  const { data: claimed } = await db
    .from("games")
    .update({ cpu_tier: tier })
    .eq("id", gameId)
    .is("cpu_tier", null)
    .is("rating_change", null)
    .select("id");
  if (!claimed || claimed.length !== 1) return null;

  const [{ data: mine }, { data: cpu }] = await Promise.all([
    db.from("ratings").select("rating, wins, losses").eq("user_id", userId).eq("format", format).maybeSingle(),
    db.from("cpu_ratings").select("rating").eq("mode", format).eq("tier", tier).maybeSingle(),
  ]);
  const before = (mine?.rating as number | undefined) ?? RATING_START;
  const played = ((mine?.wins as number | undefined) ?? 0) + ((mine?.losses as number | undefined) ?? 0);
  const cpuRating = (cpu?.rating as number | undefined) ?? CPU_START_RATINGS[tier];
  const won = game.user_won === true;

  // Deficit: start_budget is $25 plus your edge over the CPU, so this is your
  // gap in dollars (below 0 when you started short). The short side counts as
  // weaker by every dollar (head-to-head does the same): its wins pay more.
  const short = format === "deficit" && typeof game.start_budget === "number" ? game.start_budget - 25 : 0;
  const handicap = short * DEFICIT_ELO_PER_DOLLAR;

  const change = ratingChange(before, cpuRating, won, kFor(played), handicap);
  const cpuChange = ratingChange(cpuRating, before, !won, CPU_K, -handicap);

  const { data: after, error: bumpError } = await db.rpc("bump_rating", {
    p_user: userId,
    p_format: format,
    p_change: change,
    p_won: won,
  });
  if (bumpError) {
    console.warn("[cpu rating] couldn't update the rating (run supabase/rating-scale.sql):", bumpError.message);
    await db.from("games").update({ cpu_tier: null }).eq("id", gameId);
    return null;
  }
  if (moveCpu) await db.rpc("bump_cpu_rating", { p_mode: format, p_tier: tier, p_change: cpuChange, p_won: !won });
  const ratingAfter = typeof after === "number" ? after : before + change;
  await db
    .from("games")
    .update({ rating_change: change, rating_after: ratingAfter, cpu_rating: cpuRating })
    .eq("id", gameId);
  return { format, tier, before: ratingAfter - change, after: ratingAfter, change, cpuRating };
}

/** The alternative modes' game rows that count toward a rating (Standard is left as it was). */
const ALT_RATED_MODES = Object.keys(RATED).filter((m) => m !== "cpu" && m !== "standard");

/**
 * Games in the alternative modes saved before they were rated (or by bots)
 * get rated after the fact, oldest first, so every game played shows up in
 * the mode's rating standings. The CPU level wasn't recorded back then, so
 * they count as against a Starter (every mode's default), and they don't move
 * the CPU's own rating. Only games over an hour old, so a game that was just
 * saved is left for its own results screen to rate.
 */
export async function rateOldGames(db: SupabaseClient, limit = 40): Promise<string[]> {
  const { data, error } = await db
    .from("games")
    .select("id, user_id")
    .in("mode", ALT_RATED_MODES)
    .is("challenge_week", null)
    .is("cpu_tier", null)
    .is("rating_change", null)
    .lt("played_at", new Date(Date.now() - 60 * 60 * 1000).toISOString())
    .order("played_at", { ascending: true })
    .limit(limit);
  if (error) return [`old games: ${error.message}`];
  let rated = 0;
  for (const g of (data ?? []) as { id: string; user_id: string }[]) {
    if (await rateCpuGame(db, g.user_id, g.id, "starter", { moveCpu: false })) rated++;
  }
  return rated > 0 ? [`rated ${rated} older games`] : [];
}
