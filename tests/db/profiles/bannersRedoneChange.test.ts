/**
 * Action: the one-time change db/changes/2026-12-26-3-banners-redone.sql, run on production after the deploy that
 * redoes banners to match the name colors and rings: a set banner named for a Premium gradient moves to that banner
 * at the same tiers; the other set banners, and any Colors, built-style or Drift banner, give back what they cost;
 * what's worn follows; everyone affected is told.
 *
 * Sad path: kept banners (teams, kits, a scene banner's id that's a Premium gradient's now) and other cosmetics are
 * left alone. Invalid input: run a second time it changes nothing.
 */
import { afterEach, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { newPlayer, schemaDb } from "../../helpers/db";

const CHANGE = readFileSync("db/changes/2026-12-26-3-banners-redone.sql", "utf8");

describe("profiles/bannersRedoneChange", () => {
  // A database of its own for each test: the change runs once per database.
  let db: PGlite;
  beforeEach(async () => {
    db = await schemaDb();
  });
  afterEach(() => db.close());

  /** Starting state: a player who owns these, wears this and has 1,000 coins. */
  async function aPlayer(owned: string[], avatar: string | null = null): Promise<string> {
    const id = await newPlayer(db);
    await db.query("update public.profiles set purchased_cosmetics = $2, avatar_url = $3, coins = 1000 where id = $1", [
      id,
      owned,
      avatar,
    ]);
    return id;
  }
  const after = async (id: string) =>
    (
      await db.query<{ owned: string[]; coins: number; avatar: string | null; notes: string[] }>(
        `select purchased_cosmetics owned, coins, avatar_url avatar,
           array(select body from public.in_app_notifications n where n.user_id = p.id) notes
         from public.profiles p where id = $1`,
        [id],
      )
    ).rows[0];

  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a set banner named for a Premium gradient moves to that banner at the same tiers, with nothing back", async () => {
    const id = await aPlayer(["header:set-inferno", "header:set-inferno@2", "court:set-inferno", "header:set-meadow"]);
    await db.exec(CHANGE);
    const p = await after(id);
    assert.deepEqual(p.owned, ["header:inferno", "header:inferno@2", "court:set-inferno", "header:citrus"]);
    assert.equal(p.coins, 1000);
    assert.match(p.notes[0], /became their Premium banners/);
  });

  test("the other set banners give back a quarter of the set's price per tier; their court stays", async () => {
    const id = await aPlayer(["header:set-voltage", "header:set-voltage@2", "court:set-voltage", "header:set-gold"]);
    await db.exec(CHANGE);
    const p = await after(id);
    assert.deepEqual([p.owned, p.coins], [["court:set-voltage"], 1000 + 2500 + 3750 + 2500]);
    assert.match(p.notes[0], /refunded 8,750 coins/);
  });

  test("a Colors, built-style or Drift banner gives back what it cost", async () => {
    const id = await aPlayer(["header:band-red", "header:band-red@2", "header:mix-blend3", "header:band-lava"]);
    await db.exec(CHANGE);
    const p = await after(id);
    assert.deepEqual([p.owned, p.coins], [[], 1000 + 500 + 1000 + 1500 + 10000]);
  });

  test("already owning the Premium banner a set banner would move to: a quarter of that tier's set price back", async () => {
    const id = await aPlayer(["header:inferno", "header:set-inferno"]);
    await db.exec(CHANGE);
    const p = await after(id);
    assert.deepEqual([p.owned, p.coins], [["header:inferno"], 1000 + 2500]);
  });

  test("what's worn follows: a carried-over set banner becomes its Premium banner, a retired or built one comes off", async () => {
    const carried = await aPlayer(["header:set-neon", "header:set-neon@2"], 'style:{"d":"fog","h":"set-neon","ht":2}');
    const retired = await aPlayer(["header:set-dusk"], 'style:{"d":"fog","h":"set-dusk","c":"SKY"}');
    const built = await aPlayer(["header:mix-blend"], 'style:{"d":"fog","h":"mix-blend.red.purple","ht":3}');
    await db.exec(CHANGE);
    assert.deepEqual(JSON.parse((await after(carried)).avatar!.slice(6)), { d: "fog", h: "neon", ht: 2 });
    assert.deepEqual(JSON.parse((await after(retired)).avatar!.slice(6)), { d: "fog", c: "SKY" });
    assert.deepEqual(JSON.parse((await after(built)).avatar!.slice(6)), { d: "fog" });
  });

  // ── Sad path ────────────────────────────────────────────────────────────────

  test("team, kit and Premium banners (aurora and sunset included) and other cosmetics are left alone, and no one is told", async () => {
    const kept = ["header:LAL", "header:LAL@2", "header:aurora", "header:sunset@2", "court:set-inferno", "ring:SKY"];
    const id = await aPlayer(kept, 'style:{"d":"fog","h":"LAL","ht":2}');
    await db.exec(CHANGE);
    const p = await after(id);
    assert.deepEqual([p.owned, p.coins, p.avatar, p.notes], [kept, 1000, 'style:{"d":"fog","h":"LAL","ht":2}', []]);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("run a second time it changes nothing: the update is recorded as done", async () => {
    const id = await aPlayer(["header:set-spirit"]);
    await db.exec(CHANGE);
    await db.query("update public.profiles set purchased_cosmetics = $2 where id = $1", [id, ["header:set-lightning"]]);
    await db.exec(CHANGE);
    const p = await after(id);
    assert.deepEqual([p.owned, p.notes.length], [["header:set-lightning"], 1]);
  });
});
