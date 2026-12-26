/**
 * Action: how many beads (a Premium ring at tier I) and rope strands (a solid at tier II) go round a ring, by how far
 * out its band starts (beadCount, ropeStrands, src/domain/progression/ringStyles.ts).
 *
 * Sad path: a thicker band fits fewer. Invalid input: a band too thick to fit one each still gets one per color.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { beadCount, ropeStrands } from "@/domain/progression/ringStyles";

// ── Happy path ────────────────────────────────────────────────────────────────

test("beads fill the band side by side, a whole number of times through the colors", () => {
  // Inner edge at 0.82: about 31 fit, so 30 for three colors, 30 for five.
  assert.deepEqual([beadCount(3, 0.82), beadCount(5, 0.82)], [30, 30]);
  assert.equal(beadCount(4, 0.82) % 4, 0);
});

test("a rope has about two strands to every bead", () => {
  assert.equal(ropeStrands(0.82), Math.round((2.2 * Math.PI * 1.82) / 0.18));
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a thicker band fits fewer beads and strands", () => {
  assert.ok(beadCount(3, 0.6) < beadCount(3, 0.82));
  assert.ok(ropeStrands(0.6) < ropeStrands(0.82));
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a band too thick for even one bead each still shows every color once", () => {
  assert.equal(beadCount(5, 0), 5);
});
