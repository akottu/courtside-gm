/**
 * A Weekly Mode day's board (db/schema/02-games.sql): get_mode_week_day_leaderboard(p_day, p_limit), which
 * weeks from 2026-12-31 rank and pay each day. Each player's best try that day, wins first, then series
 * margin, then final team score; another day's tries and unfinished ones aren't on it. Each test uses a day
 * only it uses, inside its own rolled-back transaction.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { asOwner, insertGame, type GameRow } from "../../helpers/dbTrust/gamesRatingsFranchise";

describe("games/modeWeekDayBoard", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  type BoardRow = { user_id: string; series_result: string; margin: number; days: number };
  const board = async (tx: Transaction, day: string, limit = 50) =>
    (await tx.query<BoardRow>("select * from public.get_mode_week_day_leaderboard($1, $2)", [day, limit])).rows;

  /** A player's try on `day`: linked to a game when `game` is given, unfinished otherwise. */
  const tryOn = (tx: Transaction, day: string, game?: Omit<GameRow, "user_id">) =>
    asOwner(tx, async () => {
      const id = await newPlayer(tx);
      const gameId = game ? await insertGame(tx, { mode: "blacktop", ...game, user_id: id }) : null;
      await tx.query("insert into public.mode_week_entries (week, day, user_id, game_id) values ($1, $2, $3, $4)", [
        "2026-12-31",
        day,
        id,
        gameId,
      ]);
      return id;
    });

  test("a visitor sees the day's tries: wins first, then bigger margin, then higher team score", async () => {
    const day = `d-${randomUUID()}`;
    const got = await asCaller(db, { as: "visitor" }, async (tx) => {
      const lost = await tryOn(tx, day, { series_result: "4-3", user_won: false, user_avg_rating: 99 });
      const close = await tryOn(tx, day, { series_result: "4-3", user_won: true, user_avg_rating: 95 });
      const sweep = await tryOn(tx, day, { series_result: "4-0", user_won: true, user_avg_rating: 80 });
      return { lost, close, sweep, rows: await board(tx, day) };
    });
    assert.deepEqual(
      got.rows.map((r) => [r.user_id, r.margin, Number(r.days)]),
      [
        [got.sweep, 4, 1],
        [got.close, 1, 1],
        [got.lost, -1, 1],
      ],
    );
  });

  test("a player's best try of the day is the one on the board", async () => {
    const day = `d-${randomUUID()}`;
    const got = await asCaller(db, { as: "visitor" }, async (tx) => {
      const me = await tryOn(tx, day, { series_result: "4-3", user_won: true, user_avg_rating: 90 });
      await asOwner(tx, async () => {
        const gameId = await insertGame(tx, {
          mode: "blacktop",
          series_result: "4-1",
          user_won: true,
          user_avg_rating: 85,
          user_id: me,
        });
        await tx.query("insert into public.mode_week_entries (week, day, user_id, game_id) values ($1, $2, $3, $4)", [
          "2026-12-31",
          day,
          me,
          gameId,
        ]);
      });
      return { me, rows: await board(tx, day) };
    });
    assert.deepEqual(
      got.rows.map((r) => [r.user_id, r.series_result]),
      [[got.me, "4-1"]],
    );
  });

  test("another day's tries and unfinished ones aren't on the board", async () => {
    const day = `d-${randomUUID()}`;
    const rows = await asCaller(db, { as: "visitor" }, async (tx) => {
      await tryOn(tx, `d-${randomUUID()}`, { series_result: "4-0", user_won: true, user_avg_rating: 90 });
      await tryOn(tx, day);
      return board(tx, day);
    });
    assert.deepEqual(rows, []);
  });

  test("the limit is held to 1–200: zero still shows one, and nothing breaks on a null limit", async () => {
    const day = `d-${randomUUID()}`;
    const got = await asCaller(db, { as: "visitor" }, async (tx) => {
      await tryOn(tx, day, { series_result: "4-1", user_won: true, user_avg_rating: 90 });
      await tryOn(tx, day, { series_result: "4-2", user_won: true, user_avg_rating: 90 });
      return {
        zero: await board(tx, day, 0),
        none: (await tx.query("select * from public.get_mode_week_day_leaderboard($1, null)", [day])).rows,
      };
    });
    assert.equal(got.zero.length, 1);
    assert.equal(got.none.length, 2);
  });
});
