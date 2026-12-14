/**
 * Action: the one-time change db/changes/2026-12-13-1-premium-sets.sql, run on production before the deploy that
 * brings in the Premium sets: the fire rings Flame, Magma and Solar fold into the Inferno set's ring, owned (at
 * the same tiers) and worn.
 */
import { afterEach, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { newPlayer, schemaDb } from "../../helpers/db";

const CHANGE = readFileSync("db/changes/2026-12-13-1-premium-sets.sql", "utf8");

describe("profiles/premiumSetsChange", () => {
  // A database of its own for each test: the change runs once per database.
  let db: PGlite;
  beforeEach(async () => {
    db = await schemaDb();
  });
  afterEach(() => db.close());

  /** Starting state: a player who owns and wears these. */
  async function aPlayer(owned: string[], style: string): Promise<string> {
    const id = await newPlayer(db);
    await db.query("update public.profiles set purchased_cosmetics = $2, avatar_url = $3 where id = $1", [
      id,
      owned,
      style,
    ]);
    return id;
  }
  const read = async (id: string) =>
    (
      await db.query<{ purchased_cosmetics: string[]; avatar_url: string }>(
        "select purchased_cosmetics, avatar_url from public.profiles where id = $1",
        [id],
      )
    ).rows[0];

  test("an owned fire ring becomes the Inferno ring at the same tiers, once, and one worn is worn as Inferno", async () => {
    const id = await aPlayer(
      ["ring:flame", "ring:flame@2", "ring:inferno", "color:SUNSET"],
      'style:{"a":"jersey:23","r":"magma","rt":2}',
    );
    await db.exec(CHANGE);
    const after = await read(id);
    assert.deepEqual([...after.purchased_cosmetics].sort(), ["color:SUNSET", "ring:inferno", "ring:inferno@2"]);
    assert.deepEqual(JSON.parse(after.avatar_url.slice(6)), { a: "jersey:23", r: "inferno", rt: 2 });
  });

  test("anyone without a fire ring is left as they were", async () => {
    const id = await aPlayer(["ring:cherry", "court:BOS"], 'style:{"r":"cherry"}');
    await db.exec(CHANGE);
    assert.deepEqual(await read(id), {
      purchased_cosmetics: ["ring:cherry", "court:BOS"],
      avatar_url: 'style:{"r":"cherry"}',
    });
  });

  test("run a second time it changes nothing, and a picture that isn't a style is left alone", async () => {
    const id = await aPlayer(["ring:solar"], "jersey:23");
    await db.exec(CHANGE);
    assert.deepEqual(await read(id), { purchased_cosmetics: ["ring:inferno"], avatar_url: "jersey:23" });
    // The update is recorded as done: a fire ring bought since (by an old page, say) isn't touched again.
    await db.query("update public.profiles set purchased_cosmetics = $2 where id = $1", [id, ["ring:flame"]]);
    await db.exec(CHANGE);
    assert.deepEqual(await read(id), { purchased_cosmetics: ["ring:flame"], avatar_url: "jersey:23" });
  });
});
