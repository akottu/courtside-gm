// Seeing a draft from the other side (flipPerspective, src/domain/draft/draft.ts):
// the guest's screen in a head-to-head match reads the stored "cpu" side as "you".
import assert from "node:assert/strict";
import { test } from "node:test";
import { decideSteal, flipPerspective } from "@/domain/draft/draft";
import { activeMatch, aggressive, playMatch, thrifty } from "../../helpers/pvp";
import { stealDraft, wonBy } from "../../helpers/steal";

test("flipping a draft swaps the two sides' rosters, budgets, bids and each round's winner", () => {
  const s = playMatch(activeMatch("flip-once", "modern-day"), aggressive, thrifty).state!;

  const f = flipPerspective(s);

  const players = (r: typeof s.userRoster) => r.map((e) => [e!.player.id, e!.paid]);
  assert.deepEqual(players(f.userRoster), players(s.cpuRoster));
  assert.deepEqual(players(f.cpuRoster), players(s.userRoster));
  for (const [flipped, original] of [
    [f.userRoster, s.cpuRoster],
    [f.cpuRoster, s.userRoster],
  ]) {
    flipped.forEach((e, i) => {
      const o = original[i]!;
      assert.deepEqual([e!.userBid, e!.cpuBid], [o.cpuBid, o.userBid], "an entry's bids read from the new side");
    });
  }
  assert.deepEqual([f.userBudget, f.cpuBudget], [s.cpuBudget, s.userBudget]);
  f.history.forEach((h, i) => {
    const o = s.history[i];
    assert.deepEqual([h.userBid, h.cpuBid], [o.cpuBid, o.userBid], `round ${i + 1} bids`);
    const swapped = o.winner === "user" ? "cpu" : o.winner === "cpu" ? "user" : null;
    assert.equal(h.winner, swapped, `round ${i + 1} winner`);
  });
});

test("flipping a draft's side twice gives back the same draft", () => {
  const s = playMatch(activeMatch("view-flip", "modern-day"), aggressive, thrifty).state!;

  assert.deepEqual(flipPerspective(flipPerspective(s)), s);
});

test("Steal: each side's steals, the offer and the last steal read from the other side", () => {
  const taken = decideSteal(wonBy(stealDraft("flip-steal"), "cpu", 6), "user", true);
  const s = wonBy(taken, "cpu", 4);

  const f = flipPerspective(s);

  assert.deepEqual(f.steal?.left, { user: 2, cpu: 1 });
  assert.equal(f.steal?.offer?.from, "user");
  assert.deepEqual([f.steal?.last?.by, f.steal?.last?.from], ["cpu", "user"]);
  assert.equal(f.history.find((h) => h.stolen)?.stolen?.by, "cpu");
  assert.equal(f.pendingSide, "cpu");
});
