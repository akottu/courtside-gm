/**
 * public.group_gauntlet_rounds (db/schema/05-groups.sql): in The Cut, every
 * finished round of every player (draft and series). Server only: RLS on, no
 * policies, no browser grants; players see results through
 * group_matches.gauntlet.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, schemaDb } from "../../helpers/db";
import { PERMISSION_DENIED, browserPrivileges, newGroup, rowsAs } from "../../helpers/dbTrust/matchesGroups";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("groups/groupGauntletRounds", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  const ROUNDS = "select user_id, round, series from public.group_gauntlet_rounds where match_id = $1";

  /** Starting state: The Cut with the host's first round finished. */
  async function cutWithRound(status = "active") {
    const g = await newGroup(db, { status, mode: "gauntlet" });
    await db.query(
      "insert into public.group_gauntlet_rounds (match_id, user_id, round, draft, series) values ($1, $2, 1, '{}', $3)",
      [g.id, g.host, JSON.stringify({ won: 4, lost: 1 })],
    );
    return g;
  }

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("the server reads a player's finished rounds", async () => {
    const g = await cutWithRound();
    assert.deepEqual(await rowsAs(db, { as: "server" }, ROUNDS, [g.id]), [
      { user_id: g.host, round: 1, series: { won: 4, lost: 1 } },
    ]);
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("a player is refused reading the finished rounds (permission denied)", async () => {
    const g = await cutWithRound();
    await assert.rejects(rowsAs(db, { as: "player", userId: g.host }, ROUNDS, [g.id]), PERMISSION_DENIED);
  });

  test("a visitor is refused reading a finished group's rounds (permission denied)", async () => {
    const g = await cutWithRound("done");
    await assert.rejects(rowsAs(db, { as: "visitor" }, ROUNDS, [g.id]), PERMISSION_DENIED);
  });

  test("a player can't record a round they didn't play (permission denied)", async () => {
    const g = await newGroup(db, { status: "active", mode: "gauntlet" });
    await assert.rejects(
      asCaller(db, { as: "player", userId: g.host }, (tx) =>
        tx.query(
          `insert into public.group_gauntlet_rounds (match_id, user_id, round, draft, series)
         values ($1, $2, 1, '{}', '{"won": 4, "lost": 0}')`,
          [g.id, g.host],
        ),
      ),
      PERMISSION_DENIED,
    );
    assert.deepEqual((await db.query(ROUNDS, [g.id])).rows, []);
  });

  test("visitors and players hold no privilege at all on The Cut's finished rounds", async () => {
    assert.deepEqual(await browserPrivileges(db, "public.group_gauntlet_rounds"), []);
  });
});
