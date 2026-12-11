// A saved slot's player (playerFor, src/domain/modes/savedGame.ts): the live player's positions, era and
// accolades, with the rating, team, number and season as they were in that game.
import assert from "node:assert/strict";
import { test } from "node:test";
import { playerFor } from "@/domain/modes/savedGame";
import { PLAYERS } from "../../helpers/savedGame";

const LIVE = PLAYERS.find((p) => p.teams.length > 1)!;

test("a known player keeps his live positions and era, in the game's rating, team and number, that team first", () => {
  const team = LIVE.teams[1];
  const p = playerFor(LIVE.id, LIVE.name, 77, team, 99, "PG", 2001);
  assert.deepEqual(
    [p.rating, p.number, p.teams[0], p.season, p.positions, p.era],
    [77, 99, team, 2001, LIVE.positions, LIVE.era],
  );
  assert.equal(new Set(p.teams).size, LIVE.teams.length);
});

test("a player no longer in the game keeps what the slot saved, and its spot as his position", () => {
  const p = playerFor(-5, "Gone Guy", 80, "Bulls", 7, "SG");
  assert.deepEqual([p.name, p.teams, p.positions, p.era], ["Gone Guy", ["Bulls"], ["SG"], ""]);
});

test("a slot with no name, team or number falls back to the live player's", () => {
  const p = playerFor(LIVE.id, "", 70, null, null);
  assert.deepEqual([p.name, p.teams, p.number], [LIVE.name, LIVE.teams, LIVE.number]);
});
