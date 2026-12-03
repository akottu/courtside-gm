/**
 * Action: a player searches for other players by name (searchProfiles in
 * src/data/profiles.ts → PostgREST → `display_name ilike <pattern> or
 * username ilike <pattern>` on public.profiles, as the caller).
 *
 * What this file proves, in real Postgres (PGlite), without Docker:
 *  - the LIKE pattern the app builds matches literally in Postgres (the
 *    backslash escaping of %, _ and \ that profileSearchFilter relies on);
 *  - who may run the search: profiles are readable by signed-in players and
 *    signed-out visitors (row-level security and grants).
 * Everything that depends on PostgREST reading the filter (quotes, commas,
 * parentheses, `*`, excludeId, limit) is in tests/api/data/searchProfiles.test.ts,
 * against the real data API.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { profileSearchFilter } from "@/data/profiles";
import { asCaller, newPlayer, schemaDb, type Caller } from "../../helpers/db";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("profiles/searchProfiles", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Without closing, PGlite can keep the test process alive after the last test.
  after(async () => {
    await db.close();
  });

  /**
   * The LIKE pattern in the app's filter. The filter is one double-quoted value
   * on both columns; inside the quotes a backslash takes the next character
   * literally (how PostgREST reads it, proven end to end by the API test).
   */
  function likePatternFor(text: string): string {
    const filter = profileSearchFilter(text);
    const m = /^display_name\.ilike\."((?:[^"\\]|\\[\s\S])*)",username\.ilike\."\1"$/.exec(filter);
    assert.ok(m, `not a quoted ilike on both columns: ${filter}`);
    return m[1].replace(/\\([\s\S])/g, "$1");
  }

  /** Starting state: players with these display names (and usernames), returned in order. */
  async function playersNamed(...names: (string | { display: string; username: string })[]): Promise<string[]> {
    const ids: string[] = [];
    for (const n of names) {
      const id = await newPlayer(db);
      const [display, username] = typeof n === "string" ? [n, null] : [n.display, n.username];
      await db.query("update public.profiles set display_name = $2, username = $3 where id = $1", [
        id,
        display,
        username,
      ]);
      ids.push(id);
    }
    return ids;
  }

  /**
   * The action: the app's search for `text`, run as SQL as `caller` (a signed-in
   * player, the first of `among`, unless given), limited to `among` (this test's
   * players). Returns the ids that match, in the order of `among`.
   */
  async function search(text: string, among: string[], caller?: Caller): Promise<string[]> {
    const rows = await asCaller(db, caller ?? { as: "player", userId: among[0] }, (tx) =>
      tx.query<{ id: string }>(
        "select id from public.profiles where (display_name ilike $1 or username ilike $1) and id = any($2::uuid[])",
        [likePatternFor(text), among],
      ),
    );
    const found = new Set(rows.rows.map((r) => r.id));
    return among.filter((id) => found.has(id));
  }

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a plain name finds players whose display name or username contains it, ignoring case", async () => {
    const [jordan, byUsername, kobe] = await playersNamed(
      "Jordan B.",
      { display: "MJ", username: "mjordan23" },
      "Kobe B.",
    );
    assert.deepEqual(await search("JORDAN", [jordan, byUsername, kobe]), [jordan, byUsername]);
  });

  test("a signed-out visitor's search finds the same players (profiles are public)", async () => {
    const [a, b] = await playersNamed("Visitor Target", "Someone Else");
    assert.deepEqual(await search("target", [a, b], { as: "visitor" }), [a]);
  });

  // ── Sad path: wildcard characters must match literally ───────────────────────

  test("a % in the text matches a literal percent sign, not any characters", async () => {
    const [pct, digits] = await playersNamed("50% Shooter", "500 Shooter");
    assert.deepEqual(await search("50%", [pct, digits]), [pct]);
  });

  test("an _ in the text matches a literal underscore, not any one character", async () => {
    const [under, other] = await playersNamed("big_man", "bigXman");
    assert.deepEqual(await search("g_m", [under, other]), [under]);
  });

  test("text that is only wildcards finds only names containing those characters", async () => {
    const [pcts, unders, plain] = await playersNamed("100%% GM", "x__y", "Plain Name");
    assert.deepEqual(await search("%%", [pcts, unders, plain]), [pcts]);
    assert.deepEqual(await search("__", [pcts, unders, plain]), [unders]);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("a backslash in the text matches one literal backslash", async () => {
    const [one, none, two] = await playersNamed("a\\b", "ab", "a\\\\b");
    assert.deepEqual(await search("a\\b", [one, none, two]), [one]);
  });
});
