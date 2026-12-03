// Naming a player in the Starting Five Grid (playerDirectory, normalizeName,
// searchPlayers; src/domain/modes/startingGrid.ts): everyone with a real season,
// found by any part of his name, the best known first.
import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeName, playerDirectory, searchPlayers } from "@/domain/modes/startingGrid";

// ── Happy ────────────────────────────────────────────────────────────

test("the directory has everyone with a real season, once each, with his years", () => {
  const dir = playerDirectory();
  assert.equal(new Set(dir.map((p) => p.id)).size, dir.length);
  const mj = dir.find((p) => p.name === "Michael Jordan")!;
  assert.match(mj.years, /^19\d\d–20\d\d$/);
  assert.ok(mj.pools > 10);
});

test("a search finds a name by its start or any part, accents and case ignored", () => {
  assert.ok(searchPlayers("jokic").some((p) => p.name.startsWith("Nikola Jok")));
  assert.ok(searchPlayers("JORDAN").some((p) => p.name === "Michael Jordan"));
  assert.ok(searchPlayers("o'neal").some((p) => p.name === "Shaquille O'Neal"));
  assert.equal(normalizeName("  Nikola Jokić "), "nikola jokic");
});

test("the best known come first: 'jor' starts with Michael Jordan", () => {
  assert.equal(searchPlayers("jor")[0].name, "Michael Jordan");
});

test("names that start with the search come before names that only contain it", () => {
  const r = searchPlayers("ron", 20).map((p) => normalizeName(p.name));
  const firstContains = r.findIndex((n) => !n.startsWith("ron") && !n.split(" ").some((w) => w.startsWith("ron")));
  if (firstContains !== -1)
    assert.ok(r.slice(firstContains).every((n) => !n.split(" ").some((w) => w.startsWith("ron"))));
});

// ── Sad / invalid ───────────────────────────────────────────────────

test("fewer than two letters, or nobody by that name, finds nobody", () => {
  assert.deepEqual(searchPlayers("j"), []);
  assert.deepEqual(searchPlayers("   "), []);
  assert.deepEqual(searchPlayers("zzzzqq"), []);
});

test("no more than the limit come back", () => {
  assert.equal(searchPlayers("jo", 3).length, 3);
});
