import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  nearestPuzzle,
  parsePuzzleId,
  poolPuzzleId,
  PUZZLE_K,
  puzzlePlayers,
  puzzleRatingChange,
  puzzleResult,
  puzzleStartRating,
  offeredPuzzleNumber,
  cpuPuzzlePicks,
  type PuzzleRef,
  type PuzzleResult,
} from "@/domain/modes/perfectPuzzles";
import { bestTeam, costOf, PERFECT_BUDGET, PERFECT_ROSTER, perfectScore } from "@/domain/modes/perfectTeam";
import { normalizeDifficulty, type CpuDifficulty } from "@/domain/cpu/cpu";
import { viablePools } from "@/domain/players/randomPool";
import { currentDay } from "@/domain/progression/missions";
import { kFor, RATING_START } from "@/domain/pvp/rating";
import { HttpError } from "./apiServer";
import { rewardPuzzle } from "./rewards";
import { isDailyPuzzleId } from "@/domain/modes/puzzleIds";

export const PUZZLE_FORMAT = "perfect-team";
/** How many puzzles the next-puzzle pick chooses among. */
const CANDIDATES = 16;
/** How far from your own rating the next puzzle aims, either way, so it isn't always the same kind. */
const AIM_SPREAD = 150;

function refFor(id: string): PuzzleRef {
  const ref = parsePuzzleId(id, viablePools(), currentDay());
  if (!ref) throw new HttpError(400, "That isn't a puzzle.");
  return ref;
}

/**
 * The player's puzzle rating and how many rated puzzles they've played: wins,
 * losses and draws. The ratings row keeps only wins and losses, so draws are
 * counted from their rated attempts (Perfect Team puzzle ids have a "~").
 */
