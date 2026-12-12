/**
 * Action: a new account is created (Supabase's sign-in service inserts into
 * auth.users), and db/schema/01-profiles.sql's trigger makes the player's profile.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, schemaDb } from "../../helpers/db";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("profiles/signUp", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  /** The action: an account row, as the sign-in service writes it. Returns the new id. */
  async function signUp(meta: Record<string, string> | null, email: string | null): Promise<string> {
    const id = randomUUID();
    await db.query("insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)", [
      id,
      email,
      meta === null ? null : JSON.stringify(meta),
    ]);
    return id;
  }

  async function profileOf(id: string) {
    const r = await db.query<{ display_name: string; avatar_url: string | null }>(
      "select display_name, avatar_url from public.profiles where id = $1",
      [id],
    );
    return r.rows;
  }

  // ── Happy path ────────────────────────────────────────────────────────────────

  /** A new account's look: one of the eight practice kits, and nothing else (src/domain/progression/practiceKits). */
  const KIT_LOOK = /^style:\{"d" ?: ?"(fog|tan|ochre|brick|plum|harbor|pine|moss)"\}$/;

  test("signing up with a full name makes one profile showing the first name and last initial", async () => {
    const id = await signUp({ full_name: "Jordan Baker", avatar_url: "https://example.test/a.png" }, "j@example.test");
    const rows = await profileOf(id);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].display_name, "Jordan B.");
    assert.match(rows[0].avatar_url ?? "", KIT_LOOK, "a practice kit, never the sign-in photo");
  });

  test("new accounts are spread over the practice kits at random", async () => {
    const kits = new Set<string>();
    for (let i = 0; i < 40; i++)
      kits.add((await profileOf(await signUp({ full_name: "Kit Test" }, null)))[0].avatar_url!);
    assert.ok(kits.size >= 4, `${kits.size} different kits in 40 sign-ups`);
  });

  test("a one-word name is shown as it is", async () => {
    const id = await signUp({ full_name: "Shaq" }, "s@example.test");
    assert.equal((await profileOf(id))[0].display_name, "Shaq");
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("a signed-in player can't create a profile for another account", async () => {
    const someoneElse = randomUUID();
    await assert.rejects(
      asCaller(db, { as: "player", userId: randomUUID() }, (tx) =>
        tx.query("insert into public.profiles (id, display_name) values ($1, 'Fake')", [someoneElse]),
      ),
      /permission denied|row-level security/,
    );
    assert.deepEqual(await profileOf(someoneElse), []);
  });

  test("visitors and players have no permission to run the sign-up function", async () => {
    // Ending state checked directly: a trigger function can't be called by hand anyway, so an error from
    // calling it wouldn't prove the grant was revoked. The privilege itself must be off.
    const r = await db.query<{ anon: boolean; authenticated: boolean }>(
      `select has_function_privilege('anon', 'public.handle_new_user()', 'execute') as anon,
            has_function_privilege('authenticated', 'public.handle_new_user()', 'execute') as authenticated`,
    );
    assert.deepEqual(r.rows[0], { anon: false, authenticated: false });
  });

  // ── Invalid or missing input ─────────────────────────────────────────────────

  test("with no name in the sign-up details, the profile uses the email's name", async () => {
    const id = await signUp({}, "courtside.fan@example.test");
    assert.equal((await profileOf(id))[0].display_name, "courtside.fan");
  });

  test("with blank name fields and no email, the profile is called GM", async () => {
    const id = await signUp({ full_name: "", name: "" }, null);
    const rows = await profileOf(id);
    assert.equal(rows[0].display_name, "GM");
    assert.match(rows[0].avatar_url ?? "", KIT_LOOK);
  });

  test("with no sign-up details at all, the account still gets a profile", async () => {
    const id = await signUp(null, null);
    assert.equal((await profileOf(id)).length, 1);
  });

  test("a name too long for the 24-character rule is cut, keeping the last initial, and the sign-up goes through", async () => {
    const id = await signUp({ full_name: "Bartholomewchristophersonsmith Jones" }, "b@example.test");
    const [profile] = await profileOf(id);
    assert.equal(profile.display_name, "Bartholomewchristophe J.");
    assert.ok(profile.display_name.length <= 24);
  });

  test("an email name too long for the rule is cut to 24 characters", async () => {
    const id = await signUp({}, `${"a".repeat(40)}@example.test`);
    assert.equal((await profileOf(id))[0].display_name, "a".repeat(24));
  });

  test("a name of spaces or one letter becomes GM rather than blocking the sign-up", async () => {
    const blank = await signUp({ full_name: "   " }, null);
    const oneLetter = await signUp({ full_name: "X" }, "x@example.test");
    assert.equal((await profileOf(blank))[0].display_name, "GM");
    assert.equal((await profileOf(oneLetter))[0].display_name, "GM");
  });
});
