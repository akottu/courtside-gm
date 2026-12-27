// How a court's colors are kept readable (src/domain/progression/courtPaint.ts): lines and lettering keep the
// court's own color where it stands out, else white or black; the rim leaves orange on warm paint.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bandInk,
  contrast,
  firstHex,
  floorBase,
  floorCss,
  honorInk,
  inkOn,
  MAPLE,
  pctX,
  pctY,
  RIM,
  rimOn,
} from "@/domain/progression/courtPaint";
import { courtLook } from "@/domain/progression/courtStyles";

const W = "#FFFFFF";
const K = "#0A0A0A";

// ── Happy ────────────────────────────────────────────────────────────

test("contrast runs from 1 for one color to 21 for black on white, either way round", () => {
  assert.equal(contrast("#123456", "#123456"), 1);
  assert.equal(Math.round(contrast("#000000", W)), 21);
  assert.equal(contrast(W, "#000000"), contrast("#000000", W));
});

test("a line or band lettering that stands out keeps its own color", () => {
  assert.equal(inkOn("#FDB927", "#552583"), "#FDB927", "Lakers gold on purple");
  assert.equal(bandInk("#FDB927", "#552583"), "#FDB927");
});

test("the rim stays orange on cool or dark paint", () => {
  for (const paint of ["#1D428A", "#007A33", "#111111", "#C4CED4"]) assert.equal(rimOn(paint), RIM, paint);
  assert.equal(rimOn(undefined), RIM, "no paint: the floor's own");
});

test("a team's honors take the first of its colors that stands out on its floor", () => {
  const look = courtLook("LAL", 1)!;
  const ink = honorInk(look, "#C99A5E");
  assert.ok(contrast(ink, "#C99A5E") >= 2.5, ink);
});

test("a spot on the half court in feet is a share of its 50-foot width and 47-foot length", () => {
  assert.deepEqual([pctX(25), pctX(0), pctY(47), pctY(18.8)], ["50%", "0%", "100%", "40%"]);
});

test("a floor's main color: a painted floor's first color, a blacktop's asphalt, or the boards' wood", () => {
  const home = courtLook("SKY", 1)!;
  assert.equal(floorBase({ ...home, floor: "painted", floorColor: "linear-gradient(#112233, #445566)" }), "#112233");
  assert.equal(floorBase({ ...home, floor: "asphalt", floorColor: "#2B2B2B" }), "#2B2B2B");
  assert.equal(floorBase({ ...home, floor: "ebony" }), "#1C1917");
  assert.equal(floorBase(home), "#C99A5E", "maple");
});

test("a floor's background lays its texture over its own color, the color last so the CSS is valid", () => {
  const home = courtLook("SKY", 1)!;
  assert.equal(floorCss(home), MAPLE);
  assert.ok(floorCss({ ...home, floor: "asphalt", floorColor: "#2B2B2B" }).endsWith(",#2B2B2B"));
  assert.ok(floorCss({ ...home, floor: "painted", floorColor: "#334455" }).endsWith(",#334455"));
  assert.ok(floorCss({ ...home, floor: "honeycomb" }).endsWith(MAPLE), "plain maple under the honeycomb");
});

test("the first #RRGGBB in a color or gradient, or the fallback when there's none", () => {
  assert.equal(firstHex("linear-gradient(90deg, #ABCDEF 0 50%, #123456)", "#000000"), "#ABCDEF");
  assert.equal(firstHex("gold", "#000000"), "#000000");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a line that would vanish into what's under it turns white or black, whichever shows more", () => {
  assert.equal(inkOn("#1D428A", "#17408B"), W, "blue on blue: white");
  assert.equal(inkOn("#FFF5CC", "#FFFFFF"), K, "cream on white: near-black");
  assert.equal(bandInk("#CE1141", "#BA0C2F"), W, "red lettering on a red band: white");
});

test("the rim turns white or black on red, orange or yellow paint it would vanish into", () => {
  assert.equal(rimOn("#CE1141"), W, "Bulls red");
  assert.equal(rimOn("#F58426"), K, "Knicks orange");
  assert.equal(rimOn("#FDB927"), K, "Lakers gold");
});

test("a floor none of the court's colors stands out on gets white or black honors", () => {
  const look = { ...courtLook("SKY", 1)!, keyEdge: undefined, centerRing: undefined };
  const floor = look.key;
  const ink = honorInk({ ...look, apron: { ...look.apron, color: floor, ink: floor }, center: floor }, floor);
  assert.ok([W, K].includes(ink.toUpperCase()), ink);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a gradient or named color in the court's colors is skipped when choosing the honors' color", () => {
  const look = courtLook("dynasty", 1)!;
  const ink = honorInk({ ...look, keyEdge: "linear-gradient(red, blue)", centerRing: "gold" }, "#C99A5E");
  assert.match(ink, /^#[0-9A-F]{6}$/i);
});
