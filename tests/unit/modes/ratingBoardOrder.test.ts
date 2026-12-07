/**
 * Action: the order the profile lists ratings in (src/domain/modes/catalog
 * RATING_BOARD_GROUPS): the Modes tab's groups and order, every board once.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { RATING_BOARD_GROUPS, RATING_BOARDS_IN_ORDER } from "@/domain/modes/catalog";
import { RATING_BOARDS } from "@/domain/modes/modes";

test("the groups come in the Modes tab's order: Runs, Daily puzzles, Heads up, Group", () => {
  assert.deepEqual(
    RATING_BOARD_GROUPS.map((g) => g.name),
    ["Runs", "Daily puzzles", "Heads up", "Group"],
  );
});

test("each group lists its boards in catalog order, the Gauntlets under their own names", () => {
  const ids = (name: string) => RATING_BOARD_GROUPS.find((g) => g.name === name)!.boards.map((b) => b.id);
  assert.deepEqual(ids("Runs"), ["solo-gauntlet", "cinderella", "survivor", "playoff-run"]);
  assert.deepEqual(ids("Group"), ["gauntlet", "sealed-list", "read-the-room", "tag-team"]);
  assert.deepEqual(ids("Heads up").slice(0, 3), ["standard", "blacktop", "full-gm"]);
});

test("every rating board is listed exactly once", () => {
  const listed = RATING_BOARDS_IN_ORDER.map((b) => b.id);
  assert.equal(new Set(listed).size, listed.length);
  assert.deepEqual([...listed].sort(), RATING_BOARDS.map((b) => b.id).sort());
});
