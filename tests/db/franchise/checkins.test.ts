/**
 * public.franchise_checkins (db/schema/08-franchise.sql): each day a GM opened
 * the Franchise board; each is worth money after the first. A GM reads only
 * their own; only the server writes them (src/server/franchiseServer.ts showUp),
 * so a player can't award themselves days.
 */
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { attempt, ownMonth, readAsOwner } from "../../helpers/dbTrust/gamesRatingsFranchise";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("franchise/checkins", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  async function checkIn(month: string, userId: string, day: number): Promise<void> {
    await db.query("insert into public.franchise_checkins (month, user_id, day) values ($1, $2, $3)", [
      month,
      userId,
      day,
    ]);
  }
  const daysOf = async (tx: Transaction, month: string, userId: string) =>
    (
      await readAsOwner<{ day: number }>(
        tx,
        "select day from public.franchise_checkins where month = $1 and user_id = $2 order by day",
        [month, userId],
      )
    ).map((r) => r.day);
  const visibleDays = async (tx: Transaction, month: string) =>
    (
      await tx.query<{ day: number }>("select day from public.franchise_checkins where month = $1 order by day", [
        month,
      ])
    ).rows.length;

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a GM reads their own check-ins", async () => {
    const month = ownMonth();
    const me = await newPlayer(db);
    await checkIn(month, me, 1);
    await checkIn(month, me, 2);
    const seen = await asCaller(db, { as: "player", userId: me }, (tx) =>
      tx.query("select day from public.franchise_checkins where month = $1 order by day", [month]),
    );
    assert.deepEqual(seen.rows, [{ day: 1 }, { day: 2 }]);
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("a GM can't see another GM's check-ins", async () => {
    const month = ownMonth();
    await checkIn(month, await newPlayer(db), 1);
    const seen = await asCaller(db, { as: "player", userId: await newPlayer(db) }, (tx) => visibleDays(tx, month));
    assert.equal(seen, 0);
  });

  test("a visitor sees no check-ins at all", async () => {
    const month = ownMonth();
    await checkIn(month, await newPlayer(db), 1);
    const seen = await asCaller(db, { as: "visitor" }, (tx) => visibleDays(tx, month));
    assert.equal(seen, 0);
  });

  test("a GM can't add check-in days for themselves (each is money): refused, nothing stored", async () => {
    const month = ownMonth();
    const me = await newPlayer(db);
    await checkIn(month, me, 1);
    const { error, days } = await asCaller(db, { as: "player", userId: me }, async (tx) => ({
      error: await attempt(
        tx,
        "insert into public.franchise_checkins (month, user_id, day) select $1, $2, d from generate_series(2, 20) d",
        [month, me],
      ),
      days: await daysOf(tx, month, me),
    }));
    assert.match(error ?? "", /permission denied/);
    assert.deepEqual(days, [1]);
  });

  test("a GM can't move or delete their check-ins", async () => {
    const month = ownMonth();
    const me = await newPlayer(db);
    await checkIn(month, me, 4);
    const days = await asCaller(db, { as: "player", userId: me }, async (tx) => {
      await attempt(tx, "update public.franchise_checkins set day = 1 where month = $1", [month]);
      await attempt(tx, "delete from public.franchise_checkins where month = $1", [month]);
      return daysOf(tx, month, me);
    });
    assert.deepEqual(days, [4]);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("the same day twice for one GM is refused (primary key): a day counts once", async () => {
    const month = ownMonth();
    const me = await newPlayer(db);
    await checkIn(month, me, 6);
    const error = await asCaller(db, { as: "server" }, (tx) =>
      attempt(tx, "insert into public.franchise_checkins (month, user_id, day) values ($1, $2, 6)", [month, me]),
    );
    assert.match(error ?? "", /franchise_checkins_pkey/);
  });
});
