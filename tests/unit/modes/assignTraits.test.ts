/**
 * assignTraits (src/domain/modes/xfactor.ts): every X-Factor pool player gets
 * one random trait and a 10-50% chance (in steps of 5) that it fires each
 * game. Seeded: the same draft and seed give the same traits.
 *
 * No sad path: every player gets a trait; nothing is refused.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { TRAITS, assignTraits } from "@/domain/modes/xfactor";
import { withSeed } from "@/domain/rng";
import { madeUpPlayer } from "../../helpers/draft";

const pool = (n: number) => Array.from({ length: n }, (_, i) => madeUpPlayer(70 + (i % 25), ["SF"]));

// ── Happy ────────────────────────────────────────────────────────────

test("every player gets a real trait and a chance of 10-50% in steps of 5", () => {
  const players = pool(200);
  const { traits } = withSeed("at", () => assignTraits(players));
  const ids = new Set(TRAITS.map((t) => t.id));
  assert.deepEqual(Object.keys(traits).map(Number).sort(), players.map((p) => p.id).sort());
  for (const t of Object.values(traits)) {
    assert.ok(ids.has(t.id), t.id);
    assert.ok(t.chance >= 10 && t.chance <= 50 && t.chance % 5 === 0, `${t.chance}`);
  }
  const chances = new Set(Object.values(traits).map((t) => t.chance));
  assert.equal(chances.size, 9, `every step from 10 to 50 is drawn: ${Array.from(chances).sort()}`);
  assert.ok(new Set(Object.values(traits).map((t) => t.id)).size > 20, "traits are spread over the list");
});

test("the same seed gives the same traits", () => {
  const players = pool(10);
  assert.deepEqual(
    withSeed("at-same", () => assignTraits(players)),
    withSeed("at-same", () => assignTraits(players)),
  );
});

// ── Invalid input ────────────────────────────────────────────────────

test("an empty pool gets no traits", () => {
  assert.deepEqual(
    withSeed("at-empty", () => assignTraits([])),
    { traits: {} },
  );
});
