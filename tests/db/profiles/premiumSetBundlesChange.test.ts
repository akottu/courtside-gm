/**
 * Action: the one-time change db/changes/2026-12-13-2-premium-set-bundles.sql, run on production around the deploy
 * that sells each Premium set as one: whoever owns a piece of a set (its name color, ring, banner or court) gets
 * the rest of it, at the highest tier they own of any piece and every tier below.
 */
import { afterEach, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { newPlayer, schemaDb } from "../../helpers/db";

const CHANGE = readFileSync("db/changes/2026-12-13-2-premium-set-bundles.sql", "utf8");

describe("profiles/premiumSetBundlesChange", () => {
  // A database of its own for each test: the change runs once per database.
  let db: PGlite;
  beforeEach(async () => {
    db = await schemaDb();
  });
  afterEach(() => db.close());

  /** Starting state: a player who owns these. */
  async function aPlayer(owned: string[]): Promise<string> {
    const id = await newPlayer(db);
    await db.query("update public.profiles set purchased_cosmetics = $2 where id = $1", [id, owned]);
    return id;
  }
  const owned = async (id: string) =>
    (await db.query<{ c: string[] }>("select purchased_cosmetics c from public.profiles where id = $1", [id])).rows[0]
      .c;

  test("one piece of a set brings the other three; a piece at tier II brings all four at tiers I and II", async () => {
    const ringOnly = await aPlayer(["ring:cherry", "ring:dynasty"]);
    const upgraded = await aPlayer(["color:voltage", "color:voltage@2"]);
    await db.exec(CHANGE);
    assert.deepEqual([...(await owned(ringOnly))].sort(), [
      "color:dynasty",
      "court:set-dynasty",
      "header:set-dynasty",
      "ring:cherry",
      "ring:dynasty",
    ]);
    assert.deepEqual([...(await owned(upgraded))].sort(), [
      ...["color:voltage", "color:voltage@2", "court:set-voltage", "court:set-voltage@2"],
      ...["header:set-voltage", "header:set-voltage@2", "ring:voltage", "ring:voltage@2"],
    ]);
  });

  test("pieces of two sets bring both sets; a set's ring under its own id (Meadow's citrus) counts", async () => {
    const id = await aPlayer(["ring:citrus", "color:GOLD"]);
    await db.exec(CHANGE);
    assert.deepEqual([...(await owned(id))].sort(), [
      ...["color:GOLD", "color:meadow", "court:set-gold", "court:set-meadow"],
      ...["header:set-gold", "header:set-meadow", "ring:championship", "ring:citrus"],
    ]);
  });

  test("a story court, a scene banner or a plain ring with a set's name isn't a piece: nothing is added", async () => {
    const id = await aPlayer(["court:gold", "header:sunset", "header:aurora", "ring:rose_gold", "court:BOS"]);
    await db.exec(CHANGE);
    assert.deepEqual(await owned(id), ["court:gold", "header:sunset", "header:aurora", "ring:rose_gold", "court:BOS"]);
  });

  test("run a second time it changes nothing: the update is recorded as done", async () => {
    const id = await aPlayer(["ring:neon"]);
    await db.exec(CHANGE);
    await db.query("update public.profiles set purchased_cosmetics = $2 where id = $1", [id, ["ring:prism"]]);
    await db.exec(CHANGE);
    assert.deepEqual(await owned(id), ["ring:prism"]);
  });
});
