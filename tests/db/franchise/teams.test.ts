/**
 * public.franchise_teams (db/schema/08-franchise.sql): one team per GM per
 * month (roster, money spent, version). Everyone reads the league; only the
 * server writes (src/server/franchiseServer.ts), so a player can't hand
 * themselves players or money.
 */
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { attempt, ownMonth, readAsOwner } from "../../helpers/dbTrust/gamesRatingsFranchise";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("franchise/teams", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  /** A GM's team this month, as the server left it: one player, $12 spent. */
  async function team(month: string, userId: string): Promise<void> {
    await db.query(
      `insert into public.franchise_teams (month, user_id, joined_day, roster, spent, version)
     values ($1, $2, 3, '[{"player_id": 7, "paid": 12, "at": "2026-11-03T12:00:00Z"}]', 12, 1)`,
      [month, userId],
    );
  }
  type Stored = { spent: number; version: number; players: number };
  const stored = (tx: Transaction, month: string, userId: string) =>
    readAsOwner<Stored>(
      tx,
      `select spent, version, jsonb_array_length(roster) as players
     from public.franchise_teams where month = $1 and user_id = $2`,
      [month, userId],
    );

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("visitors and players can read every team in the league", async () => {
    const month = ownMonth();
    const [a, b] = [await newPlayer(db), await newPlayer(db)];
    await team(month, a);
    await team(month, b);
    for (const caller of [{ as: "visitor" as const }, { as: "player" as const, userId: a }]) {
      const r = await asCaller(db, caller, (tx) =>
        tx.query("select user_id from public.franchise_teams where month = $1", [month]),
      );
      assert.equal(r.rows.length, 2, caller.as);
    }
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("a player can't add players to their roster or refund their spending: the team is unchanged", async () => {
    const month = ownMonth();
    const me = await newPlayer(db);
    await team(month, me);
    const row = await asCaller(db, { as: "player", userId: me }, async (tx) => {
      await attempt(
        tx,
        `update public.franchise_teams
         set roster = roster || '[{"player_id": 1, "paid": 0}]', spent = 0, version = version + 1
       where month = $1 and user_id = $2`,
        [month, me],
      );
      return stored(tx, month, me);
    });
    assert.deepEqual(row, [{ spent: 12, version: 1, players: 1 }]);
  });

  test("a player can't join the league by inserting their own team (with an early join day): refused, nothing stored", async () => {
    const month = ownMonth();
    const me = await newPlayer(db);
    const { error, row } = await asCaller(db, { as: "player", userId: me }, async (tx) => ({
      error: await attempt(tx, "insert into public.franchise_teams (month, user_id, joined_day) values ($1, $2, 1)", [
        month,
        me,
      ]),
      row: await stored(tx, month, me),
    }));
    assert.match(error ?? "", /permission denied/);
    assert.deepEqual(row, []);
  });

  test("a player can't remove a rival's team", async () => {
    const month = ownMonth();
    const rival = await newPlayer(db);
    await team(month, rival);
    const row = await asCaller(db, { as: "player", userId: await newPlayer(db) }, async (tx) => {
      await attempt(tx, "delete from public.franchise_teams where month = $1", [month]);
      return stored(tx, month, rival);
    });
    assert.equal(row.length, 1);
  });

  test("a visitor can't write a team", async () => {
    const month = ownMonth();
    const owner = await newPlayer(db);
    await team(month, owner);
    const row = await asCaller(db, { as: "visitor" }, async (tx) => {
      await attempt(tx, "update public.franchise_teams set spent = 0 where month = $1", [month]);
      return stored(tx, month, owner);
    });
    assert.deepEqual(row, [{ spent: 12, version: 1, players: 1 }]);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("a second team for the same GM in the same month is refused (primary key)", async () => {
    const month = ownMonth();
    const me = await newPlayer(db);
    await team(month, me);
    const error = await asCaller(db, { as: "server" }, (tx) =>
      attempt(tx, "insert into public.franchise_teams (month, user_id) values ($1, $2)", [month, me]),
    );
    assert.match(error ?? "", /franchise_teams_pkey/);
  });
});
