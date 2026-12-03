/**
 * public.match_hints (db/schema/04-matches.sql): the Mystery hints a player
 * bought on each turn. Policy "Players read own hints": only the buyer reads
 * them (the opponent must not learn what was bought or revealed). Only the
 * server writes them.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { PERMISSION_DENIED, browserPrivileges, newMatch, rowsAs } from "../../helpers/dbTrust/matchesGroups";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("matches/matchHints", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  const HINTS_IN_MATCH = "select user_id, revealed, spent from public.match_hints where match_id = $1";

  /** Starting state: a Mystery match where the host has bought a hint this turn. */
  async function mysteryWithHostHint() {
    const m = await newMatch(db, { mode: "mystery" });
    await db.query(
      "insert into public.match_hints (match_id, user_id, turn, revealed, spent) values ($1, $2, 0, $3, 2)",
      [m.id, m.host, JSON.stringify({ position: "PG" })],
    );
    return m;
  }

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a player reads the hints they bought", async () => {
    const m = await mysteryWithHostHint();
    const rows = await rowsAs(db, { as: "player", userId: m.host }, HINTS_IN_MATCH, [m.id]);
    assert.deepEqual(rows, [{ user_id: m.host, revealed: { position: "PG" }, spent: 2 }]);
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("the opponent can't read the hints the other player bought", async () => {
    const m = await mysteryWithHostHint();
    assert.deepEqual(await rowsAs(db, { as: "player", userId: m.guest! }, HINTS_IN_MATCH, [m.id]), []);
  });

  test("a player outside the match and a visitor read none of its hints", async () => {
    const m = await mysteryWithHostHint();
    const stranger = await newPlayer(db);
    assert.deepEqual(await rowsAs(db, { as: "player", userId: stranger }, HINTS_IN_MATCH, [m.id]), [], "stranger");
    assert.deepEqual(await rowsAs(db, { as: "visitor" }, HINTS_IN_MATCH, [m.id]), [], "visitor");
  });

  test("a player can't give themselves a hint for free (no insert permission)", async () => {
    const m = await newMatch(db, { mode: "mystery" });
    await assert.rejects(
      asCaller(db, { as: "player", userId: m.guest! }, (tx) =>
        tx.query(
          `insert into public.match_hints (match_id, user_id, turn, revealed, spent) values ($1, $2, 0, '{"rating": 95}', 0)`,
          [m.id, m.guest],
        ),
      ),
      PERMISSION_DENIED,
    );
    assert.equal((await db.query("select 1 from public.match_hints where match_id = $1", [m.id])).rows.length, 0);
  });

  test("browsers may only read hints: visitors and players hold select and nothing else", async () => {
    assert.deepEqual(await browserPrivileges(db, "public.match_hints"), ["anon:select", "authenticated:select"]);
  });
});
