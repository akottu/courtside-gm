/**
 * public.group_round_bids (db/schema/05-groups.sql): in a rounds-format group
 * draft, each player's bid per turn. Policy "Members read their own and
 * their teammates' round bids": the bidder reads a bid and, in Tag Team, so do
 * the bidder's teammates (public.is_group_teammate); nobody else does, during the
 * turn or after it resolves (the outcome reaches them through
 * group_matches.state). Only the server writes bids.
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

  /** Starting state: a Tag Team draft, the host and a teammate on team 0, two players on team 1. */
  async function tagGroup() {
    const g = await newGroup(db, { status: "active", format: "rounds", mode: "tag-team" });
    const mate = await newPlayer(db);
    const [them1, them2] = [await newPlayer(db), await newPlayer(db)];
    for (const id of [mate, them1, them2]) await seat(db, g.id, id);
    const teams: [string, number][] = [
      [g.host, 0],
      [mate, 0],
      [them1, 1],
      [them2, 1],
    ];
    for (const [userId, team] of teams)
      await db.query("update public.group_members set team = $3 where match_id = $1 and user_id = $2", [
        g.id,
        userId,
        team,
      ]);
    return { ...g, mate, them1, them2 };
  }

  test("in Tag Team, a member reads their teammate's bid on the player up, as well as their own", async () => {
    const g = await tagGroup();
    await bid(g.id, g.host, 0, 4);
    await bid(g.id, g.mate, 0, 7);
    const rows = await rowsAs<{ user_id: string; amount: number }>(db, { as: "player", userId: g.host }, BIDS, [g.id]);
    assert.deepEqual(
      rows.map((r) => [r.user_id, r.amount]).sort(),
      [
        [g.host, 4],
        [g.mate, 7],
      ].sort(),
    );
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("in Tag Team, a member can't read the other team's bids", async () => {
    const g = await tagGroup();
    await bid(g.id, g.them1, 0, 9);
    await bid(g.id, g.them2, 0, 2);
    assert.deepEqual(await rowsAs(db, { as: "player", userId: g.host }, BIDS, [g.id]), []);
    assert.deepEqual(
      (await rowsAs<{ user_id: string }>(db, { as: "player", userId: g.them1 }, BIDS, [g.id]))
        .map((r) => r.user_id)
        .sort(),
      [g.them1, g.them2].sort(),
      "the other team reads its own two",
    );
  });

  test("a teammate in another Tag Team game can't read this game's bids", async () => {
    const g = await tagGroup();
    const other = await tagGroup();
    await bid(g.id, g.mate, 0, 5);
    assert.deepEqual(await rowsAs(db, { as: "player", userId: other.host }, BIDS, [g.id]), []);
  });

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
