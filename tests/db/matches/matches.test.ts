/**
 * public.matches (db/schema/04-matches.sql): who can read a head-to-head match,
 * that nobody but the server writes one, and the checks on status, format,
 * visibility and mode.
 *
 * Readers (db/DESIGN.md): its two players, its invitee, and any signed-in
 * player while a public one is `waiting` (the open-games list). A waiting
 * private match is only its host's and invitee's (decided 2026-12-03): joining
 * one by its code or link goes through peek_match, as visitors do.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { PERMISSION_DENIED, browserPrivileges, newCode, newMatch, rowsAs } from "../../helpers/dbTrust/matchesGroups";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("matches/matches", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  const READ_MATCH = "select id, state from public.matches where id = $1";

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("the host and the guest each read their active match, draft included", async () => {
    const m = await newMatch(db, { status: "active", state: { phase: "bidding" } });
    for (const userId of [m.host, m.guest!]) {
      const rows = await rowsAs(db, { as: "player", userId }, READ_MATCH, [m.id]);
      assert.deepEqual(rows, [{ id: m.id, state: { phase: "bidding" } }], userId === m.host ? "host" : "guest");
    }
  });

  test("the invited player still reads a challenge after it's cancelled", async () => {
    const invitee = await newPlayer(db);
    const m = await newMatch(db, { status: "cancelled", guest: null, invitee });
    const rows = await rowsAs(db, { as: "player", userId: invitee }, READ_MATCH, [m.id]);
    assert.equal(rows.length, 1);
  });

  test("any signed-in player reads a waiting public match (the open-games list)", async () => {
    const m = await newMatch(db, { status: "waiting", guest: null, visibility: "public" });
    const stranger = await newPlayer(db);
    const rows = await rowsAs(db, { as: "player", userId: stranger }, READ_MATCH, [m.id]);
    assert.equal(rows.length, 1);
  });

  test("the host and the invited player read a waiting private match, join code included", async () => {
    const invitee = await newPlayer(db);
    const m = await newMatch(db, { status: "waiting", guest: null, visibility: "private", invitee });
    for (const userId of [m.host, invitee]) {
      const rows = await rowsAs(db, { as: "player", userId }, "select id, code from public.matches where id = $1", [
        m.id,
      ]);
      assert.deepEqual(rows, [{ id: m.id, code: m.code }], userId === m.host ? "host" : "invitee");
    }
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  for (const status of ["active", "done", "forfeit", "cancelled"]) {
    test(`a signed-in player outside the match (${status}) can't read it`, async () => {
      const m = await newMatch(db, { status, visibility: "public" });
      const stranger = await newPlayer(db);
      assert.deepEqual(await rowsAs(db, { as: "player", userId: stranger }, READ_MATCH, [m.id]), []);
    });
  }

  test("a signed-in player outside a waiting private match can't read it or its join code", async () => {
    const invitee = await newPlayer(db);
    const m = await newMatch(db, { status: "waiting", guest: null, visibility: "private", invitee });
    const stranger = await newPlayer(db);
    assert.deepEqual(
      await rowsAs(db, { as: "player", userId: stranger }, "select id, code from public.matches where id = $1", [m.id]),
      [],
    );
    assert.deepEqual(
      await rowsAs(db, { as: "player", userId: stranger }, "select id from public.matches where code = $1", [m.code]),
      [],
      "nor find it by its code",
    );
  });

  test("a visitor reads no match at all, not even a waiting public one", async () => {
    const waiting = await newMatch(db, { status: "waiting", guest: null, visibility: "public" });
    const active = await newMatch(db, { status: "active", visibility: "public" });
    const rows = await rowsAs(db, { as: "visitor" }, "select id from public.matches where id in ($1, $2)", [
      waiting.id,
      active.id,
    ]);
    assert.deepEqual(rows, []);
  });

  test("a player can't make themselves the winner of their own match (no update permission)", async () => {
    const m = await newMatch(db, { status: "active" });
    await assert.rejects(
      asCaller(db, { as: "player", userId: m.guest! }, (tx) =>
        tx.query("update public.matches set winner_id = $1, status = 'done' where id = $2", [m.guest, m.id]),
      ),
      PERMISSION_DENIED,
    );
    const r = await db.query<{ status: string; winner_id: string | null }>(
      "select status, winner_id from public.matches where id = $1",
      [m.id],
    );
    assert.deepEqual(r.rows[0], { status: "active", winner_id: null });
  });

  test("a player can't create a match directly (no insert permission)", async () => {
    const host = await newPlayer(db);
    const code = newCode();
    await assert.rejects(
      asCaller(db, { as: "player", userId: host }, (tx) =>
        tx.query(
          "insert into public.matches (code, category, host_id, host_name) values ($1, 'modern-day', $2, 'Me')",
          [code, host],
        ),
      ),
      PERMISSION_DENIED,
    );
    assert.equal((await db.query("select 1 from public.matches where code = $1", [code])).rows.length, 0);
  });

  test("browsers may only read matches: visitors and players hold select and nothing else", async () => {
    assert.deepEqual(await browserPrivileges(db, "public.matches"), ["anon:select", "authenticated:select"]);
  });

  // ── Invalid input: the server writes a bad row ───────────────────────────────

  /** The server inserts a match with one column overridden; resolves to the error, or null. */
  async function insertWith(column: string, value: unknown): Promise<string | null> {
    const host = await newPlayer(db);
    return asCaller(db, { as: "server" }, async (tx) => {
      try {
        await tx.query(
          `insert into public.matches (code, category, host_id, host_name, ${column}) values ($1, 'modern-day', $2, 'H', $3)`,
          [newCode(), host, value],
        );
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : String(e);
      }
    });
  }

  test("the server can store a match with a known status, format, visibility and mode", async () => {
    assert.equal(await insertWith("status", "waiting"), null);
    assert.equal(await insertWith("format", "live"), null);
    assert.equal(await insertWith("visibility", "public"), null);
    assert.equal(await insertWith("mode", "mystery"), null);
    assert.equal(await insertWith("mode", null), null, "a match from before modes has no mode");
  });

  test("a match with an unknown status is refused", async () => {
    assert.match((await insertWith("status", "paused")) ?? "", /matches_status_valid/);
  });

  test("a match with an unknown format is refused", async () => {
    assert.match((await insertWith("format", "blitz")) ?? "", /matches_format_valid/);
  });

  test("a match with an unknown visibility is refused", async () => {
    assert.match((await insertWith("visibility", "friends")) ?? "", /matches_visibility_valid/);
  });

  test("a match in a mode head-to-head doesn't have (or a misspelled one) is refused", async () => {
    assert.match((await insertWith("mode", "gauntlet")) ?? "", /matches_mode_valid/);
    assert.match((await insertWith("mode", "Mystery")) ?? "", /matches_mode_valid/);
  });

  test("two matches can't share a join code", async () => {
    const first = await newMatch(db);
    const host = await newPlayer(db);
    await assert.rejects(
      db.query("insert into public.matches (code, category, host_id, host_name) values ($1, 'modern-day', $2, 'H')", [
        first.code,
        host,
      ]),
      /matches_code_key/,
    );
  });
});
