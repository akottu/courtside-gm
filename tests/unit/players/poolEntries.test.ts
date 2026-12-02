/**
 * Action: a pool's entries, exactly as in src/content/pools/<id>.json
 * (poolEntries, behind getPool, getPoolEntries and the daily themes), every
 * version of a player included.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { poolEntries } from "@/domain/players/poolData";

const file = (id: string) => JSON.parse(readFileSync(join(process.cwd(), "src/content/pools", `${id}.json`), "utf8"));

// ── Happy path ────────────────────────────────────────────────────────────────

test("a pool's entries are exactly its content file, repeated players included", () => {
  const entries = poolEntries("2020s-stars");
  assert.deepEqual(entries, file("2020s-stars"));
  const ids = entries.map((e) => e.playerId);
  assert.ok(new Set(ids).size < ids.length, "the pool has a player with two cards");
});

test("asking for a pool again gives the same entries", () => {
  assert.deepEqual(poolEntries("clutch"), poolEntries("clutch"));
  assert.deepEqual(poolEntries("clutch"), file("clutch"));
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("an unknown pool, and the Legends meta-pool (built by getPool), have no entries", () => {
  assert.deepEqual(poolEntries("no-such-pool"), []);
  assert.deepEqual(poolEntries("legends"), []);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("an empty or wrong-case id has no entries", () => {
  assert.deepEqual(poolEntries(""), []);
  assert.deepEqual(poolEntries("CLUTCH"), []);
});

test(
  "names every object has (toString, constructor) have no entries rather than crashing",
  { todo: "violations.md: Object built-in names pass as ids" },
  () => {
    for (const id of ["toString", "constructor"]) assert.deepEqual(poolEntries(id), [], id);
  },
);
