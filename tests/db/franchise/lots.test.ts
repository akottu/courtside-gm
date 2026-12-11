/**
 * public.franchise_lots (db/schema/08-franchise.sql): every lot on a month's
 * Franchise board. Everyone reads the board; only the server lists, claims and
 * drops lots (src/server/franchiseServer.ts), and a unique index allows one open
 * lot per month and slot so two servers can't both refill a spot.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { attempt, openLot, ownMonth, readAsOwner } from "../../helpers/dbTrust/gamesRatingsFranchise";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("franchise/lots", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  type Lot = { slot: number; claimed_by: string | null; dropped_at: string | null; price_paid: number | null };
  const lotsOf = (tx: Transaction, month: string) =>
    readAsOwner<Lot>(
      tx,
      "select slot, claimed_by, dropped_at, price_paid from public.franchise_lots where month = $1 order by listed_at, slot",
      [month],
    );
  const listLot = (tx: Transaction, month: string, slot: number) =>
    attempt(
      tx,
      "insert into public.franchise_lots (month, slot, tier, player_id, start_price) values ($1, $2, 'starter', 7, 12)",
      [month, slot],
    );

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("visitors and players can read a month's board", async () => {
    const month = ownMonth();
    await openLot(db, month, 0);
    await openLot(db, month, 1);
    for (const caller of [{ as: "visitor" as const }, { as: "player" as const, userId: await newPlayer(db) }]) {
      const r = await asCaller(db, caller, (tx) =>
        tx.query("select slot from public.franchise_lots where month = $1 order by slot", [month]),
      );
      assert.deepEqual(r.rows, [{ slot: 0 }, { slot: 1 }], caller.as);
    }
  });

  test("the server can list a new lot in a slot whose last lot was claimed or dropped", async () => {
    const month = ownMonth();
    const claimed = await openLot(db, month, 0);
    const dropped = await openLot(db, month, 1);
    await db.query(
      "update public.franchise_lots set claimed_by = $2, claimed_at = now(), price_paid = 9 where id = $1",
      [claimed, await newPlayer(db)],
    );
    await db.query("update public.franchise_lots set dropped_at = now() where id = $1", [dropped]);
    const errors = await asCaller(db, { as: "server" }, async (tx) => [
      await listLot(tx, month, 0),
      await listLot(tx, month, 1),
    ]);
    assert.deepEqual(errors, [null, null]);
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("a second open lot in the same month and slot is refused by franchise_lots_open_slot_idx", async () => {
    const month = ownMonth();
    await openLot(db, month, 3);
    const { error, lots } = await asCaller(db, { as: "server" }, async (tx) => ({
      error: await listLot(tx, month, 3),
      lots: await lotsOf(tx, month),
    }));
    assert.match(error ?? "", /franchise_lots_open_slot_idx/);
    assert.equal(lots.length, 1);
  });

  test("a player can't claim a lot directly (skipping the server's price and roster checks): it stays open", async () => {
    const month = ownMonth();
    await openLot(db, month, 0);
    const me = await newPlayer(db);
    const lots = await asCaller(db, { as: "player", userId: me }, async (tx) => {
      await attempt(
        tx,
        "update public.franchise_lots set claimed_by = $2, claimed_at = now(), price_paid = 0 where month = $1",
        [month, me],
      );
      return lotsOf(tx, month);
    });
    assert.deepEqual(lots, [{ slot: 0, claimed_by: null, dropped_at: null, price_paid: null }]);
  });

  test("a player can't list their own lot or remove one from the board", async () => {
    const month = ownMonth();
    await openLot(db, month, 0);
    const { listError, lots } = await asCaller(db, { as: "player", userId: await newPlayer(db) }, async (tx) => {
      const listError = await listLot(tx, month, 5);
      await attempt(tx, "delete from public.franchise_lots where month = $1", [month]);
      return { listError, lots: await lotsOf(tx, month) };
    });
    assert.match(listError ?? "", /permission denied/);
    assert.deepEqual(
      lots.map((l) => l.slot),
      [0],
    );
  });

  test("a visitor can't claim or list a lot", async () => {
    const month = ownMonth();
    await openLot(db, month, 0);
    const { listError, lots } = await asCaller(db, { as: "visitor" }, async (tx) => {
      await attempt(tx, "update public.franchise_lots set dropped_at = now() where month = $1", [month]);
      return { listError: await listLot(tx, month, 4), lots: await lotsOf(tx, month) };
    });
    assert.match(listError ?? "", /permission denied/);
    assert.deepEqual(lots, [{ slot: 0, claimed_by: null, dropped_at: null, price_paid: null }]);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("a lot with neither a player nor a coach, both, or no price is refused", async () => {
    const month = ownMonth();
    const errors = await asCaller(db, { as: "server" }, async (tx) => [
      await attempt(
        tx,
        "insert into public.franchise_lots (month, slot, tier, start_price) values ($1, 0, 'starter', 5)",
        [month],
      ),
      await attempt(
        tx,
        "insert into public.franchise_lots (month, slot, tier, player_id, coach, start_price) values ($1, 1, 'coach', 7, 'phil-jackson', 5)",
        [month],
      ),
      await attempt(
        tx,
        "insert into public.franchise_lots (month, slot, tier, player_id) values ($1, 2, 'starter', 7)",
        [month],
      ),
    ]);
    assert.match(errors[0] ?? "", /franchise_lots_player_or_coach/);
    assert.match(errors[1] ?? "", /franchise_lots_player_or_coach/);
    assert.match(errors[2] ?? "", /null value in column "start_price"/);
  });

  test("a coach lot (a coach and no player) is accepted", async () => {
    const month = ownMonth();
    const error = await asCaller(db, { as: "server" }, (tx) =>
      attempt(
        tx,
        "insert into public.franchise_lots (month, slot, tier, coach, start_price) values ($1, 0, 'coach', 'phil-jackson', 9)",
        [month],
      ),
    );
    assert.equal(error, null);
  });

  test("a lot claimed by an account that doesn't exist is refused (no profile)", async () => {
    const month = ownMonth();
    const lot = await openLot(db, month, 0);
    const error = await asCaller(db, { as: "server" }, (tx) =>
      attempt(tx, "update public.franchise_lots set claimed_by = $2 where id = $1", [lot, randomUUID()]),
    );
    assert.match(error ?? "", /franchise_lots_claimed_by_fkey/);
  });
});
