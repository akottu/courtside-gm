/**
 * Action: a head-to-head draft for the four modes that used to be CPU-only
 * (createMatchDraft, src/domain/modes/modes.ts): Second Price, Downhill and
 * Package Deal each switch on their own rule, and no other mode carries it.
 * (Split from createMatchDraft.test.ts, which another change was editing;
 * Sealed List is a group game only, see isGameMode.)
 */
import assert from "node:assert/strict";
import { cpuModeOf } from "@/domain/cpu/cpuBrain";
import { test } from "node:test";
import { createMatchDraft, GAME_MODES, type GameModeId } from "@/domain/modes/modes";
import { pairOf } from "@/domain/modes/packageDeal";
import { STEAL_COUNT } from "@/domain/modes/steal";
import { withSeed } from "@/domain/rng";
import { DEFAULT_POOL } from "@/domain/types";

const draft = (id: GameModeId, category: string = DEFAULT_POOL) =>
  withSeed(`h2h-${id}`, () => createMatchDraft(id, category));

// ── Happy path ────────────────────────────────────────────────────────────────

test("a Second Price match is played second-price: the winner pays the runner-up's bid", () => {
  assert.equal(draft("second-price").secondPrice, true);
});

test("an Open Book match is the standard draft, named Open Book (both GMs see the queue), so its CPU plays Open Book", () => {
  const d = draft("open-book");
  assert.equal(d.mode, "open-book");
  assert.equal(d.queue.length + 1, d.pool.length);
  assert.equal(cpuModeOf(d), "open-book");
});

test("a Luxury Tax match: $50 each to the hard cap, $25 the money that counts, the tax rule on", () => {
  const d = draft("luxury-tax");
  assert.deepEqual([d.userBudget, d.cpuBudget, d.economyBudget, d.luxuryTax], [50, 50, 25, true]);
  assert.equal(cpuModeOf(d), "luxury-tax");
});

test("a Steal match starts each side with both its steals and none on offer, and its CPU plays Steal", () => {
  const d = draft("steal");
  assert.deepEqual(d.steal, { left: { user: STEAL_COUNT, cpu: STEAL_COUNT }, offer: null, last: null });
  assert.equal(cpuModeOf(d), "steal");
});

test("a Downhill match starts with no cap on either side", () => {
  assert.deepEqual(draft("downhill").downhill, { user: null, cpu: null });
});

test("a Package Deal match's board is pairs: every entry stands for two different players", () => {
  const d = draft("package-deal");
  assert.ok(d.pool.length > 0);
  for (const p of d.pool) {
    const pair = pairOf(d, p.id);
    assert.equal(pair?.length, 2, `${p.name} is a pair`);
    assert.notEqual(pair![0].id, pair![1].id);
  }
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("no other mode carries Second Price's, Downhill's, Package Deal's, Luxury Tax's or Steal's rule", () => {
  for (const m of GAME_MODES) {
    const d = draft(m.id);
    if (m.id !== "second-price") assert.equal(d.secondPrice, undefined, `${m.id}: second price`);
    if (m.id !== "downhill") assert.equal(d.downhill, undefined, `${m.id}: downhill`);
    if (m.id !== "package-deal") assert.equal(d.packages, undefined, `${m.id}: pairs`);
    if (m.id !== "luxury-tax") assert.equal(d.luxuryTax, undefined, `${m.id}: luxury tax`);
    if (m.id !== "steal") assert.equal(d.steal, undefined, `${m.id}: steals`);
  }
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a Package Deal match on an unknown pool is refused: too few players to pair", () => {
  assert.throws(() => draft("package-deal", "no-such-pool"), /too few players/);
});
