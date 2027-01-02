// Deficit's rating handicap in a head-to-head match (deficitHandicap,
// src/domain/pvp/pvpEngine.ts): the side that started with less money counts
// as DEFICIT_ELO_PER_DOLLAR weaker per dollar of gap, read from the draft's
// starting budgets (money spent is added back). Zero in every other mode.
// Invalid input: n/a, it takes only the stored match row and its draft.
import assert from "node:assert/strict";
import { test } from "node:test";
import { deficitHandicap } from "@/domain/pvp/pvpEngine";
import { DEFICIT_ELO_PER_DOLLAR } from "@/domain/modes/deficit";
import { activeMatch, aggressive, playMatch, thrifty } from "../../helpers/pvp";
import { deficitMatch } from "../../helpers/corePvp";

// ── Happy ───────────────────────────────────────────────────────────

test("a guest who starts $5 short counts 100 points weaker, and the host 100 points stronger", () => {
  const m = deficitMatch("deficit-guest-short", 25, 20);

  assert.deepEqual(deficitHandicap(m, m.state), {
    host: 5 * DEFICIT_ELO_PER_DOLLAR,
    guest: -5 * DEFICIT_ELO_PER_DOLLAR,
  });
});

test("a host who starts $8 short counts 160 points weaker", () => {
  const m = deficitMatch("deficit-host-short", 17, 25);

  assert.deepEqual(deficitHandicap(m, m.state), { host: -160, guest: 160 });
});

test("at the end of the draft the gap is still the starting one: money spent is counted back in", () => {
  const done = playMatch(deficitMatch("deficit-finished", 25, 19), aggressive, thrifty);
  assert.equal(done.status, "done");

  assert.deepEqual(deficitHandicap(done, done.state), { host: 120, guest: -120 });
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a Standard match has no handicap, whatever the budgets", () => {
  const m = activeMatch("deficit-standard");
  const uneven = { ...m.state!, userBudget: 25, cpuBudget: 10 };

  assert.deepEqual(deficitHandicap(m, uneven), { host: 0, guest: 0 });
});

test("a Deficit match with no draft has no handicap", () => {
  assert.deepEqual(deficitHandicap(deficitMatch("deficit-no-state", 25, 20), null), { host: 0, guest: 0 });
});
