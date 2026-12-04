/**
 * Starting-state builders and small actions for the database trust tests of
 * db/schema/02-games.sql, 03-ratings.sql and 08-franchise.sql (tests/db/games,
 * tests/db/ratings, tests/db/franchise).
 *
 * Rows made with `db.query` (outside `asCaller`) stay for the rest of the file,
 * so every builder takes or makes its own ids.
 */
import { randomUUID } from "node:crypto";
import type { PGlite, Transaction } from "@electric-sql/pglite";

type Db = PGlite | Transaction;

/** A finished game as the browser saves it, with any column overridden. */
export interface GameRow {
  user_id: string;
  mode?: string;
  category?: string;
  challenge_week?: string | null;
  user_avg_rating?: number;
  cpu_avg_rating?: number;
  series_result?: string;
  user_won?: boolean;
  played_at?: string;
  recap_source?: string | null;
  /** The games played, as saved ([] when left out). */
  series_log?: { game: number; user_score: number; cpu_score: number; user_win: boolean }[];
}

/** Inserts one game (as whoever `db` is running as) and returns its id. */
export async function insertGame(db: Db, row: GameRow): Promise<string> {
  const r = await db.query<{ id: string }>(
    `insert into public.games
       (user_id, mode, category, challenge_week, user_roster, cpu_roster, user_avg_rating, cpu_avg_rating,
        series_result, user_won, played_at, recap_source, series_log)
     values ($1, $2, $3, $4, '[]', '[]', $5, $6, $7, $8, coalesce($9::timestamptz, now()), $10, $11::jsonb)
     returning id`,
    [
      row.user_id,
      row.mode ?? "cpu",
      row.category ?? "modern-day",
      row.challenge_week ?? null,
      row.user_avg_rating ?? 80,
      row.cpu_avg_rating ?? 78,
      row.series_result ?? "4-2",
      row.user_won ?? true,
      row.played_at ?? null,
      row.recap_source ?? null,
      JSON.stringify(row.series_log ?? []),
    ],
  );
  return r.rows[0].id;
}

/**
 * `n` new players with one won "4-2" game each, in two statements (for limit
 * and cap tests, where a loop of single inserts would be slow). Needs owner
 * rights (auth.users): call inside asOwner. Returns the players' ids.
 */
export async function manyPlayersWithOneWin(
  tx: Transaction,
  n: number,
  game: { mode?: string; challenge_week?: string | null } = {},
): Promise<string[]> {
  const ids = (
    await tx.query<{ id: string }>(
      `insert into auth.users (id, email)
       select u, u || '@example.test' from (select gen_random_uuid() as u from generate_series(1, $1)) s
       returning id`,
      [n],
    )
  ).rows.map((r) => r.id);
  await tx.query(
    `insert into public.games (user_id, mode, category, challenge_week, user_roster, cpu_roster, user_avg_rating,
       cpu_avg_rating, series_result, user_won)
     select id, $2, 'modern-day', $3, '[]', '[]', 80, 78, '4-2', true from unnest($1::uuid[]) as id`,
    [ids, game.mode ?? "cpu", game.challenge_week ?? null],
  );
  return ids;
}

/** Inserts `wins` won and `losses` lost games for one player. */
export async function insertRecord(
  db: Db,
  userId: string,
  wins: number,
  losses: number,
  extra: Omit<GameRow, "user_id" | "user_won"> = {},
): Promise<void> {
  for (let i = 0; i < wins; i++) await insertGame(db, { ...extra, user_id: userId, user_won: true });
  for (let i = 0; i < losses; i++)
    await insertGame(db, { ...extra, user_id: userId, user_won: false, series_result: extra.series_result ?? "4-1" });
}

/**
 * Runs one statement inside a savepoint, so a refusal doesn't abort the
 * caller's transaction and the test can go on to read the ending state.
 * Resolves to the error message, or null when the statement went through.
 */
export async function attempt(tx: Transaction, sql: string, params: unknown[] = []): Promise<string | null> {
  await tx.exec("savepoint attempt");
  try {
    await tx.query(sql, params);
    await tx.exec("release savepoint attempt");
    return null;
  } catch (e) {
    await tx.exec("rollback to savepoint attempt");
    return e instanceof Error ? e.message : String(e);
  }
}

/**
 * Runs `fn` as the database owner inside a caller's transaction (no row-level
 * security, no grants needed), then switches back to the caller's role. For
 * building starting state that rolls back with the test, or reading the ending
 * state whatever the caller may see.
 */
export async function asOwner<T>(tx: Transaction, fn: () => Promise<T>): Promise<T> {
  const role = (await tx.query<{ r: string }>("select current_user as r")).rows[0].r;
  await tx.exec("reset role");
  try {
    return await fn();
  } finally {
    await tx.exec(`set local role ${role}`);
  }
}

/** Reads rows as the database owner (see asOwner). */
export async function readAsOwner<T>(tx: Transaction, sql: string, params: unknown[] = []): Promise<T[]> {
  return asOwner(tx, async () => (await tx.query<T>(sql, params)).rows);
}

/** The error a statement raises, or null (outside any transaction). */
export async function errorOf(db: Db, sql: string, params: unknown[] = []): Promise<string | null> {
  try {
    await db.query(sql, params);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

/** Whether each browser role may execute `signature` (e.g. `public.bump_rating(uuid, text, integer, boolean)`). */
export async function executeGrants(db: Db, signature: string): Promise<{ anon: boolean; authenticated: boolean }> {
  const r = await db.query<{ anon: boolean; authenticated: boolean }>(
    `select has_function_privilege('anon', $1, 'execute') as anon,
            has_function_privilege('authenticated', $1, 'execute') as authenticated`,
    [signature],
  );
  return r.rows[0];
}

/** A month id no other test uses ("t-<uuid>"): franchise rows are keyed by month. */
export const ownMonth = (): string => `t-${randomUUID()}`;

/** A CPU ratings row for a mode only this test uses. Returns the mode. */
export async function cpuLevel(db: Db, tier: string, rating: number, wins = 0, losses = 0): Promise<string> {
  const mode = `m-${randomUUID()}`;
  await db.query("insert into public.cpu_ratings (mode, tier, rating, wins, losses) values ($1, $2, $3, $4, $5)", [
    mode,
    tier,
    rating,
    wins,
    losses,
  ]);
  return mode;
}

/** An open lot on `month`'s board in `slot`. Returns its id. */
export async function openLot(db: Db, month: string, slot: number, playerId = 1): Promise<string> {
  const r = await db.query<{ id: string }>(
    `insert into public.franchise_lots (month, slot, tier, player_id, start_price)
     values ($1, $2, 'starter', $3, 12) returning id`,
    [month, slot, playerId],
  );
  return r.rows[0].id;
}
