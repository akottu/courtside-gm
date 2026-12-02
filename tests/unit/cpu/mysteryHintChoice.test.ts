// Which hints the Mystery CPU buys on the player up for bid (chooseHints in
// src/domain/cpu/mysteryBrain.ts; brainHints in cpuBrain.ts picks the
// sharpness and the rolls for a level). A sharpness under 0.35 is a beginner.
import assert from "node:assert/strict";
import { test } from "node:test";
import { brainHints } from "@/domain/cpu/cpuBrain";
import { HINT_POLICY, chooseHints, withHints } from "@/domain/cpu/mysteryBrain";
import { resolveRound, settle } from "@/domain/draft/draft";
import { HINT_COSTS } from "@/domain/modes/mystery";
import { getPool } from "@/domain/players/pools";
import { getTier } from "@/domain/players/tiers";
import { withSeed } from "@/domain/rng";
import { ROSTER_SIZE } from "@/domain/types";
import { entry, mysteryDraft } from "../../helpers/cpu";

const BEGINNER = 0;
const SHARP = 1;
const always = () => 0;
const never = () => 0.999;
const middling = () => 0.5;

// ── Happy ───────────────────────────────────────────────────────────

test("a sharp CPU with $25 and five open spots buys the tier on a player who could be anyone", () => {
  assert.deepEqual(chooseHints(mysteryDraft("choose-sharp"), "cpu", SHARP, middling), ["tier"]);
});

test("a beginner whose whim comes up buys one cheap hint: position, era or team", () => {
  const hints = chooseHints(mysteryDraft("choose-whim"), "cpu", BEGINNER, always);
  assert.equal(hints.length, 1);
  assert.ok(["position", "era", "team"].includes(hints[0]), hints[0]);
  assert.equal(HINT_COSTS[hints[0]], 1);
});

test("a sharp CPU buys the exact rating, always after the tier, and only on players in the pool's top tier", () => {
  // Knicks Legends tops out at Gold. Two spots open with $25: money for both hints.
  const category = "knicks-legends";
  const pool = [...getPool(category)].sort((a, b) => a.rating - b.rating);
  const s = {
    ...mysteryDraft("choose-top", "legend", category),
    cpuRoster: [...pool.slice(0, 3).map((p) => entry(p)), null, null],
  };
  const best = getTier(pool[pool.length - 1].rating).name;
  let ratingBought = 0;
  for (const p of pool.slice(3)) {
    const hints = chooseHints({ ...s, currentPlayer: p }, "cpu", SHARP, middling);
    if (!hints.includes("rating")) continue;
    ratingBought++;
    assert.ok(hints.indexOf("tier") >= 0 && hints.indexOf("tier") < hints.indexOf("rating"), hints.join());
    assert.equal(getTier(p.rating).name, best, `${p.name} is in the top tier`);
  }
  assert.ok(ratingBought > 0, "it does buy the rating on top-tier players");
});

test("a Rookie's hints for a moment of the draft are the same every time, whatever seed is set around it", () => {
  // 40 opening moments, so some buy a hint on a whim and some don't.
  let bought = 0;
  for (let k = 0; k < 40; k++) {
    const s = mysteryDraft(`choose-det:${k}`, "rookie");
    const first = brainHints(s);
    if (first.length > 0) bought++;
    assert.deepEqual(brainHints(s), first, `draft ${k}`);
    assert.deepEqual(
      withSeed("unrelated", () => brainHints(s)),
      first,
      `draft ${k}`,
    );
  }
  assert.ok(bought > 0 && bought < 40, `bought on ${bought} of 40`);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a beginner whose whim doesn't come up buys nothing", () => {
  assert.deepEqual(chooseHints(mysteryDraft("choose-nowhim"), "cpu", BEGINNER, never), []);
});

test("a beginner keeps $2 back: with $2 or less it buys nothing even on a whim, with $3 it buys one", () => {
  const s = mysteryDraft("choose-poor");
  for (const budget of [0, 1, 2])
    assert.deepEqual(chooseHints({ ...s, cpuBudget: budget }, "cpu", BEGINNER, always), []);
  assert.equal(chooseHints({ ...s, cpuBudget: 3 }, "cpu", BEGINNER, always).length, 1);
});

