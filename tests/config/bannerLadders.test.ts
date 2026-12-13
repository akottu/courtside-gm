import assert from "node:assert/strict";
import { test } from "node:test";
import { BANNER_LADDERS } from "@/domain/progression/cosmeticTiers";

test("no decoration is shared between two kinds of banner, and each tier adds something", () => {
  const all = Object.values(BANNER_LADDERS).flatMap((ladder) => Object.values(ladder).flat());
  assert.equal(new Set(all).size, all.length);
  for (const [kind, ladder] of Object.entries(BANNER_LADDERS))
    for (const [tier, effects] of Object.entries(ladder)) assert.ok(effects.length > 0, `${kind} ${tier}`);
});
