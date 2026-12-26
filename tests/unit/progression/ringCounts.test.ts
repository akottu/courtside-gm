/**
 * Action: how many beads (a Premium ring at tier I) go round a ring, by how far out its band starts (beadCount,
 * src/domain/progression/ringStyles.ts).
 *
 * Sad path: a thicker band fits fewer. Invalid input: a band too thick to fit one each still gets one per color.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { beadCount } from "@/domain/progression/ringStyles";

// ── Happy path ────────────────────────────────────────────────────────────────

test("beads fill the band side by side, a whole number of times through the colors", () => {
  // Inner edge at 0.82: about 31 fit, so 30 for three colors, 30 for five.
  assert.deepEqual([beadCount(3, 0.82), beadCount(5, 0.82)], [30, 30]);
  assert.equal(beadCount(4, 0.82) % 4, 0);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a thicker band fits fewer beads", () => {
  assert.ok(beadCount(3, 0.6) < beadCount(3, 0.82));
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a band too thick for even one bead each still shows every color once", () => {
  assert.equal(beadCount(5, 0), 5);
});
