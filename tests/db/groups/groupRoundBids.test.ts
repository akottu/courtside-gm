/**
 * public.group_round_bids (db/schema/05-groups.sql): in a rounds-format group
 * draft, each player's bid per turn. Policy "Members read their own round
 * bids": only the bidder reads a bid, during the turn and after it resolves
 * (the outcome reaches the others through group_matches.state). Only the
 * server writes bids.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import {
  PERMISSION_DENIED,
  browserPrivileges,
  newGroup,
  newGuestId,
  rowsAs,
  seat,
} from "../../helpers/dbTrust/matchesGroups";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("groups/groupRoundBids", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  const BIDS = "select user_id, turn, amount from public.group_round_bids where match_id = $1 order by turn";

  /** Starting state: a rounds group (host seated, plus a member and a guest). */
  async function roundsGroup(status = "active") {
    const g = await newGroup(db, { status, format: "rounds" });
    const member = await newPlayer(db);
    const guest = newGuestId();
    await seat(db, g.id, member);
    await seat(db, g.id, guest);
    return { ...g, member, guest };
  }

  async function bid(groupId: string, userId: string, turn: number, amount: number) {
    await db.query(
      "insert into public.group_round_bids (match_id, user_id, turn, passed, amount) values ($1, $2, $3, false, $4)",
      [groupId, userId, turn, amount],
    );
  }

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a member reads their own bid this turn", async () => {
    const g = await roundsGroup();
    await bid(g.id, g.member, 0, 6);
    assert.deepEqual(await rowsAs(db, { as: "player", userId: g.member }, BIDS, [g.id]), [
      { user_id: g.member, turn: 0, amount: 6 },
    ]);
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("a member can't read the bid another player has in this turn", async () => {
    const g = await roundsGroup();
    await bid(g.id, g.host, 0, 11);
    await bid(g.id, g.guest, 0, 4);
    assert.deepEqual(await rowsAs(db, { as: "player", userId: g.member }, BIDS, [g.id]), []);
  });

  test("once a turn is over and everyone bid, each member still reads only their own bids", async () => {
    const g = await roundsGroup();
    for (const userId of [g.host, g.member, g.guest]) await bid(g.id, userId, 0, 3);
    await bid(g.id, g.member, 1, 5);
    const rows = await rowsAs<{ user_id: string; turn: number }>(db, { as: "player", userId: g.host }, BIDS, [g.id]);
    assert.deepEqual(
      rows.map((r) => [r.user_id, r.turn]),
      [[g.host, 0]],
    );
  });

  test("a visitor and a signed-in stranger read no bids, even in a finished group", async () => {
    const g = await roundsGroup("done");
    await bid(g.id, g.host, 0, 11);
    const stranger = await newPlayer(db);
    assert.deepEqual(await rowsAs(db, { as: "player", userId: stranger }, BIDS, [g.id]), [], "stranger");
    assert.deepEqual(await rowsAs(db, { as: "visitor" }, BIDS, [g.id]), [], "visitor");
  });

  test("a member can't place a bid directly (no insert permission)", async () => {
    const g = await roundsGroup();
    await assert.rejects(
      asCaller(db, { as: "player", userId: g.member }, (tx) =>
        tx.query(
          "insert into public.group_round_bids (match_id, user_id, turn, passed, amount) values ($1, $2, 0, false, 1)",
          [g.id, g.member],
        ),
      ),
      PERMISSION_DENIED,
    );
    assert.equal((await db.query("select 1 from public.group_round_bids where match_id = $1", [g.id])).rows.length, 0);
  });

  test("browsers may only read round bids: visitors and players hold select and nothing else", async () => {
    assert.deepEqual(await browserPrivileges(db, "public.group_round_bids"), ["anon:select", "authenticated:select"]);
  });
});
