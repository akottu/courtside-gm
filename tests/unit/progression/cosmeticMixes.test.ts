import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bannerOf,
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
import { HEADERS } from "@/domain/progression/premiumCosmetics";

// ── Happy ────────────────────────────────────────────────────────────

test("a build's id is its style and a color for each part, and reads back", () => {
  const id = mixId("blend3", ["red", "white", "blue"]);
  assert.equal(id, "mix-blend3.red.white.blue");
  assert.equal(mixStyleItem("blend3"), "mix-blend3", "what's bought for it");
  assert.deepEqual(parseMix("header", id), { slot: "header", style: "blend3", colors: ["red", "white", "blue"] });
  assert.deepEqual(parseMix("court", "mix-stripes.green.white.yellow.blue")?.colors, [
    "green",
    "white",
    "yellow",
    "blue",
  ]);
});

test("a built banner is drawn in its colors, named for them, and its tiers are its style's", () => {
  assert.deepEqual(bannerOf("mix-blend.red.purple"), {
    label: "Red → Purple",
    css: "linear-gradient(120deg,#DC2626,#7C3AED)",
  });
  assert.equal(bannerOf("band-red"), HEADERS["band-red"], "a banner from the table is itself");
  assert.equal(ownedAs("header", "mix-blend.red.purple"), "mix-blend");
  assert.equal(ownedAs("header", "band-red"), "band-red");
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
  const owned = ["header:mix-stripes", "header:band-blue", "header:band-red"];
  assert.equal(ownsMix("header", "mix-stripes.blue.white.red", owned), true);
  assert.deepEqual(
    [mixColorItem("header", "red"), mixColorItem("court", "red"), mixColorItem("court", "white")],
    ["band-red", "court-red", null],
  );
});

test("a worn build is kept in the style and listed under its style, with its own name", () => {
  const style = parseStyle(buildStyle({ avatar: null, header: "mix-blend.red.purple", headerTier: 3 }));
  assert.equal(style.header, "mix-blend.red.purple");
  assert.deepEqual(wornItems(style).header, {
    slot: "header",
    key: "mix-blend",
    id: "mix-blend.red.purple",
    label: "Red → Purple",
    tier: 3,
  });
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a build is off without its style or any of its colors", () => {
  assert.equal(ownsMix("header", "mix-blend.red.purple", ["header:band-red", "header:band-purple"]), false);
  assert.equal(ownsMix("header", "mix-blend.red.purple", ["header:mix-blend", "header:band-red"]), false);
  assert.equal(ownsMix("court", "mix-solid.red.red.red", ["header:mix-solid", "header:band-red"]), false);
});

// ── Invalid input ────────────────────────────────────────────────────

test("an id that isn't a build for the slot isn't one, and isn't kept in a style", () => {
  for (const id of [
    "mix-blend.red",
    "mix-blend.red.purple.blue",
    "mix-blend.white.red",
    "mix-solid.red.red.red",
    "mix-glitter.red.blue",
    "mix-blend.red.gold",
    "mix-blend",
    "blend.red.purple",
  ])
    assert.equal(parseMix("header", id), null, id);
  assert.equal(parseMix("court", "mix-solid.white.red.red"), null, "no white lane under white lines");
  assert.equal(bannerOf("mix-blend.white.red"), undefined);
  assert.equal(courtOf("mix-solid.white.red.red"), undefined);
  assert.equal(ownsMix("header", "mix-blend.red.gold", ["header:mix-blend", "header:band-red"]), false);
  assert.equal(parseStyle(buildStyle({ avatar: null, header: "mix-blend.red.gold" })).header, undefined);
});
