// CPU seats in a group draft: the sealed lists each level writes
// (generateCpuSealedList, src/domain/cpu/cpu.ts) draft stronger teams at higher levels.
// Seat ids (cpuSeatTier) are tested in tests/unit/cpu/cpuSeatTier; list validity in tests/unit/cpu/sealedList.
import assert from "node:assert/strict";
import { test } from "node:test";
import { generateCpuSealedList } from "@/domain/cpu/cpu";
import { resolveGroupDraft } from "@/domain/pvp/groupDraft";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { teamStrength } from "@/domain/simulation/simulation";
import { CATEGORIES } from "@/domain/players/categories";
import { withSeed } from "@/domain/rng";
import { newGroup } from "../../helpers/pvp";

test("higher CPU levels draft stronger teams in sealed group drafts (Rookie, Starter, Legend over 300 drafts)", () => {
  // Rookie, Starter and Legend in one group, many times over, rotating seats.
  const tiers = ["rookie", "starter", "legend"] as const;
  const strength = [0, 0, 0];
  const N = 300;
  for (let k = 0; k < N; k++) {
    const seed = `tiers-${k}`;
    const category = CATEGORIES[k % CATEGORIES.length].id;
    const order = tiers.map((_, i) => (i + k) % tiers.length);
    const start = newGroup(seed, category, 3);

    const end = withSeed(seed, () =>
      resolveGroupDraft(
        start,
        start.seats.map((_, seat) => generateCpuSealedList(start, seat, tiers[order[seat]])),
      ),
    );

    order.forEach((ti, seat) => {
      const roster = end.seats[seat].roster;
      strength[ti] += teamStrength(roster) + chemistryBoost(roster, category);
    });
  }
  const avg = strength.map((t) => (t / N).toFixed(2));
  assert.ok(strength[0] < strength[1] && strength[1] < strength[2], `average team strength ${avg}`);
});
