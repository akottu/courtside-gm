/**
 * Action: Survivor's rules (src/domain/modes/survivor): the CPU level each
 * round (survivorLevel), who retires after a win (retiringSlot), who can
 * replace him (replacementChoices, signReplacement), and the fresh CPU team
 * each later round (survivorOpponent).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  replacementChoices,
  retiringSlot,
  signReplacement,
  SURVIVOR_ROUNDS_PER_LEVEL,
  survivorFreeAgents,
  survivorLevel,
  survivorOpponent,
  survivorStrength,
  survivorTarget,
  SURVIVOR_START_EDGE,
  SURVIVOR_STEP,
} from "@/domain/modes/survivor";
import { getPool } from "@/domain/players/pools";
import type { Player, Roster } from "@/domain/types";

const pool = [...getPool("modern-day")].sort((a, b) => a.id - b.id);
const entry = (player: Player) => ({ player, paid: 1, userBid: 1, cpuBid: 0 });
const byRating = [...pool].sort((a, b) => b.rating - a.rating);

// ── Happy ────────────────────────────────────────────────────────────

test("Starter for the first rounds, a level up every few, then Legend for good", () => {
  assert.equal(survivorLevel(1), "starter");
  assert.equal(survivorLevel(SURVIVOR_ROUNDS_PER_LEVEL), "starter");
  assert.equal(survivorLevel(SURVIVOR_ROUNDS_PER_LEVEL + 1), "all-star");
  assert.equal(survivorLevel(200), "legend");
});

test("after a win the highest-rated player retires; his replacement takes his slot, free", () => {
  const roster: Roster = [
    entry(byRating[4]),
    entry(byRating[0]),
    entry(byRating[3]),
    entry(byRating[2]),
    entry(byRating[1]),
  ];
  const slot = retiringSlot(roster);
  assert.equal(slot, 1);
  const signed = signReplacement(roster, slot, byRating[10]);
  assert.equal(signed[1]?.player.id, byRating[10].id);
  assert.equal(signed[1]?.paid, 0);
  assert.deepEqual(
    signed.filter((_, i) => i !== 1),
    roster.filter((_, i) => i !== 1),
  );
});

test("the replacements are everyone not taken yet, best first", () => {
  const taken = byRating.slice(0, 10).map((p) => p.id);
  const left = replacementChoices(pool, taken);
  assert.equal(left.length, pool.length - 10);
  assert.ok(left.every((p) => !taken.includes(p.id)));
  for (let i = 1; i < left.length; i++) assert.ok(left[i - 1].rating >= left[i].rating);
});

test("a later round's opponent is a full team from your own pool, the same for the same run", () => {
  const a = survivorOpponent(4, "modern-day", "run-1", 80);
  assert.equal(a.filter(Boolean).length, 5);
  assert.ok(a.every((e) => e && pool.some((p) => p.id === e.player.id)));
  assert.deepEqual(
    a.map((e) => e?.player.id),
    survivorOpponent(4, "modern-day", "run-1", 80).map((e) => e?.player.id),
  );
});

test("the opponent is built to the target: round 2 a few points under your team, a step closer each round", () => {
  assert.equal(survivorTarget(85, 2), 85 - SURVIVOR_START_EDGE);
  assert.equal(survivorTarget(85, 5), 85 - SURVIVOR_START_EDGE + 3 * SURVIVOR_STEP);
  for (const [k, target] of [
    [0, 72],
    [1, 75],
    [2, 78],
  ]) {
    const team = survivorOpponent(2, "modern-day", `run-target-${k}`, target);
    const strength = survivorStrength(team, "modern-day");
    assert.ok(Math.abs(strength - target) <= 1.5, `target ${target}: built ${strength.toFixed(2)}`);
  }
});

test("the free agents are drawn from the pool's players who weren't in the draft", () => {
  const draftPool = byRating.slice(0, 10);
  const agents = survivorFreeAgents("modern-day", draftPool);
  assert.ok(agents.length > 0);
  assert.ok(agents.every((p) => !draftPool.some((d) => d.id === p.id)));
  assert.ok(agents.every((p) => pool.some((q) => q.id === p.id)));
});

// ── Sad ──────────────────────────────────────────────────────────────

test("equal ratings: the earliest slot retires; nobody left: no choices", () => {
  const twin = byRating[0];
  assert.equal(retiringSlot([null, entry(twin), entry(twin)]), 1);
  assert.deepEqual(
    replacementChoices(
      pool,
      pool.map((p) => p.id),
    ),
    [],
  );
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a pool with no one outside the draft has no free agents", () => {
  assert.deepEqual(survivorFreeAgents("modern-day", pool), []);
});

test("an empty roster has no one to retire, and a slot off the roster changes nothing", () => {
  assert.equal(retiringSlot([null, null]), -1);
  const roster: Roster = [entry(byRating[0])];
  assert.equal(signReplacement(roster, 5, byRating[1]), roster);
  assert.equal(survivorLevel(-2), "starter");
});