test("a beginner whose whim lands on a hint it already holds on this player doesn't buy it again", () => {
  const s = mysteryDraft("choose-held");
  // With every roll at 0 the whim comes up and lands on the position.
  assert.deepEqual(chooseHints(s, "cpu", BEGINNER, always), ["position"]);
  assert.deepEqual(chooseHints(withHints(s, "cpu", ["position"]), "cpu", BEGINNER, always), []);
});

test("a sharp CPU keeps $4 per open spot back: $1 short buys nothing, exactly enough buys the tier", () => {
  const s = mysteryDraft("choose-keep");
  const keep = ROSTER_SIZE * HINT_POLICY.keepPerSlot;
  assert.deepEqual(chooseHints({ ...s, cpuBudget: keep + HINT_COSTS.tier - 1 }, "cpu", SHARP, middling), []);
  assert.deepEqual(chooseHints({ ...s, cpuBudget: keep + HINT_COSTS.tier }, "cpu", SHARP, middling), ["tier"]);
});

test("choosing for the user's side reads the user's money: with $0 it buys nothing", () => {
  const s = mysteryDraft("choose-side");
  assert.deepEqual(chooseHints({ ...s, userBudget: 0 }, "user", SHARP, middling), []);
});

test("a sharp CPU skips the tier when everyone who could be up is rated about the same", () => {
  // Fan Favorites is mostly Gold and Platinum. Once its lowest-rated players are
  // seen (on the CPU's roster), everyone left is close enough that the tier tells it too little.
  const pool = [...getPool("fan-favorites")].sort((a, b) => a.rating - b.rating);
  const s = {
    ...mysteryDraft("choose-flat", "legend", "fan-favorites"),
    cpuRoster: [...pool.slice(0, 3).map((p) => entry(p)), null, null],
  };
  for (const p of pool.slice(3)) {
    assert.deepEqual(chooseHints({ ...s, currentPlayer: p }, "cpu", SHARP, middling), [], p.name);
  }
});

test("no level buys hints once its roster is full", () => {
  const s = mysteryDraft("choose-full");
  const full = s.pool.slice(1, 1 + ROSTER_SIZE).map((p) => entry(p));
  for (const sharpness of [BEGINNER, SHARP]) {
    assert.deepEqual(chooseHints({ ...s, cpuRoster: full }, "cpu", sharpness, always), [], `sharpness ${sharpness}`);
  }
});

test("no level buys hints when no player is up", () => {
  const s = { ...mysteryDraft("choose-noneup"), currentPlayer: null };
  for (const sharpness of [BEGINNER, SHARP]) assert.deepEqual(chooseHints(s, "cpu", sharpness, always), []);
});

test("no level buys hints on a player already seen (passed back and up again)", () => {
  const start = mysteryDraft("choose-seen");
  const up = start.currentPlayer!;
  const passed = withSeed("choose-seen:r", () => resolveRound(start, { passed: true }, { passed: true }));
  const again = { ...settle(passed), currentPlayer: up };
  for (const sharpness of [BEGINNER, SHARP]) assert.deepEqual(chooseHints(again, "cpu", sharpness, always), []);
});

test("brainHints: no level buys hints with no player up or a full roster", () => {
  const s = mysteryDraft("brain-none");
  const full = { ...s, cpuRoster: s.pool.slice(1, 1 + ROSTER_SIZE).map((p) => entry(p)) };
  for (const tier of ["rookie", "legend"] as const) {
    assert.deepEqual(brainHints({ ...s, currentPlayer: null }, tier), [], `${tier}, nobody up`);
    assert.deepEqual(brainHints(full, tier), [], `${tier}, full roster`);
  }
});

// Invalid input: not applicable. The state comes from the draft engine and the
// sharpness from the level table (cpuBrain); neither is player input.