async function solverRating(db: SupabaseClient, userId: string): Promise<{ rating: number; games: number }> {
  const [row, drawn] = await Promise.all([
    db.from("ratings").select("rating, wins, losses").eq("user_id", userId).eq("format", PUZZLE_FORMAT).maybeSingle(),
    db
      .from("puzzle_attempts")
      .select("puzzle_id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("result", 0.5)
      .like("puzzle_id", "%~%"),
  ]);
  if (row.error) throw new Error(`ratings: ${row.error.message}`);
  if (drawn.error) throw new Error(`puzzle_attempts: ${drawn.error.message}`);
  if (!row.data) return { rating: RATING_START, games: 0 };
  const { rating, wins, losses } = row.data as { rating: number; wins: number; losses: number };
  return { rating, games: wins + losses + (drawn.count ?? 0) };
}

/** Stored ratings for these puzzles; the ones never offered get their start rating, stored now. */
async function puzzleRatings(db: SupabaseClient, refs: PuzzleRef[]): Promise<Map<string, number>> {
  const ids = refs.map((r) => r.id);
  const { data, error } = await db.from("puzzle_ratings").select("puzzle_id, rating").in("puzzle_id", ids);
  if (error) throw new Error(`puzzle_ratings: ${error.message}`);
  const out = new Map<string, number>((data ?? []).map((r) => [r.puzzle_id as string, r.rating as number]));
  const fresh = refs
    .filter((r) => !out.has(r.id))
    .map((r) => ({ puzzle_id: r.id, rating: puzzleStartRating(puzzlePlayers(r), r.category, r.id) }));
  if (fresh.length > 0) {
    for (const f of fresh) out.set(f.puzzle_id, f.rating);
    const { error: insertError } = await db
      .from("puzzle_ratings")
      .upsert(fresh, { onConflict: "puzzle_id", ignoreDuplicates: true });
    if (insertError) throw new Error(`puzzle_ratings: ${insertError.message}`);
  }
  return out;
}

/**
 * The next rated puzzle for this player: of a random handful they haven't
 * played, the one rated nearest them.
 */
export async function nextPuzzle(db: SupabaseClient, userId: string): Promise<{ id: string; rating: number }> {
  const pools = viablePools();
  const today = currentDay();
  const { rating } = await solverRating(db, userId);
  const candidates: PuzzleRef[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < CANDIDATES * 3 && candidates.length < CANDIDATES; i++) {
    // Server-side choice of which puzzle to offer: not game randomness, so plain Math.random.
    // Only puzzles on the current board (offeredPuzzleNumber): the older ones stay playable by link.
    const id = poolPuzzleId(pools[Math.floor(Math.random() * pools.length)], offeredPuzzleNumber(Math.random()));
    if (seen.has(id)) continue;
    seen.add(id);
    candidates.push(parsePuzzleId(id, pools, today)!);
  }
  const { data: played, error } = await db
    .from("puzzle_attempts")
    .select("puzzle_id")
    .eq("user_id", userId)
    .in(
      "puzzle_id",
      candidates.map((c) => c.id),
    );
  if (error) throw new Error(`puzzle_attempts: ${error.message}`);
  const done = new Set((played ?? []).map((p) => p.puzzle_id as string));
  const open = candidates.filter((c) => !done.has(c.id));
  const ratings = await puzzleRatings(db, open.length > 0 ? open : candidates);
  const aim = rating + (Math.random() * 2 - 1) * AIM_SPREAD;
  const pick = nearestPuzzle(
    Array.from(ratings.entries()).map(([id, r]) => ({ id, rating: r })),
    aim,
  );
  if (!pick) throw new HttpError(503, "No puzzles right now.");
  return pick;
}

export interface AttemptOutcome {
  rated: boolean;
  score: number;
  best: number;
  result: PuzzleResult;
  rating: number;
  change: number;
  puzzleRating: number;
  /** Coins the first try at the day's puzzle earned. */
  coins?: number;
}

/**
 * Scores a player's five for a puzzle, on the server: the picks must be five
 * different players from the puzzle within the budget. The first attempt at
 * a puzzle is rated; later ones are scored only.
 */
export async function attemptPuzzle(
  db: SupabaseClient,
  userId: string,
  puzzleId: string,
  pickIds: number[],
): Promise<AttemptOutcome> {
  const ref = refFor(puzzleId);
  const priced = puzzlePlayers(ref);
  const picks = pickIds.map((id) => priced.find((p) => p.player.id === id));
  if (
    picks.length !== PERFECT_ROSTER ||
    new Set(pickIds).size !== PERFECT_ROSTER ||
    picks.some((p) => !p) ||
    costOf(picks as NonNullable<(typeof picks)[number]>[]) > PERFECT_BUDGET
  )
    throw new HttpError(400, "That team isn't five of this puzzle's players within the budget.");
  const team = picks as NonNullable<(typeof picks)[number]>[];
  const score = perfectScore(team, ref.category);
  const best = bestTeam(priced, ref.category).score;
  const result = puzzleResult(score, best);

  const [{ rating, games }, ratings] = await Promise.all([solverRating(db, userId), puzzleRatings(db, [ref])]);
  const puzzleBefore = ratings.get(ref.id)!;
  const change = puzzleRatingChange(rating, puzzleBefore, result, kFor(games));
  const puzzleChange = -puzzleRatingChange(rating, puzzleBefore, result, PUZZLE_K);

  const { data: rated, error } = await db.rpc("record_puzzle_attempt", {
    p_user: userId,
    p_puzzle: ref.id,
    p_picks: pickIds,
    p_score: score,
    p_result: result,
    p_rating_before: rating,
    p_change: change,
    p_puzzle_start: puzzleBefore,
    p_puzzle_before: puzzleBefore,
    p_puzzle_change: puzzleChange,
  });
  if (error) throw new Error(`record_puzzle_attempt: ${error.message}`);
  // The day's puzzle pays coins like the other daily puzzles; the pool puzzles are practice.
  const coins = rated && isDailyPuzzleId(ref.id) ? await rewardPuzzle(db, userId, `perfect-team:${ref.id}`, result) : 0;
  return rated
    ? { rated: true, score, best, result, rating: rating + change, change, puzzleRating: puzzleBefore, coins }
    : { rated: false, score, best, result, rating, change: 0, puzzleRating: puzzleBefore };
}

/**
 * A bot plays the next rated puzzle for it, as its CPU level would (misjudging
 * players by that level's eye): so puzzle ratings keep settling between people.
 */
export async function botPlayPuzzle(db: SupabaseClient, botId: string, skill: CpuDifficulty): Promise<string> {
  const { id } = await nextPuzzle(db, botId);
  const ref = refFor(id);
  const picks = cpuPuzzlePicks(puzzlePlayers(ref), ref.category, normalizeDifficulty(skill), `bot:${botId}:${id}`);
  const out = await attemptPuzzle(
    db,
    botId,
    id,
    picks.map((p) => p.player.id),
  );
  const word = out.result === 1 ? "solved" : out.result === 0.5 ? "drew" : "missed";
  return `${word} puzzle ${id} (${out.puzzleRating})`;
}
