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

test("tier II: a solid pulses between its color and white, a gradient's colors flow; III adds a bright glow", () => {
  const hex = NAME_COLORS[SOLID].css;
  const two = nameStyle(SOLID, 2);
  assert.equal(two.backgroundColor, hex);
  assert.equal(two.backgroundImage, undefined, "no gradient laid over a solid");
  assert.match(String(two.animation), /^cosmetic-name-pulse /);
  assert.equal(two.filter, undefined);
  assert.match(String(nameStyle(SOLID, 3).filter), new RegExp(`drop-shadow\\(0 0 8px ${hex}`));
  const flowing = nameStyle("ROYAL", 2);
  assert.equal(flowing.backgroundImage, flowGradient(NAME_COLORS.ROYAL.css));
  assert.match(String(flowing.animation), /^cosmetic-flow /);
});

test("tier IV runs a light band across and the glow swells; V adds glints drifting through", () => {
  const hex = NAME_COLORS[SOLID].css;
  const four = nameStyle(SOLID, 4);
  const five = nameStyle(SOLID, 5);
  assert.ok(String(four.backgroundImage).startsWith("linear-gradient(100deg,transparent 0 42%,rgba(255,255,255"));
  assert.match(String(four.animation), /cosmetic-name-band-plain 4s .*cosmetic-name-pulse .*cosmetic-name-glow/);
  assert.equal(four.backgroundColor, hex, "the solid keeps pulsing under the band");
  const pulse = (s: object) => (s as Record<string, unknown>)["--name-pulse"];
  assert.equal(pulse(nameStyle(SOLID, 2)), "#FFFFFF", "II pulses all the way to white");
  assert.notEqual(pulse(four), "#FFFFFF", "IV only part way, so the white band shows");
  assert.equal((four as Record<string, unknown>)["--name-glow"], `${hex}ee`);
  assert.equal(four.filter, undefined, "the glow swells by keyframes, not a fixed filter");
  assert.equal(String(five.backgroundImage).split("radial-gradient").length, 2, "one glints layer");
  assert.match(String(five.animation), /^cosmetic-name-band-glints 4s/);
  const gradient = nameStyle("ROYAL", 5);
  assert.ok(String(gradient.backgroundImage).endsWith(flowGradient(NAME_COLORS.ROYAL.css)));
  assert.match(String(gradient.animation), /^cosmetic-name-band-glints-flow 4s/);
  assert.equal(String(gradient.backgroundSize).split(",").length, 3);
  for (const s of [four, five, gradient]) assert.equal(s.color, "transparent");
});

test("tier V keeps the name's own colors: the only other color is white light", () => {
  const style = nameStyle(SOLID, 5);
  const hexes = String(style.backgroundImage).match(/#[0-9A-Fa-f]{6}/g) ?? [];
  assert.ok(
    hexes.every((h) => h.toUpperCase() === "#FFFFFF"),
    hexes.join(","),
  );
  assert.equal(style.backgroundColor, NAME_COLORS[SOLID].css);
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
