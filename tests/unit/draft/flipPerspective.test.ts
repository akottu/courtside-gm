// Seeing a draft from the other side (flipPerspective, src/domain/draft/draft.ts):
// the guest's screen in a head-to-head match reads the stored "cpu" side as "you".
import assert from "node:assert/strict";
import { test } from "node:test";
import { flipPerspective } from "@/domain/draft/draft";
import { activeMatch, aggressive, playMatch, thrifty } from "../../helpers/pvp";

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
