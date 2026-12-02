// The CPU's whole Sealed List: brainSealedList (src/domain/cpu/cpuBrain.ts), as the
// sealed-list page and the CPU arena call it, scored with the real resolver
// (pvp/pvpEngine resolveSealed). Invalid input: the state is the draft
// engine's own; the level is the only outside value, and a missing one is
// covered below.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CPU_TIER_IDS } from "@/domain/cpu/cpu";
import { brainSealedList, cpuWinChance, setTestSkill, type BrainSealedLine, type Skill } from "@/domain/cpu/cpuBrain";
import { settle, type DraftState } from "@/domain/draft/draft";
import { resolveSealed } from "@/domain/pvp/pvpEngine";
import { random, withSeed } from "@/domain/rng";
import { freshDraft } from "../../helpers/coreCpu";

const sealedDraft = (seed: string, cpuBudget?: number) => freshDraft(seed, { mode: "sealed-list", cpuBudget });
const upOrder = (s: DraftState) => [s.currentPlayer!, ...s.queue].map((p) => p.id);

/** A plain user list: a dollar for every two rating points over 74. */
const userList = (s: DraftState): BrainSealedLine[] =>
  [s.currentPlayer!, ...s.queue].map((p) => ({
    player_id: p.id,
    passed: false,
    amount: Math.max(0, Math.round((p.rating - 74) / 2)),
  }));

// ── Happy ───────────────────────────────────────────────────────────

test("every level lists each pool player once, in the order they come up, at whole dollars within what it has", () => {
  // $6 of $25: low enough that the levels that bid big (Rookie) are held to it.
  const s = sealedDraft("bsl-legal", 6);
  for (const tier of CPU_TIER_IDS) {
    const list = brainSealedList(s, tier, resolveSealed);
    assert.deepEqual(
      list.map((l) => l.player_id),
      upOrder(s),
      tier,
    );
    for (const l of list) {
      if (l.passed) assert.equal(l.amount, 0, `${tier}: a pass lists $0`);
      else assert.ok(Number.isInteger(l.amount) && l.amount >= 0 && l.amount <= s.cpuBudget, `${tier}: $${l.amount}`);
    }
  }
});

/** The CPU's average win chance with `tier`'s lists against userList over six drafts (each list written once per file). */
const winCache = new Map<string, number>();
function winWith(tier: "rookie" | "legend", skill: Skill | null = null): number {
  const name = `${tier}:${skill ? "quick" : "own"}`;
  const known = winCache.get(name);
  if (known !== undefined) return known;
  let total = 0;
  for (let k = 0; k < 6; k++) {
    const s = sealedDraft(`bsl-win:${k}`);
    setTestSkill(skill);
    let cpu: BrainSealedLine[];
    try {
      cpu = brainSealedList(s, tier, resolveSealed);
    } finally {
      setTestSkill(null);
    }
    total += cpuWinChance(withSeed(`bsl-play:${k}`, () => settle(resolveSealed(s, userList(s), cpu))));
  }
  winCache.set(name, total / 6);
  return total / 6;
}

test("a Legend's list wins more often than a Rookie's against the same user lists", () => {
  const rookie = winWith("rookie");
  const legend = winWith("legend");
  assert.ok(legend > rookie + 0.1, `Legend ${legend.toFixed(3)} vs Rookie ${rookie.toFixed(3)}`);
});

test("looking ahead improves the list: a Legend wins more than the same CPU with only its quick list", () => {
  const quick = winWith("legend", { eye: 0, waste: 0, samples: 0, rush: 0 });
  const legend = winWith("legend");
  assert.ok(legend > quick + 0.1, `look-ahead ${legend.toFixed(3)} vs quick list ${quick.toFixed(3)}`);
});

test("the same draft always gets the same list, and writing it draws nothing from the game's seeded streams", () => {
  const s = sealedDraft("bsl-det");
  const streams = s.pool.flatMap((p) => [`slot:${p.positions.join("/")}`, `flip:${p.id}`]);
  const draws = () => streams.map((name) => random(name));
  const alone = withSeed("bsl-outer", draws);
  const after = withSeed("bsl-outer", () => {
    const list = brainSealedList(s, "legend", resolveSealed);
    return { list, draws: draws() };
  });
  assert.deepEqual(after.draws, alone);
  assert.deepEqual(after.list, brainSealedList(s, "legend", resolveSealed));
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a CPU with no money lists $0 on every player at every level", () => {
  const s = sealedDraft("bsl-broke", 0);
  for (const tier of CPU_TIER_IDS) {
    const list = brainSealedList(s, tier, resolveSealed);
    assert.deepEqual(
      list.map((l) => l.amount),
      list.map(() => 0),
      tier,
    );
  }
});

// ── Invalid input ───────────────────────────────────────────────────

test("no level given writes a Starter's list", () => {
  const s = sealedDraft("bsl-level");
  assert.deepEqual(brainSealedList(s, undefined, resolveSealed), brainSealedList(s, "starter", resolveSealed));
});
