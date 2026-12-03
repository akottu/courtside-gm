// What a Higher or Lower run's seed may be (isRunSeed, with the seeds made by
// dailyRunSeed and endlessSeed; src/domain/modes/higherLower.ts): a day's run
// (hl-YYYY-MM-DD) or an endless run's (hl-x-<6 to 32 letters/digits>), so a
// stored run can only be one the game deals.
import assert from "node:assert/strict";
import { test } from "node:test";
import { dailyRunSeed, endlessSeed, isRunSeed } from "@/domain/modes/higherLower";

// ── Happy ────────────────────────────────────────────────────────────

test("a day's seed is a run seed", () => {
  assert.equal(dailyRunSeed("2026-12-03"), "hl-2026-12-03");
  assert.ok(isRunSeed(dailyRunSeed("2026-12-03")));
});

test("an endless seed is a run seed for any draw from 0 up to 1", () => {
  for (const r of [0, 0.000001, 0.5, 0.999999]) assert.ok(isRunSeed(endlessSeed(r)), endlessSeed(r));
});

test("different draws make different endless seeds", () => {
  assert.notEqual(endlessSeed(0.25), endlessSeed(0.75));
});

// ── Sad ──────────────────────────────────────────────────────────────

test("another game's seed is not a run seed", () => {
  assert.equal(isRunSeed("perfect-team-2026-12-03"), false);
});

// ── Invalid input ────────────────────────────────────────────────────

test("truncated, padded or injected seeds are refused", () => {
  for (const s of [
    "hl-",
    "hl-2026-12",
    "hl-2026-12-03x",
    " hl-2026-12-03",
    "hl-x-AB",
    "hl-x-abc",
    "hl-x-ABCDEFGH",
    "hl-x-'; drop",
  ])
    assert.equal(isRunSeed(s), false, s);
  assert.equal(isRunSeed(`hl-x-${"a".repeat(33)}`), false, "too long");
});
