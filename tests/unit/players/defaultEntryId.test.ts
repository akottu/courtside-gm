/**
 * Action: the usual id of a pool entry, "<name>-<team>-<pool>" in lowercase
 * with anything but letters and digits as single dashes (defaultEntryId; the
 * generator stores an entry's id only when it differs from this).
 *
 * Sad path: none, it's a formatter and nothing is refused. Invalid input: none,
 * names and teams come from the pool files.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultEntryId } from "@/domain/players/poolCodec";

test("an entry's usual id is its name, team and pool joined by dashes, in lowercase", () => {
  assert.equal(defaultEntryId("LeBron James", "Lakers", "modern-day"), "lebron-james-lakers-modern-day");
});

test("punctuation and runs of spaces become one dash", () => {
  assert.equal(defaultEntryId("Shaquille O'Neal", "Trail Blazers", "nba-75"), "shaquille-o-neal-trail-blazers-nba-75");
  assert.equal(defaultEntryId("A.  C. Green", "Suns", "p"), "a-c-green-suns-p");
});

test("a slash in a moved franchise's name becomes a dash", () => {
  assert.equal(defaultEntryId("Kevin Durant", "SuperSonics/Thunder", "p"), "kevin-durant-supersonics-thunder-p");
});

test("leading and trailing punctuation leaves no dash at the ends of a part", () => {
  assert.equal(defaultEntryId("'Pistol' Pete", "76ers!", "p"), "pistol-pete-76ers-p");
});

test("digits are kept", () => {
  assert.equal(defaultEntryId("Player 2", "76ers", "2020s-stars"), "player-2-76ers-2020s-stars");
});
