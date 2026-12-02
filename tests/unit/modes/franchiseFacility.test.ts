/**
 * franchiseFacility (src/domain/modes/franchise.ts): the facilities a
 * Franchise team's unspent money builds now, and the next tier up (null at the top).
 *
 * No invalid-input path: money left can't go below $0 (franchiseServer refuses
 * a claim that costs more than you have).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { franchiseFacility } from "@/domain/modes/franchise";

const names = (money: number) => {
  const { now, next } = franchiseFacility(money);
  return [now.name, next?.name ?? null];
};

// ── Happy ────────────────────────────────────────────────────────────

test("$12 builds a Training Staff, and a Performance Lab is next at $20", () => {
  const { now, next } = franchiseFacility(12);
  assert.deepEqual([now.name, now.bonus], ["Training Staff", 2]);
  assert.deepEqual([next?.name, next?.min], ["Performance Lab", 20]);
});

test("exactly a tier's price builds that tier, and the next one is the tier above", () => {
  assert.deepEqual(names(5), ["Practice Gym", "Training Staff"]);
  assert.deepEqual(names(30), ["Sports Science Center", "Elite Campus"]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("under $5 builds nothing yet, with a Practice Gym next", () => {
  assert.deepEqual(names(4), ["No facilities", "Practice Gym"]);
  assert.deepEqual(names(0), ["No facilities", "Practice Gym"]);
});

test("$40 or more builds an Elite Campus, with nothing above it", () => {
  assert.deepEqual(names(40), ["Elite Campus", null]);
  assert.deepEqual(names(500), ["Elite Campus", null]);
});
