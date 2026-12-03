// The name a saved game's pool is shown with on the profile (categoryName). It defers to poolDisplayInfo
// (poolDisplayName.test.ts covers each source of a name). Its own category, theme and title-case branches
// give the same result, so this checks the outcome rather than those lines.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CATEGORIES } from "@/domain/players/categories";
import { THEMES } from "@/domain/progression/dailyThemes";
import { POOL_DISPLAY, poolDisplayInfo } from "@/domain/progression/poolUnlocks";
import { categoryName } from "@/domain/simulation/stats";

test("a saved game's pool is shown with the pool's display name, whatever kind of pool it is", () => {
  const displayOnly = Object.keys(POOL_DISPLAY).find(
    (k) => !CATEGORIES.some((c) => c.id === k) && !THEMES.some((t) => t.id === k),
  )!;
  const themeOnly = THEMES.find((t) => !CATEGORIES.some((c) => c.id === t.id))!.id;
  for (const id of [CATEGORIES[0].id, themeOnly, displayOnly, "made-up-pool-xyz"]) {
    assert.equal(categoryName(id), poolDisplayInfo(id).name, id);
  }
  assert.equal(categoryName("made-up-pool-xyz"), "Made Up Pool Xyz");
});
