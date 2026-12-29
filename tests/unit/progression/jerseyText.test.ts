// Jersey lettering geometry (src/domain/progression/jerseyText.ts): the word's arc and where each letter goes on it,
// as a browser sets SVG textPath (centered, letter-spaced, squeezed when fitted).
import { test } from "node:test";
import assert from "node:assert/strict";
import { arcLayout, jerseyArc, pointOnArc, WORD_ARC } from "@/domain/progression/jerseyText";

const close = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

// ── Happy ────────────────────────────────────────────────────────────

test("a straight arc's length is its span, and its midpoint is halfway, running level", () => {
  const flat = jerseyArc([0, 10], [20, 10], [40, 10]);
  close(flat.length, 40, 1e-3);
  const mid = pointOnArc(flat, 20);
  close(mid.x, 20, 1e-3);
  close(mid.y, 10, 1e-3);
  close(mid.angle, 0, 1e-3);
});

test("a centered word sits in the middle of the arc, letters spaced by their widths plus the letter spacing", () => {
  const t = { arc: WORD_ARC, spacing: 0.05, fitted: null, size: 10 };
  const layout = arcLayout(t, [6, 6, 6]);
  const total = 3 * (6 + 0.5);
  close(layout[0].center, (WORD_ARC.length - total) / 2 + 3);
  close(layout[1].center - layout[0].center, 6.5);
  assert.ok(layout.every((l) => l.squeeze === 1));
});

test("a fitted word is squeezed to its length and centered on the arc", () => {
  const t = { arc: WORD_ARC, spacing: 0.05, fitted: 30, size: 10 };
  const layout = arcLayout(t, [8, 8, 8, 8, 8]);
  const squeeze = 30 / (5 * 8.5);
  assert.ok(layout.every((l) => Math.abs(l.squeeze - squeeze) < 1e-9));
  close(layout[0].center, (WORD_ARC.length - 30) / 2 + 4 * squeeze);
});

test("the chest arc rises to its middle: a letter at the middle sits higher than at the ends", () => {
  const mid = pointOnArc(WORD_ARC, WORD_ARC.length / 2);
  const end = pointOnArc(WORD_ARC, 0);
  assert.ok(mid.y < end.y);
  close(mid.angle, 0, 0.05);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a point past the arc's end carries on along its last direction, beyond the end", () => {
  const end = pointOnArc(WORD_ARC, WORD_ARC.length);
  const past = pointOnArc(WORD_ARC, WORD_ARC.length + 5);
  close(end.x, WORD_ARC.b[0], 1e-3);
  close(Math.hypot(past.x - end.x, past.y - end.y), 5, 1e-3);
  assert.ok(past.x > WORD_ARC.b[0] && past.y > WORD_ARC.b[1], "down and to the right, as the arc ends");
});

// ── Invalid input ────────────────────────────────────────────────────

test("no letters lay out to nothing", () => {
  assert.deepEqual(arcLayout({ arc: WORD_ARC, spacing: 0.05, fitted: 30, size: 10 }, []), []);
});
