/**
 * Action: whether the generated pool data has a pool (hasPool; isValidPoolId
 * and poolEntries rely on it, so it decides whether a pool id from a URL or a
 * request is accepted).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { hasPool } from "@/domain/players/poolData";
import { DEFAULT_POOL } from "@/domain/types";

// ── Happy path ────────────────────────────────────────────────────────────────

test("a pool with a content file is there", () => {
  assert.equal(hasPool(DEFAULT_POOL), true);
  assert.equal(hasPool("2020s-stars"), true);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("an unknown pool, and the Legends meta-pool (which has no file), are not there", () => {
  assert.equal(hasPool("no-such-pool"), false);
  assert.equal(hasPool("legends"), false);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("an empty id and a wrong-case id are not there", () => {
  for (const id of ["", "MODERN-DAY", " modern-day"]) assert.equal(hasPool(id), false, JSON.stringify(id));
});

test(
  "names every object has (toString, constructor, __proto__) are not pools",
  { todo: "violations.md: Object built-in names pass as ids" },
  () => {
    for (const id of ["toString", "constructor", "__proto__"]) assert.equal(hasPool(id), false, id);
  },
);
