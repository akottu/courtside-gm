// The moment a court's story holds on when effects are still (stillAt in src/components/ui/courtStories/storyKit):
// each act its own picked moment within the loop, so no two tiers look alike.
import assert from "node:assert/strict";
import { test } from "node:test";
import { stillAt } from "@/components/ui/courtStories/storyKit";
import { STORIES } from "@/components/ui/courtStories/stories";

const t = { pass: 6, loop: 10 };

test("every story holds on a moment inside its loop for each act", () => {
  for (const story of Object.keys(STORIES))
    for (const acts of [1, 2, 3] as const) {
      const s = stillAt(story, acts, t);
      assert.ok(s > 0 && s < t.loop, `${story} act ${acts}: ${s}`);
    }
});

test("a story's acts hold on their own picked moments, as fractions of the loop", () => {
  assert.equal(stillAt("finals", 1, t), 4.5);
  assert.equal(stillAt("heat-check", 3, { pass: 9, loop: 20 }), 5);
});

test("a story not in the table holds just before its crossing", () => {
  assert.equal(stillAt("no-such-story", 2, t), t.pass - 0.15);
});
