/**
 * public.match_bids (db/schema/04-matches.sql): each player's sealed bid per
 * turn. Policy "Players read own bids": only the bidder ever reads a bid row.
 * There is no point at which the opponent may read it from the table: once
 * both bids are in, the server resolves the turn and the outcome shows in
 * matches.state. So the line tested here is "own row: yes; anyone else's: never",
 * before and after both bids are in. Only the server writes bids.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import {
  PERMISSION_DENIED,
  browserPrivileges,
  newMatch,
  placeMatchBid,
  rowsAs,
} from "../../helpers/dbTrust/matchesGroups";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("matches/matchBids", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  const BIDS_IN_MATCH = "select user_id, amount, list from public.match_bids where match_id = $1 order by user_id";

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a player reads their own sealed bid, list included, while the opponent hasn't bid", async () => {
    const m = await newMatch(db, { format: "sealed", hostBidIn: true });
    await placeMatchBid(db, m.id, m.host, { amount: 7, list: [{ id: "p1", max: 7 }] });
    const rows = await rowsAs(db, { as: "player", userId: m.host }, BIDS_IN_MATCH, [m.id]);
    assert.deepEqual(rows, [{ user_id: m.host, amount: 7, list: [{ id: "p1", max: 7 }] }]);
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("the opponent can't read a bid that's in while theirs isn't", async () => {
    const m = await newMatch(db, { hostBidIn: true });
    await placeMatchBid(db, m.id, m.host, { amount: 12 });
    assert.deepEqual(await rowsAs(db, { as: "player", userId: m.guest! }, BIDS_IN_MATCH, [m.id]), []);
  });

  test("once both bids are in, each player still reads only their own", async () => {
    const m = await newMatch(db, { hostBidIn: true, guestBidIn: true });
    await placeMatchBid(db, m.id, m.host, { amount: 12 });
    await placeMatchBid(db, m.id, m.guest!, { amount: 9 });
    const asGuest = await rowsAs(db, { as: "player", userId: m.guest! }, BIDS_IN_MATCH, [m.id]);
    assert.deepEqual(asGuest, [{ user_id: m.guest, amount: 9, list: null }]);
  });

  test("after the match is over, the opponent still can't read the other's bids", async () => {
    const m = await newMatch(db, { status: "done" });
    await placeMatchBid(db, m.id, m.host, { turn: 0, amount: 12 });
    await placeMatchBid(db, m.id, m.host, { turn: 1, amount: 3 });
    assert.deepEqual(await rowsAs(db, { as: "player", userId: m.guest! }, BIDS_IN_MATCH, [m.id]), []);
  });

  test("a player outside the match and a visitor read none of its bids", async () => {
    const m = await newMatch(db, { status: "waiting", guest: null, visibility: "public" });
    await placeMatchBid(db, m.id, m.host, { amount: 5 });
    const stranger = await newPlayer(db);
    assert.deepEqual(await rowsAs(db, { as: "player", userId: stranger }, BIDS_IN_MATCH, [m.id]), [], "stranger");
    assert.deepEqual(await rowsAs(db, { as: "visitor" }, BIDS_IN_MATCH, [m.id]), [], "visitor");
  });

  test("a player can't place a bid directly (no insert permission)", async () => {
    const m = await newMatch(db);
    await assert.rejects(
      asCaller(db, { as: "player", userId: m.host }, (tx) =>
        tx.query(
          "insert into public.match_bids (match_id, turn, user_id, passed, amount) values ($1, 0, $2, false, 1)",
          [m.id, m.host],
        ),
      ),
      PERMISSION_DENIED,
    );
    assert.equal((await db.query("select 1 from public.match_bids where match_id = $1", [m.id])).rows.length, 0);
  });

  test("a player can't change their bid after it's in (no update permission)", async () => {
    const m = await newMatch(db, { hostBidIn: true });
    await placeMatchBid(db, m.id, m.host, { amount: 4 });
    await assert.rejects(
      asCaller(db, { as: "player", userId: m.host }, (tx) =>
        tx.query("update public.match_bids set amount = 20 where match_id = $1 and user_id = $2", [m.id, m.host]),
      ),
      PERMISSION_DENIED,
    );
    const r = await db.query<{ amount: number }>("select amount from public.match_bids where match_id = $1", [m.id]);
    assert.deepEqual(r.rows, [{ amount: 4 }]);
  });

  test("browsers may only read bids: visitors and players hold select and nothing else", async () => {
    assert.deepEqual(await browserPrivileges(db, "public.match_bids"), ["anon:select", "authenticated:select"]);
  });
});
