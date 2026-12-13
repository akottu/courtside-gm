import assert from "node:assert/strict";
import { test } from "node:test";
import { BANNER_LADDERS } from "@/domain/progression/cosmeticTiers";
import { BANNER_SCENES, PREMIUM_ITEMS } from "@/domain/progression/premiumCosmetics";

test("no decoration is shared between two kinds of banner, and each tier adds something", () => {
  const all = Object.values(BANNER_LADDERS).flatMap((ladder) => Object.values(ladder).flat());
  assert.equal(new Set(all).size, all.length);
  for (const [kind, ladder] of Object.entries(BANNER_LADDERS))
    for (const [tier, effects] of Object.entries(ladder)) assert.ok(effects.length > 0, `${kind} ${tier}`);
});

test("every Premium banner has a scene, a layer for each tier from II", () => {
  assert.deepEqual(Object.keys(BANNER_SCENES).sort(), [...PREMIUM_ITEMS.header].sort());
  for (const [id, layers] of Object.entries(BANNER_SCENES)) assert.equal(layers.length, 4, id);
});
