// Triple Digits (src/domain/modes/franchise.ts): a Franchise team's power at 100 or more (isCentury), and the
// achievement it earns (Triple Digits, from a "century" event in evaluateAchievements).
import { test } from "node:test";
import assert from "node:assert/strict";
import { CENTURY_POWER, isCentury } from "@/domain/modes/franchise";
import { evaluateAchievements } from "@/domain/progression/achievements";

// ── Happy ───────────────────────────────────────────────────────────

test("100 power is Triple Digits, and anything above it", () => {
  assert.equal(CENTURY_POWER, 100);
  assert.deepEqual([isCentury(100), isCentury(104.7)], [true, true]);
});

test("reaching it in a month earns the Triple Digits achievement, dated when", () => {
  const got = evaluateAchievements([{ kind: "century", at: "2026-12-16T23:00:00Z", month: "2026-12" }]);
  assert.equal(got.get("triple-digits"), "2026-12-16T23:00:00Z");
});

// ── Sad ─────────────────────────────────────────────────────────────

test("99.9 isn't in the club", () => {
  assert.equal(isCentury(99.9), false);
});

test("group drafts and nothing at all don't earn it", () => {
  const group = evaluateAchievements([
    { kind: "group", at: "2026-12-01T00:00:00Z", id: "g", size: 8, place: 1, seed: 1 },
  ]);
  assert.equal(group.has("triple-digits"), false);
  assert.equal(evaluateAchievements([]).has("triple-digits"), false);
});

// ── Invalid input ───────────────────────────────────────────────────

test("a power that isn't a number isn't in the club", () => {
  assert.equal(isCentury(Number.NaN), false);
});
