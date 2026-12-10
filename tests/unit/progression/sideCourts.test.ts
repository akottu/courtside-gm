// The courts behind each side of a game (sideCourts, src/domain/progression/cosmetics.ts): against the CPU
// both sides play on the user side's court; head-to-head each side has its own.
import { test } from "node:test";
import assert from "node:assert/strict";
import { sideCourts } from "@/domain/progression/cosmetics";

// ── Happy ────────────────────────────────────────────────────────────

test("your own game against the CPU: the CPU plays on your court too", () => {
  assert.deepEqual(sideCourts(undefined, "BOS@2"), { user: "BOS@2", opp: "BOS@2" });
});

test("someone else's game against the CPU: both sides on their court, not yours", () => {
  assert.deepEqual(sideCourts({ user: "usa" }, "BOS"), { user: "usa", opp: "usa" });
});

test("head-to-head: each side on its own court", () => {
  assert.deepEqual(sideCourts({ user: "BOS", opp: "LAL@3" }, "BOS"), { user: "BOS", opp: "LAL@3" });
});

// ── Sad ──────────────────────────────────────────────────────────────

test("head-to-head against someone with no court: theirs stays plain, not a copy of yours", () => {
  assert.deepEqual(sideCourts({ user: "BOS", opp: undefined }, "BOS"), { user: "BOS", opp: undefined });
  assert.deepEqual(sideCourts({ user: "BOS", opp: null }, "BOS"), { user: "BOS", opp: undefined });
});

test("no court on either side: both plain", () => {
  assert.deepEqual(sideCourts(undefined, undefined), { user: undefined, opp: undefined });
  assert.deepEqual(sideCourts({}, "BOS"), { user: undefined, opp: undefined });
});
