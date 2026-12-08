// Reading and writing a GM's look (parseStyle / buildStyle): avatar, name color, ring and title packed
// into the profile's one avatar column. Older rows hold a plain avatar value.
import { test } from "node:test";
import assert from "node:assert/strict";
import { NAME_COLORS, RINGS, buildStyle, parseStyle } from "@/domain/progression/cosmetics";

const COLOR = Object.keys(NAME_COLORS)[0];
const RING = Object.keys(RINGS)[0];

// ── Happy ────────────────────────────────────────────────────────────

test("a full style (avatar, color, ring, title) reads back exactly as it was built", () => {
  const s = { avatar: "jersey:1", color: COLOR, ring: RING, title: "sweep" };
  assert.deepEqual(parseStyle(buildStyle(s)), s);
});

test("a style with only an avatar is stored as the plain avatar value", () => {
  assert.equal(buildStyle({ avatar: "none" }), "none");
  assert.equal(buildStyle({ avatar: null }), null);
});

test("an old plain avatar value reads as that avatar", () => {
  assert.deepEqual(parseStyle("jersey:23"), { avatar: "jersey:23" });
});

// ── Sad ──────────────────────────────────────────────────────────────

test("no stored value reads as no avatar (the sign-in photo)", () => {
  assert.deepEqual(parseStyle(null), { avatar: null });
  assert.deepEqual(parseStyle(undefined), { avatar: null });
  assert.deepEqual(parseStyle(""), { avatar: null });
});

// ── Invalid input ────────────────────────────────────────────────────

test("a style value that isn't valid JSON reads as no avatar rather than throwing", () => {
  assert.deepEqual(parseStyle("style:{not json"), { avatar: null });
});

test("an unknown color or ring, a title over 40 characters and a non-string avatar are dropped", () => {
  const stored = `style:${JSON.stringify({ a: "jersey:1", c: "NOT-A-COLOR", r: "not-a-ring", t: "x".repeat(41) })}`;
  assert.deepEqual(parseStyle(stored), { avatar: "jersey:1" });
  assert.deepEqual(parseStyle(`style:${JSON.stringify({ a: 5, c: COLOR })}`), { avatar: null, color: COLOR });
});

// ── Premium (ring and color tiers, court, header) ────────────────────

test("a premium look (set ring and color with tiers, court, header) reads back exactly as it was built", () => {
  const s = {
    avatar: "none",
    color: "glacier",
    ring: "dynasty",
    ringTier: 3 as const,
    colorTier: 2 as const,
    court: "BOS",
    header: "aurora",
  };
  assert.deepEqual(parseStyle(buildStyle(s)), s);
});

test("a court or header alone is enough to store a style, not just the avatar", () => {
  assert.deepEqual(parseStyle(buildStyle({ avatar: "none", court: "finals" })), { avatar: "none", court: "finals" });
  assert.deepEqual(parseStyle(buildStyle({ avatar: null, header: "LAL" })), { avatar: null, header: "LAL" });
});

test("a tier on a ring or color that isn't premium is dropped, both when built and when read", () => {
  assert.deepEqual(parseStyle(buildStyle({ avatar: "none", ring: RING, ringTier: 3, color: COLOR, colorTier: 2 })), {
    avatar: "none",
    ring: RING,
    color: COLOR,
  });
  assert.deepEqual(parseStyle(`style:${JSON.stringify({ a: "none", r: RING, rt: 3 })}`), {
    avatar: "none",
    ring: RING,
  });
});

test("an unknown court or header, or a tier other than 2 or 3, is ignored", () => {
  const raw = { a: "none", r: "dynasty", rt: 4, c: "glacier", ct: "3", k: "nowhere", h: 7 };
  assert.deepEqual(parseStyle(`style:${JSON.stringify(raw)}`), { avatar: "none", ring: "dynasty", color: "glacier" });
});
