// The name (and emoji, description) a pool is shown with (poolDisplayInfo): a category's, then a daily
// theme's, then POOL_DISPLAY's, then the id title-cased.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CATEGORIES } from "@/domain/players/categories";
import { THEMES } from "@/domain/progression/dailyThemes";
import { POOL_DISPLAY, poolDisplayInfo } from "@/domain/progression/poolUnlocks";

test("a category pool shows the category's name and description", () => {
  const cat = CATEGORIES[0];
  assert.deepEqual(poolDisplayInfo(cat.id), { name: cat.name, description: cat.description });
});

test("a daily-theme pool that isn't a category shows the theme's name, emoji and description", () => {
  const theme = THEMES.find((t) => !CATEGORIES.some((c) => c.id === t.id))!;
  assert.deepEqual(poolDisplayInfo(theme.id), { name: theme.name, emoji: theme.emoji, description: theme.description });
});

test("a pool that is neither a category nor a theme shows its POOL_DISPLAY name", () => {
  const id = Object.keys(POOL_DISPLAY).find(
    (k) => !CATEGORIES.some((c) => c.id === k) && !THEMES.some((t) => t.id === k),
  )!;
  assert.deepEqual(poolDisplayInfo(id), POOL_DISPLAY[id]);
});

test("an unknown kebab-case id is shown title-cased", () => {
  assert.deepEqual(poolDisplayInfo("some-new-pool"), { name: "Some New Pool" });
});

test("an empty id is shown as an empty name rather than throwing", () => {
  assert.deepEqual(poolDisplayInfo(""), { name: "" });
});
