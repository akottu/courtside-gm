// Reading and writing a GM's look (parseStyle / buildStyle): avatar, name color, ring and title packed
// into the profile's one avatar column. Older rows hold a plain avatar value.
import { test } from "node:test";
import assert from "node:assert/strict";
import { NAME_COLORS, RINGS, buildStyle, parseStyle, wornCourt, wornHeader } from "@/domain/progression/cosmetics";
import { isKitKey } from "@/domain/progression/practiceKits";

// An achievement color and ring (the practice kits' defaults have no tiers).
const COLOR = Object.keys(NAME_COLORS).find((k) => !isKitKey(k))!;
const RING = Object.keys(RINGS).find((k) => !isKitKey(k))!;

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
  assert.deepEqual(parseStyle('style:{"a":"jersey:1","r":"cherry","rt":2}'), { avatar: "jersey:1" }, "a retired ring");
  assert.deepEqual(
    parseStyle('style:{"a":"jersey:1","r":"toString"}'),
    { avatar: "jersey:1" },
    "a name off the prototype",
  );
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
  assert.deepEqual(parseStyle(buildStyle({ avatar: "none", court: "dynasty" })), { avatar: "none", court: "dynasty" });
  assert.deepEqual(parseStyle(buildStyle({ avatar: null, header: "LAL" })), { avatar: null, header: "LAL" });
});

test("every slot's tier (achievement ring and color, jersey, court, header) reads back exactly as it was built", () => {
  const s = {
    avatar: "jersey:1",
    ring: RING,
    ringTier: 3 as const,
    color: COLOR,
    colorTier: 2 as const,
    avatarTier: 2 as const,
    court: "BOS",
    courtTier: 3 as const,
    header: "LAL",
    headerTier: 2 as const,
  };
  assert.deepEqual(parseStyle(buildStyle(s)), s);
});

test("a jersey's tier alone is enough to store a style", () => {
  assert.deepEqual(parseStyle(buildStyle({ avatar: "jersey:1", avatarTier: 3 })), {
    avatar: "jersey:1",
    avatarTier: 3,
  });
});

test("a tier on nothing worn, or on a photo or initials, is dropped, both when built and when read", () => {
  const built = { avatar: "none", ringTier: 3, colorTier: 2, avatarTier: 2, courtTier: 3, headerTier: 2 } as const;
  assert.equal(buildStyle(built), "none");
  assert.deepEqual(parseStyle(buildStyle({ ...built, ring: RING })), { avatar: "none", ring: RING, ringTier: 3 });
  const raw = { a: "https://example.com/me.png", r: RING, at: 3, kt: 2, ht: 3 };
  assert.deepEqual(parseStyle(`style:${JSON.stringify(raw)}`), { avatar: "https://example.com/me.png", ring: RING });
});

test("an unknown court or header, or a tier other than 2 to 5, is ignored", () => {
  const raw = { a: "jersey:1", r: "dynasty", rt: 6, c: "glacier", ct: "3", at: 1, k: "nowhere", kt: 2, h: 7 };
  assert.deepEqual(parseStyle(`style:${JSON.stringify(raw)}`), {
    avatar: "jersey:1",
    ring: "dynasty",
    color: "glacier",
  });
});

// ── The court and header as drawn (wornCourt / wornHeader) ───────────

test("a worn court and header are drawn with their tier; tier I is the bare id", () => {
  const look = { avatar: null, court: "BOS", courtTier: 3 as const, header: "LAL" };
  assert.deepEqual([wornCourt(look), wornHeader(look)], ["BOS@3", "LAL"]);
});

test("no court or header worn draws none, even with a tier left over", () => {
  const look = { avatar: null, courtTier: 2 as const, headerTier: 3 as const };
  assert.deepEqual([wornCourt(look), wornHeader(look)], [undefined, undefined]);
});

test("no style at all (a GM not loaded yet) draws no court or header", () => {
  assert.deepEqual([wornCourt(null), wornHeader(undefined)], [undefined, undefined]);
});

// ── Practice kits (src/domain/progression/practiceKits) ──────────────

test("a kit dresses every slot not chosen: the pinny, its name color, ring, court and header", () => {
  assert.deepEqual(parseStyle('style:{"d":"pine"}'), {
    avatar: "pinny:pine",
    kit: "pine",
    color: "kit-pine",
    ring: "kit-pine",
    court: "kit-pine",
    header: "kit-pine",
  });
});

test("what's chosen is worn over the kit, and a kit's look reads back as it was built", () => {
  const s = parseStyle('style:{"d":"moss","a":"jersey:1","r":"HOTRED","k":"BOS"}');
  assert.deepEqual(
    [s.avatar, s.ring, s.court, s.color, s.header],
    ["jersey:1", "HOTRED", "BOS", "kit-moss", "kit-moss"],
  );
  assert.deepEqual(parseStyle(buildStyle(s)), s);
});

test("a kit's account never shows a photo or initials: they read as its pinny", () => {
  assert.equal(parseStyle('style:{"d":"tan","a":"https://example.test/me.png"}').avatar, "pinny:tan");
  assert.equal(parseStyle('style:{"d":"tan","a":"none"}').avatar, "pinny:tan");
  assert.equal(parseStyle('style:{"d":"tan","a":"pinny:plum"}').avatar, "pinny:plum", "another kit's pinny is kept");
});

test("a default has no tiers", () => {
  const s = parseStyle('style:{"d":"fog","rt":3,"ct":2,"kt":2,"ht":3}');
  assert.deepEqual([s.ringTier, s.colorTier, s.courtTier, s.headerTier], [undefined, undefined, undefined, undefined]);
});

test("an unknown kit is ignored, and a value with no kit (a guest, the CPU) keeps its empty slots", () => {
  assert.deepEqual(parseStyle('style:{"d":"neon","r":"HOTRED"}'), { avatar: null, ring: "HOTRED" });
  assert.deepEqual(parseStyle(null), { avatar: null });
});

test("every slot's tier reads back up to V; past V is dropped", () => {
  const s = parseStyle('style:{"a":"jersey:1","at":5,"r":"HOTRED","rt":4,"c":"glacier","ct":6}');
  assert.deepEqual([s.avatarTier, s.ringTier, s.colorTier], [5, 4, undefined]);
});

test("the GM's number reads back with a Colors jersey, and a Premium jersey's tier with it", () => {
  const numbered = { avatar: "jersey:c-SKY", number: "23" };
  assert.deepEqual(parseStyle(buildStyle(numbered)), numbered);
  const tiered = { avatar: "jersey:p-inferno", avatarTier: 3 as const, number: "00" };
  assert.deepEqual(parseStyle(buildStyle(tiered)), tiered);
});

test("a number that isn't 0 to 99 or 00 is dropped, and a retired team kit is ignored", () => {
  assert.equal(parseStyle('style:{"a":"jersey:c-SKY","n":"123"}').number, undefined);
  assert.equal(parseStyle('style:{"a":"jersey:c-SKY","n":"07"}').number, undefined);
  assert.equal(parseStyle('style:{"a":"jersey:c-SKY","n":7}').number, undefined);
  assert.deepEqual(parseStyle('style:{"a":"jersey:1","u":"alt"}'), { avatar: "jersey:1" });
});
