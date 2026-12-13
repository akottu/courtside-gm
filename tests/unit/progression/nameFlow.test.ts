// A name color at its tier (nameStyle, src/domain/progression/cosmetics.ts): I as it always was, II flows
// on a gradient that loops, III also glows, IV adds glints, V a light gliding across as the glow swells.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bannerImage,
  firstHex,
  flowGradient,
  loopsAround,
  NAME_COLORS,
  nameStyle,
} from "@/domain/progression/cosmetics";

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

test("tier IV adds glints drifting over the flowing color; V a white light gliding over them while the glow swells", () => {
  const hex = NAME_COLORS[SOLID].css;
  const four = nameStyle(SOLID, 4);
  const five = nameStyle(SOLID, 5);
  assert.match(String(four.animation), /cosmetic-name-4/);
  // Layers, top first: (the light,) glints, the flowing color.
  assert.equal(String(four.backgroundImage).split("radial-gradient").length, 2);
  assert.ok(String(four.backgroundImage).endsWith(flowGradient(hex)));
  assert.match(String(four.filter), new RegExp(`drop-shadow\\(.*${hex}`));
  assert.match(String(five.animation), /cosmetic-name-5 .*, cosmetic-name-glow/);
  assert.ok(String(five.backgroundImage).startsWith("linear-gradient(100deg,transparent 0 42%,rgba(255,255,255"));
  assert.ok(String(five.backgroundImage).endsWith(flowGradient(hex)));
  assert.equal(String(five.backgroundSize).split(",").length, 3);
  // The glow swells from its own color (a CSS variable the keyframes read), not a fixed filter.
  assert.equal((five as Record<string, unknown>)["--name-glow"], `${hex}99`);
  assert.equal(five.filter, undefined);
  for (const s of [four, five]) assert.equal(s.color, "transparent");
});

test("tier V keeps the name's own colors: the only other color is white light", () => {
  const hexes = String(nameStyle(SOLID, 5).backgroundImage).match(/#[0-9A-Fa-f]{6}/g)!;
  const own = String(flowGradient(NAME_COLORS[SOLID].css)).match(/#[0-9A-Fa-f]{6}/g)!;
  assert.ok(
    hexes.every((h) => own.includes(h) || h.toUpperCase() === "#FFFFFF"),
    hexes.join(","),
  );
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
