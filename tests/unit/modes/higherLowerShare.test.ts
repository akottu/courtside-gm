// The line a player shares after a Higher or Lower run (shareLine,
// src/domain/modes/higherLower.ts): the streak, a green square per right guess
// and a red one for the miss, cut short for long streaks; the day for a daily run.
// Sad path: n/a, every finished run gets a line. Invalid input: n/a, the streak
// comes from the run the page just played.
import assert from "node:assert/strict";
import { test } from "node:test";
import { shareLine } from "@/domain/modes/higherLower";

// ── Happy ────────────────────────────────────────────────────────────

test("a daily run's line shows the day, the streak, and a green square per right guess then a red", () => {
  const line = shareLine(3, true, "2026-12-03");
  assert.ok(line.includes("2026-12-03"));
  assert.ok(line.includes("Streak: 3"));
  assert.ok(line.endsWith("\n🟩🟩🟩🟥"));
});

test("an endless run's line leaves the day out", () => {
  assert.ok(!shareLine(3, false, "2026-12-03").includes("2026-12-03"));
});

test("a streak of 0 is just the red square", () => {
  assert.ok(shareLine(0, false, "2026-12-03").endsWith("\n🟥"));
});

test("a long streak shows 20 squares and an ellipsis, but its full count", () => {
  const line = shareLine(40, false, "2026-12-03");
  assert.ok(line.includes("Streak: 40"));
  assert.ok(line.endsWith(`\n${"🟩".repeat(20)}…🟥`));
});

test("a streak of exactly 20 shows all 20 squares with no ellipsis", () => {
  assert.ok(shareLine(20, false, "2026-12-03").endsWith(`\n${"🟩".repeat(20)}🟥`));
});
