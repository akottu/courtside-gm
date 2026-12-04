/**
 * Starting states and reads for the database tests of the puzzle tables in
 * db/schema/03-ratings.sql (puzzle_ratings, puzzle_attempts, higher_lower_runs,
 * record_puzzle_attempt()): tests/db/ratings.
 *
 * Rows made with `db.query` (outside `asCaller`) stay for the rest of the file,
 * so every builder makes its own ids.
 */
import { randomUUID } from "node:crypto";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { readAsOwner } from "./gamesRatingsFranchise";

type Db = PGlite | Transaction;

/** A puzzle id no other test uses (pool-puzzle shaped: '<pool>~<n>'). */
export const ownPuzzle = (): string => `t-${randomUUID()}~1`;

/** Starting state: a stored puzzle rating row (as the server leaves it). Returns the puzzle id. */
export async function ratedPuzzle(db: Db, rating = 1200, plays = 0): Promise<string> {
  const id = ownPuzzle();
  await db.query("insert into public.puzzle_ratings (puzzle_id, rating, plays) values ($1, $2, $3)", [
    id,
    rating,
    plays,
  ]);
  return id;
}

/** Starting state: a stored attempt (as record_puzzle_attempt leaves it). */
export async function storedAttempt(db: Db, userId: string, puzzleId: string): Promise<void> {
  await db.query(
    `insert into public.puzzle_attempts
       (user_id, puzzle_id, picks, score, result, rating_before, rating_change, puzzle_rating_before)
     values ($1, $2, '{1,2,3,4,5}', 80.5, 1, 1000, 16, 1200)`,
    [userId, puzzleId],
  );
}

/** Starting state: a finished Higher or Lower run. Returns its id. */
export async function storedRun(
  db: Db,
  userId: string,
  run: { daily?: boolean; day?: string; streak?: number } = {},
): Promise<string> {
  const r = await db.query<{ id: string }>(
    "insert into public.higher_lower_runs (user_id, daily, day, seed, streak) values ($1, $2, $3, $4, $5) returning id",
    [userId, run.daily ?? true, run.day ?? "2026-12-03", "hl-2026-12-03", run.streak ?? 5],
  );
  return String(r.rows[0].id);
}

export interface PuzzleRow {
  rating: number;
  plays: number;
  wins: number;
  draws: number;
  losses: number;
}
/** Ending state: a puzzle's rating row, read as the owner (null if it has none). */
export async function puzzleRow(tx: Transaction, puzzleId: string): Promise<PuzzleRow | null> {
  const rows = await readAsOwner<PuzzleRow>(
    tx,
    "select rating, plays, wins, draws, losses from public.puzzle_ratings where puzzle_id = $1",
    [puzzleId],
  );
  return rows[0] ?? null;
}

/** Ending state: a player's 'perfect-team' rating row, read as the owner (null if none). */
export async function solverRow(
  tx: Transaction,
  userId: string,
): Promise<{ rating: number; wins: number; losses: number } | null> {
  const rows = await readAsOwner<{ rating: number; wins: number; losses: number }>(
    tx,
    "select rating, wins, losses from public.ratings where user_id = $1 and format = 'perfect-team'",
    [userId],
  );
  return rows[0] ?? null;
}

/** Ending state: a player's stored attempts, read as the owner. */
export const attemptsOf = (tx: Transaction, userId: string) =>
  readAsOwner<{ puzzle_id: string; picks: number[]; result: number; rating_change: number }>(
    tx,
    "select puzzle_id, picks, result, rating_change from public.puzzle_attempts where user_id = $1 order by puzzle_id",
    [userId],
  );
