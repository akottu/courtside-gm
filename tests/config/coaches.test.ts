// The Franchise head coaches (src/content/coaches.ts): unique ids, ratings 70-99, a known style, a team with
// its own colors, and enough of them that a month's board doesn't run out.
import { test } from "node:test";
import assert from "node:assert/strict";
import { COACH_STYLES, allCoaches } from "@/domain/modes/franchiseCoach";
import { jerseyColors } from "@/domain/players/jerseyColors";

test("config: every coach has a unique id, a 70-99 rating, a known style and his team's colors", () => {
  const coaches = allCoaches();
  assert.equal(new Set(coaches.map((c) => c.id)).size, coaches.length);
  const plain = jerseyColors(["No Such Team"]);
  for (const c of coaches) {
    assert.ok(c.rating >= 70 && c.rating <= 99, c.id);
    assert.ok(c.style in COACH_STYLES, c.id);
    assert.notDeepEqual(jerseyColors([c.team]), plain, `${c.id}: ${c.team} has colors`);
  }
});

test("config: there are coaches of every style, and at least 20 in all", () => {
  const styles = new Set(allCoaches().map((c) => c.style));
  assert.deepEqual(Array.from(styles).sort(), Object.keys(COACH_STYLES).sort());
  assert.ok(allCoaches().length >= 20);
});
