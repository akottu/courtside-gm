/**
 * Starting states and ending-state reads for the puzzle journeys
 * (tests/e2e/journeys/puzzles/): Perfect Team puzzles and Higher or Lower runs,
 * through the local stack's `admin` client. Every row made here belongs to the
 * test that asked for it.
 */
import { parsePuzzleId, puzzlePlayers, puzzleStartRating, type PuzzleRef } from "@/domain/modes/perfectPuzzles";
import { bestTeam, type PricedPlayer } from "@/domain/modes/perfectTeam";
import { dailyRunSeed } from "@/domain/modes/higherLower";
import { viablePools } from "@/domain/players/randomPool";
import { currentDay } from "@/domain/progression/missions";
import { useLocalStack } from "./localSupabase";
import type { JourneyPage } from "./journey";

const admin = () => useLocalStack().admin;

function must<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data as T;
}

export interface Puzzle {
  ref: PuzzleRef;
  priced: PricedPlayer[];
  best: PricedPlayer[];
  /** The rating it gets when first offered or played. */
  start: number;
}

/**
 * Starting state: a day's puzzle ("d~<date>") from a random past date that has
 * no rating row yet (nobody has played it), so it's this test's own.
 */
export async function freshDayPuzzle(): Promise<Puzzle> {
  for (let i = 0; i < 20; i++) {
    const day = new Date(Date.UTC(1900, 0, 1) + Math.floor(Math.random() * 45_000) * 86_400_000);
    const ref = parsePuzzleId(`d~${day.toISOString().slice(0, 10)}`, viablePools(), currentDay())!;
    if (must(await admin().from("puzzle_ratings").select("puzzle_id").eq("puzzle_id", ref.id), "puzzle_ratings").length)
      continue;
    const priced = puzzlePlayers(ref);
    return {
      ref,
      priced,
      best: bestTeam(priced, ref.category).picks,
      start: puzzleStartRating(priced, ref.category, ref.id),
    };
  }
  throw new Error("no unplayed puzzle date found");
}

/** The cheapest five: within the budget, and well short of the best team. */
export const cheapestFive = (pz: Puzzle) => [...pz.priced].sort((a, b) => a.price - b.price).slice(0, 5);

/** Picks these players on the Perfect Team board (each by its place in the list) and locks the team in. */
export async function lockIn(jp: JourneyPage, pz: Puzzle, five: PricedPlayer[]): Promise<void> {
  const cards = jp.page.locator("button[aria-pressed]");
  await cards.first().waitFor();
  for (const p of five) await cards.nth(pz.priced.indexOf(p)).click();
  await jp.page.getByRole("button", { name: "Lock in my team" }).click();
}

/** Starting state: the player has already had their rated try at this puzzle. */
export async function attemptedBefore(userId: string, pz: Puzzle): Promise<void> {
  must(
    await admin()
      .from("puzzle_attempts")
      .insert({
        user_id: userId,
        puzzle_id: pz.ref.id,
        picks: cheapestFive(pz).map((p) => p.player.id),
        score: 60,
        result: 0,
        rating_before: 1000,
        rating_change: -20,
        puzzle_rating_before: pz.start,
      })
      .select("user_id"),
    "puzzle_attempts",
  );
  must(
    await admin()
      .from("ratings")
      .insert({ user_id: userId, format: "perfect-team", rating: 980, wins: 0, losses: 1 })
      .select("user_id"),
    "ratings",
  );
}

export interface PuzzleState {
  attempts: { picks: number[]; result: number }[];
  rating: { rating: number; wins: number; losses: number } | null;
  puzzle: { rating: number; plays: number } | null;
}

/** Ending state: the player's attempts at the puzzle, their puzzle rating, and the puzzle's row. */
export async function puzzleState(userId: string | null, puzzleId: string): Promise<PuzzleState> {
  const id = userId ?? "00000000-0000-0000-0000-000000000000";
  const [attempts, rating, puzzle] = await Promise.all([
    admin().from("puzzle_attempts").select("picks, result").eq("user_id", id).eq("puzzle_id", puzzleId),
    admin().from("ratings").select("rating, wins, losses").eq("user_id", id).eq("format", "perfect-team"),
    admin().from("puzzle_ratings").select("rating, plays").eq("puzzle_id", puzzleId),
  ]);
  return {
    attempts: must(attempts, "puzzle_attempts") as PuzzleState["attempts"],
    rating: (must(rating, "ratings") as NonNullable<PuzzleState["rating"]>[])[0] ?? null,
    puzzle: (must(puzzle, "puzzle_ratings") as NonNullable<PuzzleState["puzzle"]>[])[0] ?? null,
  };
}

/** Ending state: a player's Higher or Lower runs, oldest first. */
export async function runsOf(userId: string): Promise<{ daily: boolean; day: string; seed: string; streak: number }[]> {
  return must(
    await admin().from("higher_lower_runs").select("daily, day, seed, streak").eq("user_id", userId).order("id"),
    "higher_lower_runs",
  ) as { daily: boolean; day: string; seed: string; streak: number }[];
}

/** Starting state: a stored run of today's daily (as the server leaves it). */
export async function playedTodayOnBoard(userId: string, streak: number): Promise<void> {
  const day = currentDay();
  must(
    await admin()
      .from("higher_lower_runs")
      .insert({ user_id: userId, daily: true, day, seed: dailyRunSeed(day), streak })
      .select("id"),
    "higher_lower_runs",
  );
}
