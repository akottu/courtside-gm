/**
 * get_my_puzzle_day(p_day) (db/schema/03-ratings.sql): the caller's own tries
 * at a day's four puzzles, so "done today" follows the account across
 * devices. Only the caller's rows, only that day's (Perfect Team's day puzzle,
 * Higher or Lower's day run), with the picks or moves that replay its recap;
 * visitors can't call it.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { asOwner, attempt } from "../../helpers/dbTrust/gamesRatingsFranchise";

describe("ratings/myPuzzleDay", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  /** All four puzzles played by `id` on `day`. */
  const playedAll = (tx: Transaction, id: string, day: string) =>
    asOwner(tx, async () => {
      await tx.query(
        `insert into public.puzzle_attempts
           (user_id, puzzle_id, picks, score, result, rating_before, rating_change, puzzle_rating_before)
         values ($1, $2, '{1}', 86.5, 1, 1000, 10, 1000)`,
        [id, `d~${day}`],
      );
      await tx.query(
        `insert into public.higher_lower_runs (user_id, daily, day, seed, streak) values ($1, true, $2, 'hl', 7)`,
        [id, day],
      );
      await tx.query(
        `insert into public.beat_number_results (day, user_id, picks, cost, won, series_result, par)
         values ($1, $2, '{1}', 31, true, '4-2', 34)`,
        [day, id],
      );
      await tx.query(
        `insert into public.rescue_job_results (day, user_id, moves, won, series_result, team_score, cpu_score)
         values ($1, $2, '{1}', false, '4-1', 88, 90)`,
        [day, id],
      );
    });

  const mine = async (tx: Transaction, day: string) =>
    (
      await tx.query<{ format: string; result: Record<string, unknown> }>(
        "select * from public.get_my_puzzle_day($1) order by format",
        [day],
      )
    ).rows;

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a player who played all four today gets each one's result, with the picks or moves to replay it", async () => {
    const me = await newPlayer(db);
    const day = `t-${randomUUID()}`;
    const rows = await asCaller(db, { as: "player", userId: me }, async (tx) => {
      await playedAll(tx, me, day);
      return mine(tx, day);
    });
    assert.deepEqual(rows, [
      { format: "beat-the-number", result: { won: true, cost: 31, par: 34, series_result: "4-2", picks: [1] } },
      { format: "higher-lower", result: { streak: 7 } },
      { format: "perfect-team", result: { score: 86.5, result: 1, picks: [1] } },
      { format: "rescue-job", result: { won: false, series_result: "4-1", team_score: 88, moves: [1] } },
    ]);
  });

  // ── Sad path ──────────────────────────────────────────────────────────────────

  test("someone else's tries, another day's, an endless run and a pool puzzle aren't the caller's day", async () => {
    const me = await newPlayer(db);
    const other = await newPlayer(db);
    const day = `t-${randomUUID()}`;
    const rows = await asCaller(db, { as: "player", userId: me }, async (tx) => {
      await playedAll(tx, other, day);
      await playedAll(tx, me, `t-${randomUUID()}`);
      await asOwner(tx, async () => {
        await tx.query(
          `insert into public.higher_lower_runs (user_id, daily, day, seed, streak) values ($1, false, $2, 'hl', 40)`,
          [me, day],
        );
        await tx.query(
          `insert into public.puzzle_attempts
             (user_id, puzzle_id, picks, score, result, rating_before, rating_change, puzzle_rating_before)
           values ($1, 'modern-day~3', '{1}', 90, 1, 1000, 10, 1000)`,
          [me],
        );
      });
      return mine(tx, day);
    });
    assert.deepEqual(rows, []);
  });

  test("a visitor can't call it", async () => {
    const err = await asCaller(db, { as: "visitor" }, (tx) =>
      attempt(tx, "select * from public.get_my_puzzle_day('x')"),
    );
    assert.match(err ?? "", /permission denied/);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("a null or made-up day returns nothing", async () => {
    const me = await newPlayer(db);
    const rows = await asCaller(db, { as: "player", userId: me }, async (tx) => [
      ...(await tx.query("select * from public.get_my_puzzle_day(null)")).rows,
      ...(await mine(tx, "not a day")),
    ]);
    assert.deepEqual(rows, []);
  });
});
