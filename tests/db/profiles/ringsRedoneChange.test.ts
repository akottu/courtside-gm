/**
 * Action: the one-time change db/changes/2026-12-26-2-rings-redone.sql, run on production after the deploy that
 * redoes rings to match the name colors: a retired Colors ring moves to its family's solid at the same tiers, with
 * back what was paid over the solid's price (or all of it when that solid tier is already owned); a retired Premium
 * ring gives back a quarter of its set's price per tier; what's worn follows; everyone affected is told.
 *
 * Sad path: kept rings (teams, kits, the Premium rings that kept their ids) and other cosmetics are left alone.
 * Invalid input: run a second time it changes nothing.
 */
import { afterEach, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { newPlayer, schemaDb } from "../../helpers/db";

const CHANGE = readFileSync("db/changes/2026-12-26-2-rings-redone.sql", "utf8");

describe("profiles/ringsRedoneChange", () => {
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

  test("a metallic ring at tiers I to III becomes its family's solid at I to III, with back what it cost over the solid's", async () => {
    // Cherry is red metallic: 1,000 + 2,000 + 4,000 paid; Hot Hand is 1,000 + 1,500 + 2,000.
    const id = await aPlayer(["ring:cherry", "ring:cherry@2", "ring:cherry@3", "color:SKY"]);
    await db.exec(CHANGE);
    const p = await after(id);
    assert.deepEqual(p.owned, ["ring:HOTRED", "ring:HOTRED@2", "ring:HOTRED@3", "color:SKY"]);
    assert.equal(p.coins, 1000 + 0 + 500 + 2000);
    assert.equal(p.notes.length, 1);
    assert.match(p.notes[0], /refunded 2,500 coins/);
  });

  test("a solid-finish ring cheaper than the new solid moves over with nothing back", async () => {
    const id = await aPlayer(["ring:green-solid"]);
    await db.exec(CHANGE);
    const p = await after(id);
    assert.deepEqual([p.owned, p.coins], [["ring:TOXIC"], 1000]);
    assert.match(p.notes[0], /moved to the matching solid ring/);
  });

  test("two rings of one family: the first moves, the second (its solid tier already owned) comes back in full", async () => {
    // Toxic is green swirl (1,000 for I); Jade is green deep (1,000 for I).
    const id = await aPlayer(["ring:toxic", "ring:jade"]);
    await db.exec(CHANGE);
    const p = await after(id);
    assert.deepEqual([p.owned, p.coins], [["ring:TOXIC"], 1000 + 0 + 1000]);
  });

  test("a retired Premium ring gives back a quarter of its set's price per tier; its banner and court stay", async () => {
    const id = await aPlayer(["ring:voltage", "ring:voltage@2", "header:set-voltage", "court:set-voltage"]);
    await db.exec(CHANGE);
    const p = await after(id);
    assert.deepEqual([p.owned, p.coins], [["header:set-voltage", "court:set-voltage"], 1000 + 2500 + 3750]);
  });

  test("what's worn follows: a retired Colors ring becomes its solid (same tier), a retired Premium ring comes off", async () => {
    const colors = await aPlayer(["ring:ocean", "ring:ocean@2"], 'style:{"d":"fog","r":"ocean","rt":2,"c":"SKY"}');
    const premium = await aPlayer(["ring:spirit"], 'style:{"d":"fog","r":"spirit","rt":2}');
    await db.exec(CHANGE);
    assert.deepEqual(JSON.parse((await after(colors)).avatar!.slice(6)), { d: "fog", r: "DEEPBLUE", rt: 2, c: "SKY" });
    assert.deepEqual(JSON.parse((await after(premium)).avatar!.slice(6)), { d: "fog" });
  });

  // ── Sad path ────────────────────────────────────────────────────────────────

  test("team, kit and kept Premium rings and every other cosmetic are left alone, and no one is told anything", async () => {
    const kept = ["ring:LAL", "ring:LAL@2", "ring:inferno", "ring:citrus@2", "color:cherry", "court:BOS"];
    const id = await aPlayer(kept, 'style:{"d":"fog","r":"inferno"}');
    await db.exec(CHANGE);
    const p = await after(id);
    assert.deepEqual([p.owned, p.coins, p.avatar, p.notes], [kept, 1000, 'style:{"d":"fog","r":"inferno"}', []]);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("run a second time it changes nothing: the update is recorded as done", async () => {
    const id = await aPlayer(["ring:cherry"]);
    await db.exec(CHANGE);
    await db.query("update public.profiles set purchased_cosmetics = $2 where id = $1", [id, ["ring:ruby"]]);
    await db.exec(CHANGE);
    const p = await after(id);
    assert.deepEqual([p.owned, p.notes.length], [["ring:ruby"], 1]);
  });
});
