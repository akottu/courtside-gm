/** recapPlayers: a roster's players as recap rows: slot label, positions, rating after penalty, price. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { getDraftRules } from "@/domain/draft/draftRules";
import { recapPlayers } from "@/domain/recap/recapShared";
import { entry, madeUpPlayer } from "../../helpers/draft";

const blacktop = getDraftRules("blacktop");

test("each player is labelled by his slot, with his positions, rating and price", () => {
  const guard = madeUpPlayer(80, ["PG", "SG"]);
  const [row] = recapPlayers([entry(guard, 6), null, null]);
  assert.deepEqual(row, {
    name: guard.name,
    positionAssigned: blacktop.slotLabels[0],
    positions: "PG/SG",
    rating: 80,
    effectiveRating: 80,
    paid: 6,
  });
});

test("empty slots are skipped and the rest keep their own slot's label", () => {
  const rows = recapPlayers([entry(madeUpPlayer(80, ["PG"])), null, entry(madeUpPlayer(70, ["C"]))]);
  assert.deepEqual(
    rows.map((r) => r.positionAssigned),
    [blacktop.slotLabels[0], blacktop.slotLabels[2]],
  );
});

test("a player out of position is rated after the penalty", () => {
  const [row] = recapPlayers([entry(madeUpPlayer(80, ["C"])), null, null]);
  assert.equal(row.effectiveRating, 75, "a big at Guard loses 5");
});

test("a rating after penalty never goes below zero", () => {
  const [row] = recapPlayers([entry(madeUpPlayer(3, ["C"])), null, null]);
  assert.equal(row.effectiveRating, 0);
});

test("an all-empty roster gives no rows", () => {
  assert.deepEqual(recapPlayers([null, null, null, null, null]), []);
});
