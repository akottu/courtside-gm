/** poolPages: the public pool pages (/pools): every real-NBA pool with its players and how to unlock it. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { POOL_GROUPS } from "@/domain/players/poolGroups";
import { poolPages } from "@/domain/players/poolPages";
import { DEFAULT_POOL } from "@/domain/types";

const pages = poolPages();
const groupOf = (label: string) => new Set(POOL_GROUPS.find((g) => g.label === label)?.pools ?? []);

test("each page lists its pool once, under the group that holds it, with a name and description", () => {
  assert.ok(pages.length > 0);
  assert.equal(new Set(pages.map((p) => p.id)).size, pages.length);
  for (const p of pages) {
    assert.ok(groupOf(p.group).has(p.id), `${p.id} is in ${p.group}`);
    assert.ok(p.name && p.description, p.id);
  }
});

test("players are listed best first", () => {
  for (const p of pages) {
    assert.ok(p.players.length > 0, p.id);
    for (let i = 1; i < p.players.length; i++) assert.ok(p.players[i - 1].rating >= p.players[i].rating, p.id);
  }
});

test("the default pool is free, and every locked pool says how to unlock it", () => {
  assert.ok(pages.find((p) => p.id === DEFAULT_POOL)?.unlock.free);
  for (const p of pages) if (!p.unlock.free) assert.ok(p.unlock.how.trim(), `${p.id} says how to unlock`);
});

test("movie and fictional pools get no page", () => {
  const skipped = new Set(Array.from(groupOf("Movies")).concat(Array.from(groupOf("Fictional"))));
  assert.ok(skipped.size > 0);
  assert.ok(!pages.some((p) => skipped.has(p.id)));
});
