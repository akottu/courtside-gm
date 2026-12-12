/**
 * Action: a visitor or player opens /u/<username>, which calls
 * get_profile_by_username(uname) (src/data/profiles.ts profileIdByUsername).
 *
 * db/schema/01-profiles.sql: open to visitors and players by design; it
 * returns only the public card (id, display name, avatar, username, GM title
 * and reason), matching `lower(trim(uname))` exactly, or null.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, schemaDb, type Caller } from "../../helpers/db";
import { playerWith } from "../../helpers/dbTrust/profilesEconomy";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("profiles/getProfileByUsername", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  /** The action: get_profile_by_username(uname) as `caller`. */
  async function lookUp(caller: Caller, uname: string | null): Promise<unknown> {
    const r = await asCaller(db, caller, (tx) =>
      tx.query<{ card: unknown }>("select public.get_profile_by_username($1) as card", [uname]),
    );
    return r.rows[0].card;
  }

  /** Starting state: a player with a unique lowercase username, coins, purchases and a title. */
  async function aPlayerWithUsername(): Promise<{ id: string; username: string }> {
    const username = `fan${randomUUID().slice(0, 8)}`;
    const id = await playerWith(db, {
      display_name: "Big Fan",
      avatar_url: 'style:{"d":"harbor"}',
      username,
      coins: 4321,
      purchased_pools: ["all-time"],
      gm_title: "The Architect",
      gm_title_reason: "Built three champions",
      streak_count: 9,
    });
    return { id, username };
  }

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a visitor looking up a username gets only that player's public card", async () => {
    const { id, username } = await aPlayerWithUsername();
    assert.deepEqual(await lookUp({ as: "visitor" }, username), {
      id,
      display_name: "Big Fan",
      avatar_url: 'style:{"d":"harbor"}',
      username,
      gm_title: "The Architect",
      gm_title_reason: "Built three champions",
    });
  });

  test("a signed-in player finds a username typed with capitals and spaces around it", async () => {
    const { id, username } = await aPlayerWithUsername();
    const card = (await lookUp({ as: "player", userId: randomUUID() }, `  ${username.toUpperCase()} `)) as {
      id: string;
    };
    assert.equal(card?.id, id);
  });

  // ── Sad path ──────────────────────────────────────────────────────────────────
  // n/a for permission: visitors and players may call it by design (public profile pages).

  test("a username nobody has returns null", async () => {
    assert.equal(await lookUp({ as: "visitor" }, `nobody${randomUUID().slice(0, 8)}`), null);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("a LIKE pattern is matched literally and finds no one", async () => {
    await aPlayerWithUsername();
    assert.equal(await lookUp({ as: "visitor" }, "fan%"), null);
  });

  test("an empty or missing username returns null", async () => {
    await aPlayerWithUsername();
    assert.deepEqual([await lookUp({ as: "visitor" }, ""), await lookUp({ as: "visitor" }, null)], [null, null]);
  });
});
