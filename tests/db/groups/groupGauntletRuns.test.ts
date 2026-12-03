/**
 * public.group_gauntlet_runs (db/schema/05-groups.sql): in The Cut, each
 * player's current run (their draft in progress). Server only: RLS on, no
 * policies, no browser grants. Players see the round's outcome through
 * group_matches.gauntlet, never another player's draft as it's being built.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { PERMISSION_DENIED, browserPrivileges, newGroup, rowsAs, seat } from "../../helpers/dbTrust/matchesGroups";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("groups/groupGauntletRuns", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  const RUNS = "select user_id, round, draft from public.group_gauntlet_runs where match_id = $1";

  /** Starting state: The Cut under way, the host's run in round 2. */
  async function cutWithRun() {
    const g = await newGroup(db, { status: "active", mode: "gauntlet" });
    const member = await newPlayer(db);
    await seat(db, g.id, member);
    await db.query("insert into public.group_gauntlet_runs (match_id, user_id, round, draft) values ($1, $2, 2, $3)", [
      g.id,
      g.host,
      JSON.stringify({ roster: ["run-secret"] }),
    ]);
    return { ...g, member };
  }

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("the server reads a player's current run", async () => {
    const g = await cutWithRun();
    assert.deepEqual(await rowsAs(db, { as: "server" }, RUNS, [g.id]), [
      { user_id: g.host, round: 2, draft: { roster: ["run-secret"] } },
    ]);
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("a player is refused reading even their own run (permission denied)", async () => {
    const g = await cutWithRun();
    await assert.rejects(rowsAs(db, { as: "player", userId: g.host }, RUNS, [g.id]), PERMISSION_DENIED);
  });

  test("another member and a visitor are refused reading the runs (permission denied)", async () => {
    const g = await cutWithRun();
    await assert.rejects(rowsAs(db, { as: "player", userId: g.member }, RUNS, [g.id]), PERMISSION_DENIED);
    await assert.rejects(rowsAs(db, { as: "visitor" }, RUNS, [g.id]), PERMISSION_DENIED);
  });

  test("a player can't skip ahead a round by editing their run (permission denied)", async () => {
    const g = await cutWithRun();
    await assert.rejects(
      asCaller(db, { as: "player", userId: g.host }, (tx) =>
        tx.query("update public.group_gauntlet_runs set round = 5 where match_id = $1 and user_id = $2", [
          g.id,
          g.host,
        ]),
      ),
      PERMISSION_DENIED,
    );
    const r = await db.query("select round from public.group_gauntlet_runs where match_id = $1", [g.id]);
    assert.deepEqual(r.rows, [{ round: 2 }]);
  });

  test("visitors and players hold no privilege at all on The Cut's runs", async () => {
    assert.deepEqual(await browserPrivileges(db, "public.group_gauntlet_runs"), []);
  });
});
