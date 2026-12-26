// Courts a GM builds (src/domain/progression/cosmeticMixes.ts): a style and a color for each part. Banners aren't
// built any more (they're bannerStyles' twelve solids, forty teams and sixteen gradients).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  courtOf,
  mixColorItem,
  mixId,
  mixStyleItem,
  ownedAs,
  ownsMix,
  parseMix,
} from "@/domain/progression/cosmeticMixes";
import { parseStyle, buildStyle } from "@/domain/progression/cosmetics";
import { wornItems } from "@/domain/progression/lockerSlots";

// ── Happy ────────────────────────────────────────────────────────────

test("a build's id is its style and a color for each part, and reads back", () => {
  const id = mixId("stripes", ["green", "white", "yellow", "blue"]);
  assert.equal(id, "mix-stripes.green.white.yellow.blue");
  assert.equal(mixStyleItem("stripes"), "mix-stripes", "what's bought for it");
  assert.deepEqual(parseMix("court", id), {
    slot: "court",
    style: "stripes",
    colors: ["green", "white", "yellow", "blue"],
  });
  assert.equal(ownedAs("court", id), "mix-stripes");
  assert.equal(ownedAs("court", "court-red"), "court-red");
});

test("a built court is a maple gym with the lane, band and center in its colors", () => {
  const c = courtOf("mix-stripes.green.white.yellow.blue")!;
  assert.deepEqual(
    [c.floor, c.paintStyle, c.paint, c.trim, c.apron?.color, c.center],
    ["maple", "stripes", "#16A34A", "#F4F4F5", "#EAB308", "#2563EB"],
  );
  assert.equal(courtOf("mix-fade.red.black.blue")!.trim, "#7F1D1D", "a fading lane fades into its dark shade");
});

test("a GM can wear a build once they own its style and every color in it (white is everyone's)", () => {
  const owned = ["court:mix-stripes", "court:court-blue", "court:court-red", "court:court-yellow"];
  assert.equal(ownsMix("court", "mix-stripes.blue.white.red.yellow", owned), true);
  assert.deepEqual([mixColorItem("court", "red"), mixColorItem("court", "white")], ["court-red", null]);
});

test("a worn build is kept in the style and listed under its style, with its own name", () => {
  const style = parseStyle(buildStyle({ avatar: null, court: "mix-solid.red.blue.yellow", courtTier: 3 }));
  assert.equal(style.court, "mix-solid.red.blue.yellow");
  assert.deepEqual(wornItems(style).court, {
    slot: "court",
    key: "mix-solid",
    id: "mix-solid.red.blue.yellow",
    label: "Custom solid lane",
    tier: 3,
  });
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a build is off without its style or any of its colors", () => {
  assert.equal(ownsMix("court", "mix-solid.red.red.red", ["court:court-red"]), false);
  assert.equal(ownsMix("court", "mix-solid.red.blue.red", ["court:mix-solid", "court:court-red"]), false);
  assert.equal(ownsMix("court", "mix-solid.red.red.red", ["header:mix-solid", "header:band-red"]), false);
});

test("a banner built before banners were redone isn't one any more", () => {
  assert.equal(parseStyle(buildStyle({ avatar: null, header: "mix-blend.red.purple" })).header, undefined);
});

// ── Invalid input ────────────────────────────────────────────────────

test("an id that isn't a build for the slot isn't one, and isn't kept in a style", () => {
  for (const id of [
    "mix-solid.red",
    "mix-solid.red.red.red.red",
    "mix-solid.white.red.red",
    "mix-glitter.red.blue.red",
    "mix-solid.red.gold.red",
    "mix-solid",
    "solid.red.red.red",
  ])
    assert.equal(parseMix("court", id), null, id);
  assert.equal(courtOf("mix-solid.white.red.red"), undefined, "no white lane under white lines");
  assert.equal(parseStyle(buildStyle({ avatar: null, court: "mix-solid.red.gold.red" })).court, undefined);
});
