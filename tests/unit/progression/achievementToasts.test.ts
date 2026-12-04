// Deciding which unlocked achievements to toast on this device, and what this
// device then remembers as already shown (achievementsToShow), as
// src/hooks/AchievementsContext.tsx does after each check.
import { test } from "node:test";
import assert from "node:assert/strict";
import { achievementsToShow } from "@/domain/progression/achievements";

// ── Happy path ────────────────────────────────────────────────────────────────

test("an achievement unlocked since the last check is toasted once, then remembered as shown", () => {
  const first = achievementsToShow(["first-game"], ["first-game", "first-win"]);
  assert.deepEqual(first.fresh, ["first-win"]);
  assert.deepEqual(first.summary, null);
  const again = achievementsToShow(first.shown, ["first-game", "first-win"]);
  assert.deepEqual(again.fresh, []);
});

test("the first check on a device sums up everything already earned in one summary, with no toasts", () => {
  assert.deepEqual(achievementsToShow(null, ["first-game", "first-win"]), {
    fresh: [],
    summary: 2,
    shown: ["first-game", "first-win"],
  });
  assert.deepEqual(achievementsToShow(null, []), { fresh: [], summary: null, shown: [] });
});

// ── Sad path: allowed input, not allowed action ──────────────────────────────

test("a check never forgets what this device has shown, even an achievement not (or no longer) unlocked", () => {
  // Shown earlier (or marked shown ahead of time), not in this check's list: it stays shown,
  // so it isn't toasted again when it next appears.
  const now = achievementsToShow(["first-game", "first-win"], []);
  assert.deepEqual(now.shown.slice().sort(), ["first-game", "first-win"]);
  assert.deepEqual(achievementsToShow(now.shown, ["first-win"]).fresh, []);
});
