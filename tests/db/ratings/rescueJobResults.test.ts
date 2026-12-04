/**
 * Rescue Job tries (db/schema/03-ratings.sql): public.rescue_job_results and
 * get_rescue_job_board(p_day, p_limit). The server writes one try per player
 * per day; nobody reads the table from the browser; everyone reads the board:
 * wins first, best team first, then who was first.
 * Each test uses a day only it uses, inside its own rolled-back transaction.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { asOwner, attempt } from "../../helpers/dbTrust/gamesRatingsFranchise";

describe("ratings/rescueJobResults", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  type Row = { user_id: string; won: boolean; team_score: number };
  const board = async (tx: Transaction, day: string) =>
    (await tx.query<Row>("select * from public.get_rescue_job_board($1, 50)", [day])).rows;

  /** A player's try (as the owner, rolled back with the test). */
  const tryOn = (tx: Transaction, day: string, score: number, won: boolean, minute = 0) =>
    asOwner(tx, async () => {
      const id = await newPlayer(tx);
      await tx.query(
        `insert into public.rescue_job_results (day, user_id, moves, won, series_result, team_score, cpu_score, created_at)
         values ($1, $2, '{3,-1,0}', $3, '4-2', $4, 90, $5)`,
        [day, id, won, score, new Date(Date.UTC(2026, 11, 3, 12, minute)).toISOString()],
      );
      return id;
    });

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a visitor sees wins by best team, ties to whoever was first, then the losses by best team", async () => {
    const day = `t-${randomUUID()}`;
    const r = await asCaller(db, { as: "visitor" }, async (tx) => {
      const lostWeak = await tryOn(tx, day, 85, false);
      const lostStrong = await tryOn(tx, day, 95, false);
      const wonWeak = await tryOn(tx, day, 88, true);
      const wonLate = await tryOn(tx, day, 91, true, 30);
      const wonEarly = await tryOn(tx, day, 91, true, 10);
      return { lostWeak, lostStrong, wonWeak, wonLate, wonEarly, rows: await board(tx, day) };
    });
    assert.deepEqual(
      r.rows.map((x) => x.user_id),
      [r.wonEarly, r.wonLate, r.wonWeak, r.lostStrong, r.lostWeak],
    );
  });

  // ── Sad path ──────────────────────────────────────────────────────────────────

  test("another day's tries aren't on the board", async () => {
    const day = `t-${randomUUID()}`;
    const rows = await asCaller(db, { as: "visitor" }, async (tx) => {
      await tryOn(tx, `t-${randomUUID()}`, 90, true);
      return board(tx, day);
    });
    assert.deepEqual(rows, []);
  });

  test("one try per player per day", async () => {
    const day = `t-${randomUUID()}`;
    const err = await asCaller(db, { as: "visitor" }, async (tx) => {
      const me = await tryOn(tx, day, 90, true);
      return asOwner(tx, () =>
        attempt(
          tx,
          `insert into public.rescue_job_results (day, user_id, moves, won, series_result, team_score, cpu_score)
           values ($1, $2, '{1}', true, '4-0', 92, 90)`,
          [day, me],
        ),
      );
    });
    assert.match(err ?? "", /duplicate key/);
  });

  // ── Invalid ───────────────────────────────────────────────────────────────────

  test("players can't read or write tries from the browser", async () => {
    const me = await newPlayer(db);
    const errors = await asCaller(db, { as: "player", userId: me }, async (tx) => [
      await attempt(tx, "select 1 from public.rescue_job_results"),
      await attempt(
        tx,
        `insert into public.rescue_job_results (day, user_id, moves, won, series_result, team_score, cpu_score)
         values ('2026-12-03', $1, '{1}', true, '4-0', 99, 80)`,
        [me],
      ),
    ]);
    for (const e of errors) assert.match(e ?? "", /permission denied/);
  });
});
