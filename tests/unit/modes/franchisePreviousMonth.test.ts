/**
 * previousMonth (src/domain/modes/franchise.ts): the Franchise month before
 * this one, as a "YYYY-MM" id (the month the server finishes when a new one starts).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { previousMonth } from "@/domain/modes/franchise";

// ── Happy ────────────────────────────────────────────────────────────

test("the month before November 2026 is October 2026", () => {
  assert.equal(previousMonth("2026-11"), "2026-10");
});

test("a month before October keeps its leading zero", () => {
  assert.equal(previousMonth("2026-03"), "2026-02");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("the month before January is December of the year before", () => {
  assert.equal(previousMonth("2027-01"), "2026-12");
});

// ── Invalid input ────────────────────────────────────────────────────

test("a month written without its leading zero still gives a well-formed id", () => {
  assert.equal(previousMonth("2026-3"), "2026-02");
  assert.equal(previousMonth("2027-1"), "2026-12");
});
