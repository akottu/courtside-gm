/**
 * public.franchise_results (db/schema/08-franchise.sql): a finished month's
 * final standings, bracket and champion, written once by the server
 * (src/server/franchiseServer.ts). Everyone reads them; nobody else writes.
 */
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { attempt, ownMonth, readAsOwner } from "../../helpers/dbTrust/gamesRatingsFranchise";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("franchise/results", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  async function finishedMonth(champion: string): Promise<string> {
    const month = ownMonth();
    await db.query(
      `insert into public.franchise_results (month, standings, bracket, champion)
     values ($1, '[{"rank": 1}]', '{"rounds": []}', $2)`,
      [month, champion],
    );
    return month;
  }
  const championOf = async (tx: Transaction, month: string) =>
    (
      await readAsOwner<{ champion: string | null }>(
        tx,
        "select champion from public.franchise_results where month = $1",
        [month],
      )
    ).map((r) => r.champion);

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("visitors and players can read a finished month's results", async () => {
    const champ = await newPlayer(db);
    const month = await finishedMonth(champ);
    for (const caller of [{ as: "visitor" as const }, { as: "player" as const, userId: await newPlayer(db) }]) {
      const r = await asCaller(db, caller, (tx) =>
        tx.query("select champion from public.franchise_results where month = $1", [month]),
      );
      assert.deepEqual(r.rows, [{ champion: champ }], caller.as);
    }
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("a player can't crown themselves champion of a finished month: unchanged", async () => {
    const champ = await newPlayer(db);
    const month = await finishedMonth(champ);
    const me = await newPlayer(db);
    const now = await asCaller(db, { as: "player", userId: me }, async (tx) => {
      await attempt(tx, "update public.franchise_results set champion = $2 where month = $1", [month, me]);
      return championOf(tx, month);
    });
    assert.deepEqual(now, [champ]);
  });

  test("a player can't write results for a month that isn't finished: refused, nothing stored", async () => {
    const month = ownMonth();
    const me = await newPlayer(db);
    const { error, stored } = await asCaller(db, { as: "player", userId: me }, async (tx) => ({
      error: await attempt(
        tx,
        "insert into public.franchise_results (month, standings, bracket, champion) values ($1, '[]', '{}', $2)",
        [month, me],
      ),
      stored: await championOf(tx, month),
    }));
    assert.match(error ?? "", /permission denied/);
    assert.deepEqual(stored, []);
  });

  test("a visitor or player can't delete a month's results", async () => {
    const month = await finishedMonth(await newPlayer(db));
    for (const caller of [{ as: "visitor" as const }, { as: "player" as const, userId: await newPlayer(db) }]) {
      const left = await asCaller(db, caller, async (tx) => {
        await attempt(tx, "delete from public.franchise_results where month = $1", [month]);
        return championOf(tx, month);
      });
      assert.equal(left.length, 1, caller.as);
    }
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("a second result for the same month is refused (written once)", async () => {
    const month = await finishedMonth(await newPlayer(db));
    const error = await asCaller(db, { as: "server" }, (tx) =>
      attempt(tx, "insert into public.franchise_results (month, standings, bracket) values ($1, '[]', '{}')", [month]),
    );
    assert.match(error ?? "", /franchise_results_pkey/);
  });

  test("a result with no standings or bracket is refused (not-null)", async () => {
    const errors = await asCaller(db, { as: "server" }, async (tx) => [
      await attempt(tx, "insert into public.franchise_results (month, bracket) values ($1, '{}')", [ownMonth()]),
      await attempt(tx, "insert into public.franchise_results (month, standings) values ($1, '[]')", [ownMonth()]),
    ]);
    assert.match(errors[0] ?? "", /null value in column "standings"/);
    assert.match(errors[1] ?? "", /null value in column "bracket"/);
  });
});
