/**
 * public.puzzle_starts and start_puzzle(p_format) (db/schema/03-ratings.sql):
 * when a player first opened a day's puzzle, for the day boards' times. A
 * signed-in player records today's opening (Eastern day, the database clock);
 * a later opening keeps the first; visitors can't record one; nobody reads or
 * writes the table directly (a player who could would set his own time).
 */
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { asOwner, attempt, readAsOwner } from "../../helpers/dbTrust/gamesRatingsFranchise";

describe("ratings/puzzleStarts", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  /** Today in Eastern time, as the function names the puzzle. */
  const todayEastern = () =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", dateStyle: "short" }).format(new Date());

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a player opening today's puzzle records it under '<format>:<Eastern day>' and gets its time back", async () => {
    const me = await newPlayer(db);
    const { rows, at } = await asCaller(db, { as: "player", userId: me }, async (tx) => {
      const r = await tx.query<{ at: Date }>("select public.start_puzzle('beat-the-number') as at");
      const rows = await readAsOwner<{ puzzle_id: string; started_at: Date }>(
        tx,
        "select puzzle_id, started_at from public.puzzle_starts where user_id = $1",
        [me],
      );
      return { rows, at: r.rows[0].at };
    });
    assert.deepEqual(
      rows.map((r) => r.puzzle_id),
      [`beat-the-number:${todayEastern()}`],
    );
    assert.equal(new Date(at).getTime(), new Date(rows[0].started_at).getTime());
  });

  // ── Sad path ──────────────────────────────────────────────────────────────────

  test("opening it again keeps the first opening's time", async () => {
    const me = await newPlayer(db);
    const r = await asCaller(db, { as: "player", userId: me }, async (tx) => {
      await asOwner(tx, () =>
        tx.query(
          "insert into public.puzzle_starts (user_id, puzzle_id, started_at) values ($1, $2, '2020-01-01T00:00:00Z')",
          [me, `perfect-team:${todayEastern()}`],
        ),
      );
      const returned = await tx.query<{ at: Date }>("select public.start_puzzle('perfect-team') as at");
      const rows = await readAsOwner<{ started_at: Date }>(
        tx,
        "select started_at from public.puzzle_starts where user_id = $1",
        [me],
      );
      return { rows, returned: returned.rows[0].at };
    });
    assert.equal(r.rows.length, 1);
    assert.equal(new Date(r.rows[0].started_at).toISOString(), "2020-01-01T00:00:00.000Z");
    // And it answers with that first opening, the one the page's clock counts from.
    assert.equal(new Date(r.returned).toISOString(), "2020-01-01T00:00:00.000Z");
  });

  test("a signed-out visitor can't record an opening", async () => {
    const err = await asCaller(db, { as: "visitor" }, (tx) =>
      attempt(tx, "select public.start_puzzle('higher-lower')"),
    );
    assert.match(err ?? "", /permission denied/);
  });

  test("players can't read or write the table directly", async () => {
    const me = await newPlayer(db);
    const errs = await asCaller(db, { as: "player", userId: me }, async (tx) => [
      await attempt(tx, "select * from public.puzzle_starts"),
      await attempt(
        tx,
        "insert into public.puzzle_starts (user_id, puzzle_id) values ($1, 'perfect-team:2020-01-01')",
        [me],
      ),
    ]);
    for (const e of errs) assert.match(e ?? "", /permission denied/);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("a format that isn't a daily puzzle is refused", async () => {
    const me = await newPlayer(db);
    const errs = await asCaller(db, { as: "player", userId: me }, async (tx) => [
      await attempt(tx, "select public.start_puzzle('standard')"),
      await attempt(tx, "select public.start_puzzle(null)"),
      await attempt(tx, "select public.start_puzzle('perfect-team:2020-01-01')"),
    ]);
    for (const e of errs) assert.match(e ?? "", /Not a daily puzzle/);
  });
});
