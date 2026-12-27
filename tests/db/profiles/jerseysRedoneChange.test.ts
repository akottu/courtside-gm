/**
 * Action: the one-time change db/changes/2026-12-27-2-jerseys-redone.sql, run on production after the deploy that
 * redoes jerseys (a jersey's five tiers are now its kits): each team kit bought ("uniform:<team>:<kit>") comes off and
 * gives back its price, the kit worn comes off, and everyone refunded is told.
 *
 * Sad path: jerseys, their tiers and other cosmetics are left alone, and so is a player with no kit.
 * Invalid input: run a second time it changes nothing.
 */
import { afterEach, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { COINS } from "@/domain/progression/coins";
import { newPlayer, schemaDb } from "../../helpers/db";

const CHANGE = readFileSync("db/changes/2026-12-27-2-jerseys-redone.sql", "utf8");
const KIT = COINS.TEAM_KIT_PRICE;

describe("profiles/jerseysRedoneChange", () => {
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

  test("each team kit bought comes off and gives back its price, and the player is told", async () => {
    const id = await aPlayer(["jersey:12", "uniform:lakers:alt", "uniform:lakers:home", "ring:SKY"]);
    await db.exec(CHANGE);
    const p = await after(id);
    assert.deepEqual([p.owned, p.coins], [["jersey:12", "ring:SKY"], 1000 + 2 * KIT]);
    assert.equal(p.notes.length, 1);
    assert.match(p.notes[0], /refunded 2,000 coins/);
  });

  test("the kit worn comes off and the jersey stays on, at its tier", async () => {
    const id = await aPlayer(
      ["jersey:12", "jersey:12@2", "uniform:lakers:alt"],
      'style:{"a":"jersey:12:Lakers","at":2,"u":"alt","r":"SKY"}',
    );
    await db.exec(CHANGE);
    assert.deepEqual(JSON.parse((await after(id)).avatar!.slice(6)), { a: "jersey:12:Lakers", at: 2, r: "SKY" });
  });

  // ── Sad path ────────────────────────────────────────────────────────────────

  test("a player with no kit keeps everything and isn't told anything", async () => {
    const style = 'style:{"a":"jersey:c-SKY","n":"23"}';
    const id = await aPlayer(["jersey:1", "jersey:1@3", "jersey:c-SKY"], style);
    await db.exec(CHANGE);
    const p = await after(id);
    assert.deepEqual(
      [p.owned, p.coins, p.avatar, p.notes],
      [["jersey:1", "jersey:1@3", "jersey:c-SKY"], 1000, style, []],
    );
  });

  test("a kit worn but never bought comes off with nothing back and no notification", async () => {
    const id = await aPlayer([], 'style:{"a":"jersey:12:Lakers","u":"home"}');
    await db.exec(CHANGE);
    const p = await after(id);
    assert.deepEqual([p.avatar, p.coins, p.notes], ['style:{"a": "jersey:12:Lakers"}', 1000, []]);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("run a second time it changes nothing", async () => {
    const id = await aPlayer(["uniform:lakers:alt"]);
    await db.exec(CHANGE);
    await db.query("update public.profiles set purchased_cosmetics = array['uniform:celtics:alt'] where id = $1", [id]);
    await db.exec(CHANGE);
    const p = await after(id);
    assert.deepEqual([p.owned, p.coins, p.notes.length], [["uniform:celtics:alt"], 1000 + KIT, 1]);
  });
});
