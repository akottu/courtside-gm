// A color or gradient made to flow (flowGradient), whether a gradient loops round (loopsAround), its first color
// (firstHex) and a banner's art (bannerImage), in src/domain/progression/cosmetics.ts. Names: nameStyle.test.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { bannerImage, firstHex, flowGradient, loopsAround } from "@/domain/progression/cosmetics";

// ── Happy ────────────────────────────────────────────────────────────

test("a gradient flows through its own colors and back to the first", () => {
  const css = "linear-gradient(90deg,#E03A3E,#FFFFFF,#C1D32F)";
  assert.equal(flowGradient(css), "linear-gradient(90deg,#E03A3E,#FFFFFF,#C1D32F,#E03A3E)");
});

// ── Sad / Invalid ────────────────────────────────────────────────────

test("a CSS value with no hex color glows white", () => {
  assert.equal(firstHex("red"), "#FFFFFF");
});

// ── Banners whose art slides across (loopsAround) ────────────────────

test("a gradient that starts and ends on one color loops around; one that doesn't, or has one color, doesn't", () => {
  assert.equal(loopsAround("linear-gradient(115deg,#552583 0%,#552583 58%,#FDB927 58%,#552583 72%)"), true);
  assert.equal(loopsAround("linear-gradient(120deg,#450A0A,#991B1B)"), false);
  assert.equal(loopsAround("#552583"), false);
  assert.equal(loopsAround("red"), false);
});

// ── A banner's art (bannerImage) ─────────────────────────────────────

test("a solid banner draws as a flat image of its color, and once it moves as its color with a lighter band", () => {
  assert.equal(bannerImage("#1E3A8A"), "linear-gradient(#1E3A8A,#1E3A8A)");
  const moving = bannerImage("#1E3A8A", true);
  assert.equal(moving, flowGradient("#1E3A8A"));
  assert.ok(loopsAround(moving), "it slides across without a jump");
});

test("a gradient banner's art is its own css, moving or not", () => {
  const css = "linear-gradient(120deg,#450A0A,#991B1B)";
  assert.deepEqual([bannerImage(css), bannerImage(css, true)], [css, css]);
});

test("css that isn't a six-digit color is passed through untouched", () => {
  for (const css of ["#FFF", "red", ""]) assert.equal(bannerImage(css), css, css);
});
