// Saving a mode game's roster (serializeModeRoster, src/domain/modes/modeRecord.ts):
// the slots written to public.games for Blacktop, Full GM and the other modes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { serializeModeRoster } from "@/domain/modes/modeRecord";
import type { Player, RosterEntry } from "@/domain/types";

const entry = (p: Partial<Player> & { id: number }, paid: number): RosterEntry => ({
  player: {
    name: "X",
    number: 0,
    positions: ["PG"],
    era: "",
    teams: [],
    rating: 80,
    accolades: [],
    categories: [],
    ...p,
  },
  paid,
  userBid: paid,
  cpuBid: 0,
});

test("each filled slot is saved with its label, price, rating, first team and number", () => {
  const roster = [entry({ id: 1, name: "A", rating: 91, teams: ["LAL", "MIA"], number: 23 }, 7)];

  const saved = serializeModeRoster(roster, ["Guard"]);

  assert.deepEqual(saved, [
    {
      player_id: 1,
      name: "A",
      rating: 91,
      position_assigned: "Guard",
      bid_amount: 7,
      effective_rating: 91,
      team: "LAL",
      number: 23,
    },
  ]);
});

test("empty slots are left out, and the slots after them keep their own labels", () => {
  const roster = [entry({ id: 1 }, 1), null, entry({ id: 2 }, 3)];

  const saved = serializeModeRoster(roster, ["Guard", "Wing", "Big"]);

  assert.deepEqual(
    saved.map((s) => [s.player_id, s.position_assigned]),
    [
      [1, "Guard"],
      [2, "Big"],
    ],
  );
});

test("a slot with no label is named by its number", () => {
  const saved = serializeModeRoster([null, null, entry({ id: 2 }, 3)], ["Guard"]);

  assert.equal(saved[0].position_assigned, "Slot 3");
});

test("a player with no teams is saved with no team", () => {
  const saved = serializeModeRoster([entry({ id: 2, teams: [] }, 3)], ["Guard"]);

  assert.equal(saved[0].team, null);
});

test("an empty roster saves no slots", () => {
  assert.deepEqual(serializeModeRoster([null, null], ["Guard", "Wing"]), []);
});
