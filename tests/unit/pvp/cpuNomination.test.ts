// Who a CPU or bot seat nominates in a Nomination match (cpuNominationIdFor,
// src/domain/pvp/pvpEngine.ts; the match server then sends it as that seat's
// nominatePatch). Invalid input: n/a, it takes only the stored match row.
import assert from "node:assert/strict";
import { test } from "node:test";
import { flipPerspective } from "@/domain/draft/draft";
import { cpuNominationIdFor, nominatePatch } from "@/domain/pvp/pvpEngine";
import { activeMatch, GUEST, HOST } from "../../helpers/pvp";
import { nominationMatch } from "../../helpers/corePvp";

const SEEDS = ["cpunom-a", "cpunom-b", "cpunom-c", "cpunom-d"];

// ── Happy ───────────────────────────────────────────────────────────

test("a CPU in either seat names a player its own seat may nominate right now", () => {
  for (const seed of SEEDS) {
    for (const [side, uid] of [
      ["user", HOST],
      ["cpu", GUEST],
    ] as const) {
      const m = nominationMatch(`${seed}-${side}`, side);

      const id = cpuNominationIdFor(m, side);

      assert.ok(id !== null, `${seed} ${side}`);
      const next = nominatePatch(m, uid, id).state!;
      assert.equal(next.currentPlayer!.id, id, `${seed} ${side}: the server accepts the pick`);
    }
  }
});

test("the host seat picks from its own side: with $3 against $25 it names who the guest seat would with $3 against $25", () => {
  for (const seed of SEEDS) {
    const m = nominationMatch(`${seed}-mirror`, "user");
    const s = { ...m.state!, userBudget: 3, cpuBudget: 25 };

    const hostPick = cpuNominationIdFor({ ...m, state: s }, "user");

    assert.equal(hostPick, cpuNominationIdFor({ ...m, state: flipPerspective(s) }, "cpu"), seed);
  }
});

test("the same match row gives the same pick every time (all servers agree)", () => {
  const m = nominationMatch("cpunom-same", "cpu");

  assert.equal(cpuNominationIdFor(m, "cpu", "legend"), cpuNominationIdFor(m, "cpu", "legend"));
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a CPU never picks a player who just went unsold while others are left", () => {
  for (const seed of SEEDS) {
    const m = nominationMatch(`${seed}-hold`, "cpu");
    const s = m.state!;
    const hold = s.queue.slice(0, s.queue.length - 2).map((p) => p.id);
    const held = { ...m, state: { ...s, nomination: { ...s.nomination!, hold } } };

    const id = cpuNominationIdFor(held, "cpu")!;

    assert.ok(!hold.includes(id), seed);
  }
});

test("a Standard match has nothing to nominate: no pick", () => {
  assert.equal(cpuNominationIdFor(activeMatch("cpunom-standard"), "cpu"), null);
});

test("a match with no draft yet has no pick", () => {
  assert.equal(cpuNominationIdFor({ ...nominationMatch("cpunom-nostate"), state: null }, "user"), null);
});
