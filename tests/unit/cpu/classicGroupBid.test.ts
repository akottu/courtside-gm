// The tested group bid (classicGroupBid, src/domain/cpu/groupBrain.ts): getCpuBid
// against the richest rival, sized for a table of rivals. Levels without
// look-ahead bid with it, and the look-ahead levels play the rest of the draft out with it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CPU_TIER_IDS, type CpuDifficulty } from "@/domain/cpu/cpu";
import { classicGroupBid } from "@/domain/cpu/groupBrain";
import { groupOpenSlots } from "@/domain/pvp/groupDraft";
import { assertLegal, groupStart, playGroup } from "../../helpers/cpu";

test("on the first player of 40 seeded 8-seat drafts no level puts more than 2.2 spots' worth of its money into him", () => {
  // Without the group cap getCpuBid's own bid goes over this in about one spot in ten here.
  let checked = 0;
  for (let k = 0; k < 40; k++) {
    const start = groupStart(`classic-cap:${k}`, 8);
    for (let seat = 0; seat < 8; seat++) {
      for (const tier of CPU_TIER_IDS) {
        const a = classicGroupBid(start, seat, tier);
        assertLegal(a, start.seats[seat].budget, `${tier} seat ${seat}`);
        if (a.passed) continue;
        checked++;
        const slots = groupOpenSlots(start, seat);
        assert.ok(slots > 1);
        const cap = Math.ceil((start.seats[seat].budget / slots) * 2.2);
        assert.ok(a.amount <= cap, `${tier}: $${a.amount} with ${slots} spots`);
      }
    }
  }
  assert.ok(checked > 0, "some seat bid");
});

test("with rivals holding $25, $2 and $2, the budget-reading levels bid against the $25 rival, not the $2 ones", () => {
  // Reading a $2 rival would cap every bid at $3; reading the $25 one allows up to $26.
  let overThree = 0;
  for (let k = 0; k < 20; k++) {
    const start = groupStart(`classic-rich:${k}`, 4);
    const budgets = [25, 25, 2, 2];
    const s = { ...start, seats: start.seats.map((x, i) => ({ ...x, budget: budgets[i] })) };
    for (const tier of ["superstar", "hall-of-fame", "legend"] as CpuDifficulty[]) {
      const a = classicGroupBid(s, 0, tier);
      assertLegal(a, 25, tier);
      if (a.amount > 3) overThree++;
    }
  }
  assert.ok(overThree > 0, "never bid more than $3: it read a $2 rival");
});

test("once the draft is over every level passes", () => {
  const { s: done } = playGroup("classic-over", ["rookie", "rookie", "rookie"]);
  assert.ok(done.done);
  for (const tier of ["rookie", "superstar", "legend"] as CpuDifficulty[]) {
    assert.deepEqual(classicGroupBid(done, 0, tier), { passed: true, amount: 0 }, tier);
  }
});

// Invalid input: not applicable. The state and seat come from the group engine
// (groupBrainBid's file covers missing and old level ids).
