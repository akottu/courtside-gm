/**
 * Action: what an Online game of a New game mode is (src/domain/modes/catalog):
 * onlineLobbyOf (which group lobby it joins, or none for a 1v1) and
 * modeRatingFormat (which rating it moves).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { modesFor, onlineLobbyOf, modeRatingFormat } from "@/domain/modes/catalog";
import { RATING_BOARDS } from "@/domain/modes/modes";

test("each Online group mode joins its own lobby; The Cut's is the gauntlet lobby", () => {
  const groups = modesFor("online").filter((m) => m.kind === "Group");
  assert.deepEqual(
    groups.map((m) => [m.id, onlineLobbyOf(m.id)]),
    [
      ["group-gauntlet", "gauntlet"],
      ["sealed-list", "sealed-list"],
      ["read-the-room", "read-the-room"],
      ["tag-team", "tag-team"],
    ],
  );
});

test("a 1v1 mode has no lobby: it's found or opened as a match", () => {
  const oneOnOne = modesFor("online").filter((m) => m.kind === "1v1");
  assert.ok(oneOnOne.length > 0);
  for (const m of oneOnOne) assert.equal(onlineLobbyOf(m.id), null, m.id);
});

test("an id that isn't a mode has no lobby", () => {
  assert.equal(onlineLobbyOf("gauntlet"), null, "solo Gauntlet runs aren't a lobby");
  assert.equal(onlineLobbyOf(""), null);
  assert.equal(onlineLobbyOf("no-such-mode"), null);
});

test("every Online mode moves a rating that has a board; The Cut moves the gauntlet rating", () => {
  const boards = RATING_BOARDS.map((b) => b.id);
  for (const m of modesFor("online")) assert.ok(boards.includes(modeRatingFormat(m.id)), m.id);
  assert.equal(modeRatingFormat("group-gauntlet"), "gauntlet");
  assert.equal(modeRatingFormat("blacktop"), "blacktop");
});

test("the solo Gauntlet run's rating is its own, apart from The Cut's", () => {
  assert.equal(modeRatingFormat("gauntlet"), "solo-gauntlet");
  assert.notEqual(modeRatingFormat("gauntlet"), modeRatingFormat("group-gauntlet"));
});
