/**
 * Action: the practice kits, every account's defaults (src/domain/progression/practiceKits.ts): finding a
 * kit, its items' keys and its pinny, and picking one for an account without a random draw.
 *
 * Sad path: a key or picture that isn't a kit's. Invalid input: a kit id that isn't a string.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isKitKey,
  kitById,
  kitForId,
  kitHeaderCss,
  kitKey,
  KITS,
  pinnyAvatar,
  pinnyKit,
} from "@/domain/progression/practiceKits";

// ── Happy path ────────────────────────────────────────────────────────────────

test("there are eight kits, each with its own color", () => {
  assert.equal(KITS.length, 8);
  assert.equal(new Set(KITS.map((k) => k.base)).size, 8);
});

test("a kit's items are keyed kit-<id>, and its pinny pinny:<id>", () => {
  assert.equal(kitKey("fog"), "kit-fog");
  assert.ok(isKitKey("kit-fog"));
  assert.equal(pinnyAvatar("tan"), "pinny:tan");
  assert.equal(pinnyKit("pinny:tan")?.label, "Tan");
  assert.equal(kitById("moss")?.label, "Moss");
});

test("the same account always gets the same kit, and accounts spread over all eight", () => {
  assert.equal(kitForId("abc"), kitForId("abc"));
  const kits = new Set(Array.from({ length: 200 }, (_, i) => kitForId(`user-${i}`)));
  assert.equal(kits.size, 8);
});

test("a kit's banner starts in its full color on the left, where a standings row shows it", () => {
  const harbor = kitById("harbor")!;
  assert.match(kitHeaderCss(harbor), new RegExp(`^linear-gradient\\(120deg,${harbor.base} 0%`));
  assert.ok(!kitHeaderCss(harbor).includes("#141414"));
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("keys and pictures that aren't a kit's", () => {
  assert.equal(isKitKey("gold"), false);
  assert.equal(isKitKey("kit-neon"), false, "no such kit");
  assert.equal(pinnyKit("jersey:23"), undefined);
  assert.equal(pinnyKit("pinny:neon"), undefined);
  assert.equal(kitById("neon"), undefined);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("no key, no picture or a kit id that isn't a string", () => {
  assert.equal(isKitKey(undefined), false);
  assert.equal(pinnyKit(null), undefined);
  assert.equal(kitById(5), undefined);
});
