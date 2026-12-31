/**
 * Weekly Mode tries (db/schema/02-games.sql): public.mode_week_entries and
 * get_mode_week_leaderboard(p_week, p_limit), an older week's board. The server
 * opens and links each try; the browser reads only its own, and everyone reads the board,
 * which keeps each player's best day and ranks wins first, then series margin,
 * then final team score. Each test uses a week id only it uses, inside its own
 * rolled-back transaction.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { asOwner, attempt, insertGame, type GameRow } from "../../helpers/dbTrust/gamesRatingsFranchise";

describe("games/modeWeekEntries", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  type BoardRow = { user_id: string; series_result: string; margin: number; team_rating: string; days: number };
  const board = async (tx: Transaction, week: string, limit = 50) =>
    (await tx.query<BoardRow>("select * from public.get_mode_week_leaderboard($1, $2)", [week, limit])).rows;

  /** A player with a try at `week` on `day`: linked to a game when `game` is given, unfinished otherwise. */
  const tryAt = (tx: Transaction, week: string, game?: Omit<GameRow, "user_id">, player?: string, day = "2026-12-05") =>
    asOwner(tx, async () => {
      const id = player ?? (await newPlayer(tx));
      const gameId = game ? await insertGame(tx, { mode: "blacktop", ...game, user_id: id }) : null;
      await tx.query("insert into public.mode_week_entries (week, day, user_id, game_id) values ($1, $2, $3, $4)", [
        week,
        day,
        id,
        gameId,
      ]);
      return id;
    });

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a visitor sees the week's tries: wins first, then bigger margin, then higher team score", async () => {
    const week = `t-${randomUUID()}`;
    const ids = await asCaller(db, { as: "visitor" }, async (tx) => {
      const lost = await tryAt(tx, week, { series_result: "4-3", user_won: false, user_avg_rating: 99 });
      const close = await tryAt(tx, week, { series_result: "4-3", user_won: true, user_avg_rating: 95 });
      const sweepLow = await tryAt(tx, week, { series_result: "4-0", user_won: true, user_avg_rating: 80 });
      const sweepHigh = await tryAt(tx, week, { series_result: "4-0", user_won: true, user_avg_rating: 85 });
      return { lost, close, sweepLow, sweepHigh, rows: await board(tx, week) };
    });
    assert.deepEqual(
      ids.rows.map((r) => [r.user_id, r.margin]),
      [
        [ids.sweepHigh, 4],
        [ids.sweepLow, 4],
        [ids.close, 1],
        [ids.lost, -1],
      ],
    );
  });

  test("a one-game week (Blacktop) shows each best day's score, ranked by its points margin", async () => {
    const week = `t-${randomUUID()}`;
    const game = (user_score: number, cpu_score: number) => ({
      series_result: "1-0",
      user_won: user_score > cpu_score,
      series_log: [{ game: 1, user_score, cpu_score, user_win: user_score > cpu_score }],
    });
    const ids = await asCaller(db, { as: "visitor" }, async (tx) => {
      const close = await tryAt(tx, week, game(21, 20));
      const blowout = await tryAt(tx, week, game(21, 9));
      const lost = await tryAt(tx, week, game(18, 22));
      return { close, blowout, lost, rows: await board(tx, week) };
    });
    assert.deepEqual(
      ids.rows.map((r) => [r.user_id, r.series_result, r.margin]),
      [
        [ids.blowout, "21-9", 12],
        [ids.close, "21-20", 1],
        [ids.lost, "22-18", -4],
      ],
    );
  });

  test("a player reads their own try, unfinished ones included", async () => {
    const week = `t-${randomUUID()}`;
    const me = await newPlayer(db);
    const rows = await asCaller(db, { as: "player", userId: me }, async (tx) => {
      await tryAt(tx, week, undefined, me);
      await tryAt(tx, week.replace("t-", "u-"), { series_result: "4-1" }); // someone else's
      return (await tx.query("select week, day, game_id from public.mode_week_entries")).rows;
    });
    assert.deepEqual(rows, [{ week, day: "2026-12-05", game_id: null }]);
  });

  // ── Sad path ──────────────────────────────────────────────────────────────────

  test("an unfinished try and another week's try aren't on the board", async () => {
    const week = `t-${randomUUID()}`;
    const { finished, rows } = await asCaller(db, { as: "visitor" }, async (tx) => {
      await tryAt(tx, week);
      await tryAt(tx, `t-${randomUUID()}`, { series_result: "4-0" });
      const finished = await tryAt(tx, week, { series_result: "4-2" });
      return { finished, rows: await board(tx, week) };
    });
    assert.deepEqual(
      rows.map((r) => r.user_id),
      [finished],
    );
  });

  test("a visitor reads no tries", async () => {
    const week = `t-${randomUUID()}`;
    const err = await asCaller(db, { as: "visitor" }, async (tx) => {
      await tryAt(tx, week, { series_result: "4-1" });
      return attempt(tx, "select week from public.mode_week_entries where week = $1", [week]);
    });
    assert.match(err ?? "", /permission denied/);
  });

  // ── Invalid ───────────────────────────────────────────────────────────────────

  test("a player can't open, link or change a try from the browser", async () => {
    const week = `t-${randomUUID()}`;
    const me = await newPlayer(db);
    const errors = await asCaller(db, { as: "player", userId: me }, async (tx) => {
      await tryAt(tx, week, undefined, me);
      return [
        await attempt(tx, "insert into public.mode_week_entries (week, user_id) values ($1, $2)", [
          `t-${randomUUID()}`,
          me,
        ]),
        await attempt(tx, "update public.mode_week_entries set started_at = now() where week = $1", [week]),
        await attempt(tx, "select token from public.mode_week_entries where week = $1", [week]),
      ];
    });
    for (const e of errors) assert.match(e ?? "", /permission denied/);
  });

  test("a player's best day is the one on the board, with how many days they played", async () => {
    const week = `t-${randomUUID()}`;
    const me = await newPlayer(db);
    const rows = await asCaller(db, { as: "visitor" }, async (tx) => {
      await tryAt(tx, week, { series_result: "4-3", user_won: false }, me, "2026-12-03");
      await tryAt(tx, week, { series_result: "4-1", user_won: true }, me, "2026-12-04");
      await tryAt(tx, week, { series_result: "4-3", user_won: true }, me, "2026-12-05");
      return board(tx, week);
    });
    assert.deepEqual(
      rows.map((r) => [r.user_id, r.series_result, r.margin, Number(r.days)]),
      [[me, "4-1", 3, 3]],
    );
  });

  test("a player may try a day many times, each try its own row, and the week counts days, not tries", async () => {
    const week = `t-${randomUUID()}`;
    const me = await newPlayer(db);
    const got = await asCaller(db, { as: "visitor" }, async (tx) => {
      await tryAt(tx, week, { series_result: "4-3", user_won: true }, me, "2026-12-05");
      await tryAt(tx, week, { series_result: "4-0", user_won: true }, me, "2026-12-05");
      const tokens = await asOwner(
        tx,
        async () =>
          (await tx.query<{ token: string }>("select token from public.mode_week_entries where week = $1", [week]))
            .rows,
      );
      return { tokens, rows: await board(tx, week) };
    });
    assert.equal(new Set(got.tokens.map((t) => t.token)).size, 2);
    assert.deepEqual(
      got.rows.map((r) => [r.user_id, r.series_result, Number(r.days)]),
      [[me, "4-0", 1]],
    );
  });
});
