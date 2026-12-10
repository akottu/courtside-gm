// A name color at its tier (nameStyle, src/domain/progression/cosmetics.ts): I as it always was, II flows
// on a gradient that loops, III also glows.
import { test } from "node:test";
import assert from "node:assert/strict";
import { firstHex, flowGradient, NAME_COLORS, nameStyle } from "@/domain/progression/cosmetics";

const SOLID = Object.keys(NAME_COLORS).find((k) => !NAME_COLORS[k].gradient)!;

// ── Happy ────────────────────────────────────────────────────────────

test("tier I of a solid color is the plain color, and of a gradient the gradient clipped to the text", () => {
  assert.deepEqual(nameStyle(SOLID), { color: NAME_COLORS[SOLID].css });
  assert.equal(nameStyle("ATL").backgroundImage, NAME_COLORS.ATL.css);
});

test("tier II of any color flows on a gradient that starts and ends on its first color; III also glows", () => {
  const two = nameStyle(SOLID, 2);
  const hex = NAME_COLORS[SOLID].css;
  assert.match(String(two.animation), /cosmetic-flow/);
  assert.equal(two.backgroundImage, flowGradient(hex));
  assert.match(flowGradient(hex), new RegExp(`^linear-gradient\\(90deg,${hex},#[0-9A-F]{6},${hex}\\)$`));
  assert.equal(two.filter, undefined);
  assert.match(String(nameStyle(SOLID, 3).filter), new RegExp(`drop-shadow\\(.*${hex}`));
});

test("a team gradient flows through its own colors and back to the first", () => {
  const stops = NAME_COLORS.ATL.css.match(/#[0-9A-Fa-f]{6}/g)!;
  assert.equal(flowGradient(NAME_COLORS.ATL.css), `linear-gradient(90deg,${[...stops, stops[0]].join(",")})`);
});

// ── Sad / Invalid ────────────────────────────────────────────────────

test("no color, or an unknown one, has no style at any tier", () => {
  assert.deepEqual([nameStyle(undefined, 3), nameStyle("nope", 2)], [{}, {}]);
});

test("a CSS value with no hex color glows white", () => {
  assert.equal(firstHex("red"), "#FFFFFF");
});
