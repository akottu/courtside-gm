/**
 * The puzzle day boards (db/schema/03-ratings.sql): get_perfect_team_board,
 * get_higher_lower_board, get_beat_number_board and get_rescue_job_board, each
 * (p_day, p_limit), with how long each try took (seconds: from the player's
 * first opening of the day's puzzle, puzzle_starts, to the saved try). Each
 * ranks by its own result, then by time (a try with no opening on record after
 * those with one), then by who was first. Read by everyone; every test uses a
 * day only it uses, inside its own rolled-back transaction.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { asOwner, attempt } from "../../helpers/dbTrust/gamesRatingsFranchise";

describe("ratings/puzzleDayBoards", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  const at = (minute: number, second = 0) => new Date(Date.UTC(2026, 11, 9, 12, minute, second)).toISOString();
  type Row = { user_id: string; seconds: number | null };
  const board = async (tx: Transaction, fn: string, day: string) =>
    (await tx.query<Row>(`select * from public.${fn}($1, 50)`, [day])).rows;

  /** A player who opened the day's `format` puzzle at `opened` (null: no opening on record). */
  const opened = (tx: Transaction, format: string, day: string, when: string | null) =>
    asOwner(tx, async () => {
      const id = await newPlayer(tx);
      if (when)
        await tx.query("insert into public.puzzle_starts (user_id, puzzle_id, started_at) values ($1, $2, $3)", [
          id,
          `${format}:${day}`,
          when,
        ]);
      return id;
    });

  const perfectTry = (tx: Transaction, day: string, id: string, score: number, done: string) =>
    asOwner(tx, () =>
      tx.query(
        `insert into public.puzzle_attempts
           (user_id, puzzle_id, picks, score, result, rating_before, rating_change, puzzle_rating_before, created_at)
         values ($1, $2, '{1,2,3,4,5}', $3, 1, 1000, 10, 1000, $4)`,
        [id, `d~${day}`, score, done],
      ),
    );
  const hlRun = (tx: Transaction, day: string, id: string, streak: number, done: string, daily = true) =>
    asOwner(tx, () =>
      tx.query(
        `insert into public.higher_lower_runs (user_id, daily, day, seed, streak, created_at) values ($1, $2, $3, 'hl', $4, $5)`,
        [id, daily, day, streak, done],
      ),
    );
  const beatTry = (tx: Transaction, day: string, id: string, cost: number, won: boolean, done: string) =>
    asOwner(tx, () =>
      tx.query(
        `insert into public.beat_number_results (day, user_id, picks, cost, won, series_result, par, created_at)
         values ($1, $2, '{1,2,3,4,5}', $3, $4, '4-2', 30, $5)`,
        [day, id, cost, won, done],
      ),
    );
  const rescueTry = (tx: Transaction, day: string, id: string, score: number, won: boolean, done: string) =>
    asOwner(tx, () =>
      tx.query(
        `insert into public.rescue_job_results (day, user_id, moves, won, series_result, team_score, cpu_score, created_at)
         values ($1, $2, '{1}', $3, '4-2', $4, 80, $5)`,
        [day, id, won, score, done],
      ),
    );

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("Perfect Team: best score first; the same score goes to the faster try, then to a try with no time", async () => {
    const day = `t-${randomUUID()}`;
    const r = await asCaller(db, { as: "visitor" }, async (tx) => {
      const slow = await opened(tx, "perfect-team", day, at(0));
      const fast = await opened(tx, "perfect-team", day, at(9));
      const untimed = await opened(tx, "perfect-team", day, null);
      const best = await opened(tx, "perfect-team", day, at(0));
      await perfectTry(tx, day, untimed, 85, at(1)); // first to finish, but no time
      await perfectTry(tx, day, slow, 85, at(10)); // 600 s
      await perfectTry(tx, day, fast, 85, at(11)); // 120 s
      await perfectTry(tx, day, best, 86.6, at(30));
      return { slow, fast, untimed, best, rows: await board(tx, "get_perfect_team_board", day) };
    });
    assert.deepEqual(
      r.rows.map((x) => x.user_id),
      [r.best, r.fast, r.slow, r.untimed],
    );
    assert.deepEqual(
      r.rows.map((x) => x.seconds),
      [1800, 120, 600, null],
    );
  });

  test("Higher or Lower: longest streak first, then the faster run; endless runs aren't on it", async () => {
    const day = `t-${randomUUID()}`;
    const r = await asCaller(db, { as: "visitor" }, async (tx) => {
      const slow = await opened(tx, "higher-lower", day, at(0));
      const fast = await opened(tx, "higher-lower", day, at(5));
      const long = await opened(tx, "higher-lower", day, at(0));
      const endless = await opened(tx, "higher-lower", day, at(0));
      await hlRun(tx, day, slow, 7, at(6));
      await hlRun(tx, day, fast, 7, at(6));
      await hlRun(tx, day, long, 12, at(20));
      await hlRun(tx, day, endless, 40, at(20), false);
      return { slow, fast, long, rows: await board(tx, "get_higher_lower_board", day) };
    });
    assert.deepEqual(
      r.rows.map((x) => x.user_id),
      [r.long, r.fast, r.slow],
    );
  });

  test("Beat the Number: least spent first among the winners, the same spend to the faster try; then the losses", async () => {
    const day = `t-${randomUUID()}`;
    const r = await asCaller(db, { as: "visitor" }, async (tx) => {
      const slow = await opened(tx, "beat-the-number", day, at(0));
      const fast = await opened(tx, "beat-the-number", day, at(8));
      const lost = await opened(tx, "beat-the-number", day, at(0));
      await beatTry(tx, day, slow, 31, true, at(9));
      await beatTry(tx, day, fast, 31, true, at(10));
      await beatTry(tx, day, lost, 20, false, at(1));
      return { slow, fast, lost, rows: await board(tx, "get_beat_number_board", day) };
    });
    assert.deepEqual(
      r.rows.map((x) => x.user_id),
      [r.fast, r.slow, r.lost],
    );
  });

  test("Rescue Job: rescues that won, best team first, the same score to the faster try; then the ones that sank", async () => {
    const day = `t-${randomUUID()}`;
    const r = await asCaller(db, { as: "visitor" }, async (tx) => {
      const slow = await opened(tx, "rescue-job", day, at(0));
      const fast = await opened(tx, "rescue-job", day, at(3));
      const sank = await opened(tx, "rescue-job", day, at(0));
      await rescueTry(tx, day, slow, 88, true, at(5));
      await rescueTry(tx, day, fast, 88, true, at(6));
      await rescueTry(tx, day, sank, 95, false, at(1));
      return { slow, fast, sank, rows: await board(tx, "get_rescue_job_board", day) };
    });
    assert.deepEqual(
      r.rows.map((x) => x.user_id),
      [r.fast, r.slow, r.sank],
    );
  });

  // ── Sad path ──────────────────────────────────────────────────────────────────

  test("an opening recorded only after the try was saved gives it no time", async () => {
    const day = `t-${randomUUID()}`;
    const rows = await asCaller(db, { as: "visitor" }, async (tx) => {
      const late = await opened(tx, "perfect-team", day, at(30));
      await perfectTry(tx, day, late, 80, at(5));
      return board(tx, "get_perfect_team_board", day);
    });
    assert.deepEqual(
      rows.map((x) => x.seconds),
      [null],
    );
  });

  test("another day's opening doesn't time today's try, and practice or pool puzzles aren't on Perfect Team's board", async () => {
    const day = `t-${randomUUID()}`;
    const rows = await asCaller(db, { as: "visitor" }, async (tx) => {
      const me = await opened(tx, "perfect-team", `t-${randomUUID()}`, at(0));
      await perfectTry(tx, day, me, 80, at(5));
      const other = await opened(tx, "perfect-team", day, at(0));
      await asOwner(tx, () =>
        tx.query(
          `insert into public.puzzle_attempts
             (user_id, puzzle_id, picks, score, result, rating_before, rating_change, puzzle_rating_before)
           values ($1, 'modern-day~3', '{1}', 99, 1, 1000, 10, 1000)`,
          [other],
        ),
      );
      return board(tx, "get_perfect_team_board", day);
    });
    assert.deepEqual(
      rows.map((x) => x.seconds),
      [null],
    );
  });

  test("a day nobody has played has an empty board", async () => {
    const day = `t-${randomUUID()}`;
    const counts = await asCaller(db, { as: "visitor" }, async (tx) =>
      Promise.all(
        ["get_perfect_team_board", "get_higher_lower_board", "get_beat_number_board", "get_rescue_job_board"].map(
          async (fn) => (await board(tx, fn, day)).length,
        ),
      ),
    );
    assert.deepEqual(counts, [0, 0, 0, 0]);
  });

  test("puzzle_seconds: seconds from the first opening to the try, null without an opening; players can't call it", async () => {
    const day = `t-${randomUUID()}`;
    const me = await newPlayer(db);
    const r = await asCaller(db, { as: "player", userId: me }, async (tx) => {
      const timed = await opened(tx, "rescue-job", day, at(0, 0));
      const secs = (sql: string, params: unknown[]) =>
        asOwner(tx, async () => (await tx.query<{ s: number | null }>(sql, params)).rows[0].s);
      return {
        timed: await secs("select public.puzzle_seconds($1, $2, $3) as s", [timed, `rescue-job:${day}`, at(2, 30)]),
        none: await secs("select public.puzzle_seconds($1, $2, $3) as s", [me, `rescue-job:${day}`, at(2, 30)]),
        denied: await attempt(tx, "select public.puzzle_seconds($1, $2, now())", [me, `rescue-job:${day}`]),
      };
    });
    assert.equal(r.timed, 150);
    assert.equal(r.none, null);
    assert.match(r.denied ?? "", /permission denied/);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("the limit is kept between 1 and 200, and a null day returns no one", async () => {
    const day = `t-${randomUUID()}`;
    const r = await asCaller(db, { as: "visitor" }, async (tx) => {
      for (let i = 0; i < 3; i++) {
        const id = await opened(tx, "higher-lower", day, at(0));
        await hlRun(tx, day, id, i, at(1));
      }
      return {
        zero: (await tx.query("select * from public.get_higher_lower_board($1, 0)", [day])).rows.length,
        nullDay: (await tx.query("select * from public.get_higher_lower_board(null, 50)")).rows.length,
        err: await attempt(tx, "select * from public.get_perfect_team_board('x', 'lots')"),
      };
    });
    assert.equal(r.zero, 1);
    assert.equal(r.nullDay, 0);
    assert.match(r.err ?? "", /invalid input syntax/);
  });
});
