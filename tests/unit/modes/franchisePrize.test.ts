/**
 * franchisePrize: the coins a team won in a finished Franchise month, by how
 * far it got in the playoffs (champion, finalist, semifinals, quarterfinals),
 * 0 if it missed them.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { franchisePrize } from "@/domain/modes/franchise";
import { COINS } from "@/domain/progression/coins";
import { eightTeamBracket } from "../../helpers/coreSim";

// ── Happy ────────────────────────────────────────────────────────────

test("the champion wins the champion's prize", () => {
  assert.equal(franchisePrize("t1", eightTeamBracket(), "t1"), COINS.FRANCHISE_CHAMPION);
});

test("the team that lost the final wins the finalist's prize", () => {
  assert.equal(franchisePrize("t2", eightTeamBracket(), "t1"), COINS.FRANCHISE_FINALIST);
});

test("the teams that lost in the semifinals win the semifinal prize", () => {
  for (const id of ["t3", "t4"])
    assert.equal(franchisePrize(id, eightTeamBracket(), "t1"), COINS.FRANCHISE_SEMIFINAL, id);
});

test("the teams that lost in the first round win the quarterfinal prize", () => {
  for (const id of ["t5", "t6", "t7", "t8"])
    assert.equal(franchisePrize(id, eightTeamBracket(), "t1"), COINS.FRANCHISE_QUARTERFINAL, id);
});

test("a four-team bracket counts back from the final: losing the first round is the semifinals", () => {
  const four = eightTeamBracket()
    .filter((s) => s.round >= 2)
    .map((s) => ({ ...s, round: s.round - 1 }));
  assert.equal(franchisePrize("t4", four, "t1"), COINS.FRANCHISE_SEMIFINAL);
  assert.equal(franchisePrize("t2", four, "t1"), COINS.FRANCHISE_FINALIST);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a team that missed the playoffs wins nothing", () => {
  assert.equal(franchisePrize("t9", eightTeamBracket(), "t1"), 0);
});

// ── Invalid input ────────────────────────────────────────────────────

test("a month with no playoffs pays nobody, even the team named champion", () => {
  assert.equal(franchisePrize("t1", [], "t1"), 0);
  assert.equal(franchisePrize("t1", [], null), 0);
});
