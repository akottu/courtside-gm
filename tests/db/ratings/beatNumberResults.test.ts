/**
 * Beat the Number tries (db/schema/03-ratings.sql): public.beat_number_results
 * and get_beat_number_board(p_day, p_limit). The server writes one try per
 * player per day; nobody reads the table from the browser; everyone reads
 * the board: winners by least spent, then who was first, then the losses.
 * Each test uses a day only it uses, inside its own rolled-back transaction.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { asOwner, attempt } from "../../helpers/dbTrust/gamesRatingsFranchise";

describe("ratings/beatNumberResults", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  type Row = { user_id: string; cost: number; won: boolean };
  const board = async (tx: Transaction, day: string) =>
    (await tx.query<Row>("select * from public.get_beat_number_board($1, 50)", [day])).rows;

  /** A player's try (as the owner, rolled back with the test). */
  const tryOn = (tx: Transaction, day: string, cost: number, won: boolean, minute = 0) =>
    asOwner(tx, async () => {
      const id = await newPlayer(tx);
      await tx.query(
        `insert into public.beat_number_results (day, user_id, picks, cost, won, series_result, par, created_at)
         values ($1, $2, '{1,2,3,4,5}', $3, $4, '4-2', 15, $5)`,
        [day, id, cost, won, new Date(Date.UTC(2026, 11, 3, 12, minute)).toISOString()],
      );
      return id;
    });

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a visitor sees winners by least spent, ties to whoever was first, then the losses", async () => {
    const day = `t-${randomUUID()}`;
    const r = await asCaller(db, { as: "visitor" }, async (tx) => {
      const lost = await tryOn(tx, day, 9, false);
      const dear = await tryOn(tx, day, 20, true);
      const cheapLate = await tryOn(tx, day, 14, true, 30);
      const cheapEarly = await tryOn(tx, day, 14, true, 10);
      return { lost, dear, cheapLate, cheapEarly, rows: await board(tx, day) };
    });
    assert.deepEqual(
      r.rows.map((x) => x.user_id),
      [r.cheapEarly, r.cheapLate, r.dear, r.lost],
    );
  });

  // ── Sad path ──────────────────────────────────────────────────────────────────

  test("another day's tries aren't on the board", async () => {
    const day = `t-${randomUUID()}`;
    const rows = await asCaller(db, { as: "visitor" }, async (tx) => {
      await tryOn(tx, `t-${randomUUID()}`, 12, true);
      return board(tx, day);
    });
    assert.deepEqual(rows, []);
  });

  test("one try per player per day", async () => {
    const day = `t-${randomUUID()}`;
    const err = await asCaller(db, { as: "visitor" }, async (tx) => {
      const me = await tryOn(tx, day, 12, true);
      return asOwner(tx, () =>
        attempt(
          tx,
          `insert into public.beat_number_results (day, user_id, picks, cost, won, series_result, par)
           values ($1, $2, '{1}', 10, true, '4-0', 15)`,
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
      await attempt(tx, "select 1 from public.beat_number_results"),
      await attempt(
        tx,
        `insert into public.beat_number_results (day, user_id, picks, cost, won, series_result, par)
         values ('2026-12-03', $1, '{1}', 1, true, '4-0', 15)`,
        [me],
      ),
    ]);
    for (const e of errors) assert.match(e ?? "", /permission denied/);
  });
});
