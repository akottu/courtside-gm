/**
 * Action: the one-time change db/changes/2026-12-27-1-courts-redone.sql, run on production after the deploy that
 * redoes courts to match the name colors, rings and banners: a set court named for a Premium gradient moves to that
 * court at the same tiers; the other set courts, and any Colors, built-style or story court, give back what they
 * cost; the eight retired teams' items give back their price; what's worn follows; everyone affected is told.
 *
 * Sad path: kept courts (teams, the SuperSonics and Bobcats, Premium, solids) and other cosmetics are left alone.
 * Invalid input: run a second time it changes nothing.
 */
import { afterEach, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { newPlayer, schemaDb } from "../../helpers/db";

const CHANGE = readFileSync("db/changes/2026-12-27-1-courts-redone.sql", "utf8");

describe("profiles/courtsRedoneChange", () => {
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
  const styleOf = async (id: string) => JSON.parse((await after(id)).avatar!.slice(6));

  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a set court named for a Premium gradient moves to that court at the same tiers, with nothing back", async () => {
    const id = await aPlayer(["court:set-inferno", "court:set-inferno@2", "header:inferno", "court:set-meadow"]);
    await db.exec(CHANGE);
    const p = await after(id);
    assert.deepEqual(p.owned, ["court:inferno", "court:inferno@2", "header:inferno", "court:citrus"]);
    assert.equal(p.coins, 1000);
    assert.match(p.notes[0], /became their Premium courts/);
  });

  test("the other set courts give back a quarter of the set's price per tier", async () => {
    const id = await aPlayer(["court:set-voltage", "court:set-voltage@2", "court:set-gold", "ring:SKY"]);
    await db.exec(CHANGE);
    const p = await after(id);
    assert.deepEqual([p.owned, p.coins], [["ring:SKY"], 1000 + 2500 + 3750 + 2500]);
    assert.match(p.notes[0], /refunded 8,750 coins/);
  });

  test("a Colors, built-style or story court gives back what it cost", async () => {
    const id = await aPlayer([
      "court:court-red",
      "court:court-red@2",
      "court:mix-checker",
      "court:usa",
      "court:gold@2",
    ]);
    await db.exec(CHANGE);
    const p = await after(id);
    assert.deepEqual([p.owned, p.coins], [[], 1000 + 500 + 1000 + 1500 + 10000 + 15000]);
  });

  test("a retired team's name color, ring, banner and court give back their price per tier", async () => {
    const id = await aPlayer(["color:VAN", "ring:CIN@2", "header:KEN", "court:VIR", "court:VIR@2"]);
    await db.exec(CHANGE);
    const p = await after(id);
    assert.deepEqual([p.owned, p.coins], [[], 1000 + 2500 + 3750 + 2500 + 2500 + 5000]);
  });

  test("already owning the Premium court a set court would move to: a quarter of that tier's set price back", async () => {
    const id = await aPlayer(["court:inferno", "court:set-inferno"]);
    await db.exec(CHANGE);
    const p = await after(id);
    assert.deepEqual([p.owned, p.coins], [["court:inferno"], 1000 + 2500]);
  });

  test("what's worn follows: a carried-over set court becomes its Premium court, a retired or built one and a retired team come off", async () => {
    const carried = await aPlayer(["court:set-neon", "court:set-neon@2"], 'style:{"d":"fog","k":"set-neon","kt":2}');
    const retired = await aPlayer(["court:set-dusk"], 'style:{"d":"fog","k":"set-dusk","c":"SKY"}');
    const built = await aPlayer(["court:mix-fade"], 'style:{"d":"fog","k":"mix-fade.red.red.red","kt":3}');
    const team = await aPlayer(["color:WSB", "ring:STL"], 'style:{"d":"fog","c":"WSB","ct":2,"r":"STL","h":"LAL"}');
    await db.exec(CHANGE);
    assert.deepEqual(await styleOf(carried), { d: "fog", k: "neon", kt: 2 });
    assert.deepEqual(await styleOf(retired), { d: "fog", c: "SKY" });
    assert.deepEqual(await styleOf(built), { d: "fog" });
    assert.deepEqual(await styleOf(team), { d: "fog", h: "LAL" });
  });

  test("wearing a retired team that wasn't bought (nothing to refund) still takes it off and says so", async () => {
    const id = await aPlayer([], 'style:{"d":"fog","k":"SYR"}');
    await db.exec(CHANGE);
    const p = await after(id);
    assert.deepEqual([await styleOf(id), p.coins], [{ d: "fog" }, 1000]);
    assert.match(p.notes[0], /back to your practice kit's/);
  });

  // ── Sad path ────────────────────────────────────────────────────────────────

  test("team courts (the SuperSonics and Bobcats too), Premium and solid courts and other cosmetics are left alone, and no one is told", async () => {
    const kept = ["court:LAL", "court:LAL@2", "court:SEA", "color:CHB", "court:aurora", "court:SKY@2", "header:sunset"];
    const id = await aPlayer(kept, 'style:{"d":"fog","k":"LAL","kt":2,"c":"CHB"}');
    await db.exec(CHANGE);
    const p = await after(id);
    assert.deepEqual(
      [p.owned, p.coins, p.avatar, p.notes],
      [kept, 1000, 'style:{"d":"fog","k":"LAL","kt":2,"c":"CHB"}', []],
    );
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("run a second time it changes nothing: the update is recorded as done", async () => {
    const id = await aPlayer(["court:set-spirit"]);
    await db.exec(CHANGE);
    await db.query("update public.profiles set purchased_cosmetics = $2 where id = $1", [id, ["court:set-lightning"]]);
    await db.exec(CHANGE);
    const p = await after(id);
    assert.deepEqual([p.owned, p.notes.length], [["court:set-lightning"], 1]);
  });
});
