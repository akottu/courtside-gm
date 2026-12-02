/** blacktopPenalty: rating a player loses in a Blacktop slot (Guard, Wing, Big) away from his position. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { blacktopPenalty } from "@/domain/modes/blacktop";

const [GUARD, WING, BIG] = [0, 1, 2];

test("a natural fit costs nothing: guards at Guard, forwards at Wing, bigs at Big", () => {
  assert.equal(blacktopPenalty(["PG"], GUARD), 0);
  assert.equal(blacktopPenalty(["SG"], GUARD), 0);
  assert.equal(blacktopPenalty(["SF"], WING), 0);
  assert.equal(blacktopPenalty(["PF"], BIG), 0);
  assert.equal(blacktopPenalty(["C"], BIG), 0);
});

test("any of a player's positions counts as his fit", () => {
  assert.equal(blacktopPenalty(["PG", "C"], BIG), 0);
});

test("one step away (Guard and Wing, Wing and Big) costs 2", () => {
  assert.equal(blacktopPenalty(["SF"], GUARD), 2);
  assert.equal(blacktopPenalty(["PG"], WING), 2);
  assert.equal(blacktopPenalty(["C"], WING), 2);
  assert.equal(blacktopPenalty(["SF"], BIG), 2);
});

test("two steps away (a guard at Big, a big at Guard) costs 5", () => {
  assert.equal(blacktopPenalty(["PG"], BIG), 5);
  assert.equal(blacktopPenalty(["C"], GUARD), 5);
});

test("an unknown position plays as a wing", () => {
  assert.equal(blacktopPenalty(["XX"], WING), 0);
  assert.equal(blacktopPenalty(["XX"], GUARD), 2);
});

test("a slot past the three Blacktop slots costs nothing", () => {
  assert.equal(blacktopPenalty(["C"], 3), 0);
  assert.equal(blacktopPenalty(["C"], -1), 0);
});
