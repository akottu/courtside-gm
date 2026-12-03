// The CPU playing a seat in a head-to-head match after its owner goes quiet
// (cpuActionFor for round bids, cpuListFor for sealed lists;
// src/domain/pvp/pvpEngine.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { afterBidPatch, autoPlacePatch, cpuActionFor, cpuListFor, sealedPool } from "@/domain/pvp/pvpEngine";
import type { Side } from "@/domain/types";
import { activeMatch, apply, newMatch, sealedMatch } from "../../helpers/pvp";

function playWithCpuSeat(seed: string, cpuSide: Side) {
  let m = { ...activeMatch(seed), ...(cpuSide === "cpu" ? { guest_cpu: true } : { host_cpu: true }) };
  const bids: { amount: number; budget: number }[] = [];
  for (let g = 0; g < 80 && m.status === "active"; g++) {
    const s = m.state!;
    if (s.phase === "placing") {
      m = apply(m, autoPlacePatch(m));
      continue;
    }
    const cpuBudget = cpuSide === "cpu" ? s.cpuBudget : s.userBudget;
    const personBudget = cpuSide === "cpu" ? s.userBudget : s.cpuBudget;
    const cpu = cpuBudget > 0 ? cpuActionFor(m, cpuSide) : null;
    if (cpu && !cpu.passed) bids.push({ amount: cpu.amount, budget: cpuBudget });
    const person = personBudget > 0 ? { passed: false, amount: Math.min(personBudget, g % 4) } : null;
    m = apply(m, cpuSide === "cpu" ? afterBidPatch(m, person, cpu) : afterBidPatch(m, cpu, person));
  }
  return { m, bids };
}

test("the CPU playing the guest's seat bids whole dollars within that seat's budget to the end of the match", () => {
  for (let i = 0; i < 4; i++) {
    const { m, bids } = playWithCpuSeat(`cpu-guest-${i}`, "cpu");

    assert.equal(m.status, "done", `match ${i}`);
    assert.ok(bids.length > 0, "the CPU bid at least once");
    for (const b of bids) assert.ok(Number.isInteger(b.amount) && b.amount >= 0 && b.amount <= b.budget, `${b.amount}`);
  }
});

test("the CPU playing the host's seat bids from the host's budget, not the guest's", () => {
  for (let i = 0; i < 4; i++) {
    const { m, bids } = playWithCpuSeat(`cpu-host-${i}`, "user");

    assert.equal(m.status, "done", `match ${i}`);
    for (const b of bids) assert.ok(Number.isInteger(b.amount) && b.amount >= 0 && b.amount <= b.budget, `${b.amount}`);
  }
});

test("with nobody up for bids, the CPU passes", () => {
  const m = activeMatch("cpu-no-player");
  const idle = { ...m, state: { ...m.state!, currentPlayer: null } };

  assert.deepEqual(cpuActionFor(idle, "cpu"), { passed: true });
});

test("a CPU sealed list covers the whole pool, in pool order, each line a pass or an affordable whole-dollar bid", () => {
  for (const side of ["user", "cpu"] as const) {
    const m = sealedMatch(`cpu-list-${side}`);

    const list = cpuListFor(m, side);

    assert.deepEqual(
      list.map((l) => l.player_id),
      sealedPool(m.state!).map((p) => p.id),
    );
    assert.ok(
      list.some((l) => !l.passed),
      "it bids on someone",
    );
    for (const l of list) {
      assert.ok(l.passed ? l.amount === 0 : Number.isInteger(l.amount) && l.amount >= 0 && l.amount <= 25);
    }
  }
});

test("a CPU sealed list for a match with no draft is empty", () => {
  assert.deepEqual(cpuListFor(newMatch("cpu-list-none", "hall-of-fame", "sealed"), "cpu"), []);
});
