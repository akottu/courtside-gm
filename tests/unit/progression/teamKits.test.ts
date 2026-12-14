// Buying and wearing a team's other kits (src/domain/progression/teamKits.ts, priced by cosmeticPrice): each locker
// team sells its two kits besides the free one, once for all its jerseys.
import { test } from "node:test";
import assert from "node:assert/strict";
import { COINS } from "@/domain/progression/coins";
import { cosmeticPrice } from "@/domain/progression/lockerSlots";
import {
  freeKit,
  kitItem,
  kitPrice,
  kitsForSale,
  kitTeam,
  kitToWear,
  ownsKit,
  parseKitItem,
} from "@/domain/progression/teamKits";

// ── Happy ────────────────────────────────────────────────────────────

test("a locker team sells its two other kits at the kit price: the Lakers' white and purple", () => {
  assert.equal(freeKit("Lakers"), "home");
  assert.deepEqual(kitsForSale("Lakers"), ["away", "alt"]);
  assert.equal(kitItem("Lakers", "alt"), "uniform:lakers:alt");
  assert.equal(cosmeticPrice("uniform:lakers:alt"), COINS.TEAM_KIT_PRICE);
  assert.equal(kitPrice("uniform:lakers:away"), COINS.TEAM_KIT_PRICE);
  assert.deepEqual(parseKitItem(kitItem("Trail Blazers", "home")), { team: "Trail Blazers", kit: "home" });
});

test("a kit bought is worn on every jersey of the team; the free one needs no buying", () => {
  const owned = [kitItem("Lakers", "alt")];
  assert.equal(ownsKit("Lakers", "alt", owned), true);
  assert.equal(ownsKit("Lakers", "home", []), true, "the free kit");
  assert.equal(kitToWear("Lakers", "alt", owned), "alt");
});

test("a moved franchise's jerseys share the first name's kits ('SuperSonics/Thunder' are the SuperSonics')", () => {
  assert.equal(kitTeam("SuperSonics/Thunder"), "SuperSonics");
  assert.equal(kitItem("SuperSonics/Thunder", "home"), kitItem("SuperSonics", "home"));
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a kit not bought isn't worn: the jersey falls back to its free kit", () => {
  assert.equal(ownsKit("Lakers", "alt", []), false);
  assert.equal(kitToWear("Lakers", "alt", []), undefined);
  assert.equal(kitToWear("Celtics", "alt", [kitItem("Lakers", "alt")]), undefined, "another team's kit");
});

test("a team's free kit isn't for sale, nor are the kits of teams outside the locker", () => {
  assert.equal(cosmeticPrice("uniform:lakers:home"), null);
  assert.equal(cosmeticPrice("uniform:floridians:home"), null);
  assert.equal(kitPrice("uniform:floridians:away"), null);
  assert.deepEqual(kitsForSale("Floridians"), []);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("an id that isn't a team's kit costs nothing and parses to nothing", () => {
  for (const id of [
    "uniform:",
    "uniform:lakers",
    "uniform:lakers:white",
    "uniform:nope:alt",
    "uniform:constructor:alt",
  ]) {
    assert.equal(cosmeticPrice(id), null, id);
    assert.equal(parseKitItem(id), null, id);
    assert.equal(kitPrice(id), null, id);
  }
  assert.equal(kitTeam(""), "");
  assert.equal(freeKit("Nope"), null);
});
