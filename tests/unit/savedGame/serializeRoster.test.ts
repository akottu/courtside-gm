// A roster as saved in a game row: serializeRoster (src/domain/gameRecord.ts),
// used by buildGameRecord. Each filled slot keeps its player's name, rating,
// slot, what was paid, the rating in that slot, and his jersey.
// Invalid input: n/a, the roster comes from the draft engine.
import assert from "node:assert/strict";
import { test } from "node:test";
import { serializeRoster } from "@/domain/gameRecord";
import { madeUpPlayer, rosterOf } from "../../helpers/draft";

test("each filled slot is saved with its position, price and rating in that slot", () => {
  const center = { ...madeUpPlayer(90, ["C"], "Lakers"), number: 34 };
  const guard = madeUpPlayer(85, ["PG"]);
  const saved = serializeRoster([...rosterOf([center], 7), null, null, null, ...rosterOf([guard], 2)]);
  assert.deepEqual(saved, [
    {
      player_id: center.id,
      name: center.name,
      rating: 90,
      position_assigned: "PG",
      bid_amount: 7,
      effective_rating: 78,
      team: "Lakers",
      number: 34,
    },
    {
      player_id: guard.id,
      name: guard.name,
      rating: 85,
      position_assigned: "C",
      bid_amount: 2,
      effective_rating: 73,
      team: guard.teams[0],
      number: 1,
    },
  ]);
});

test("empty slots aren't saved, and a player with no team saves team null", () => {
  const noTeam = { ...madeUpPlayer(80, ["SF"]), teams: [] };
  assert.deepEqual(serializeRoster([null, null, null, null, null]), []);
  assert.equal(serializeRoster(rosterOf([noTeam]))[0].team, null);
});
