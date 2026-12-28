// A jersey's lettering font (src/domain/progression/jerseyFonts.ts, set on each kit by jerseyKits.ts): a team's
// jerseys wear their era's font, every Cup jersey the Cup font, Colors the house font, each Premium design its own.
import { test } from "node:test";
import assert from "node:assert/strict";
import { jerseyKit, playerKit } from "@/domain/progression/jerseyKits";
import { COLORS_FONT, CUP_FONT, DEFAULT_JERSEY_FONT, eraFont, PREMIUM_FONTS } from "@/domain/progression/jerseyFonts";

// ── Happy ────────────────────────────────────────────────────────────

test("a legend's jersey wears his team's font of that era: '71 Kareem's Bucks the 70s block, '21 Giannis's the modern face", () => {
  assert.equal(jerseyKit("3-bucks-33", 1)?.font, "rounded");
  assert.equal(jerseyKit("9", 1)?.font, "tall");
  assert.equal(jerseyKit("36", 2)?.font, "euro", "the Spurs' Eurostile");
  assert.equal(jerseyKit("25-nets-32", 1)?.font, "retro", "Dr. J's ABA Nets");
});

test("home, road, alternate and City share the era's font", () => {
  assert.deepEqual(
    ([1, 2, 3, 4] as const).map((t) => jerseyKit("3-bucks-33", t)?.font),
    ["rounded", "rounded", "rounded", "rounded"],
  );
  assert.deepEqual(
    ([1, 2, 3, 4] as const).map((t) => jerseyKit("t-MIA", t)?.font),
    ["angled", "angled", "angled", "angled"],
  );
});

test("every team's Cup jersey wears the Cup font; Colors the house font; a Premium design its own", () => {
  assert.equal(jerseyKit("t-LAL", 5)?.font, CUP_FONT);
  assert.equal(jerseyKit("t-SAS", 5)?.font, CUP_FONT);
  assert.equal(jerseyKit("c-SKY", 3)?.font, COLORS_FONT);
  assert.equal(jerseyKit("p-inferno", 1)?.font, PREMIUM_FONTS.inferno);
  assert.equal(jerseyKit("p-neon", 5)?.font, "wide");
});

test("a player's card jersey wears his team's font of that season, an ABA team's the retro script", () => {
  assert.equal(playerKit("Rockets", 1994, "Hakeem Olajuwon|1994")?.font, "racer");
  assert.equal(playerKit("Rockets", 2009, "Yao Ming|2009")?.font, "square");
  assert.equal(playerKit("Oaks", 1969, "Rick Barry|1969")?.font, "retro");
});

test("the movie and celebrity teams wear their films' fonts: Semi-Pro's ABA Tropics retro, the Monstars cartoon", () => {
  assert.equal(playerKit("Flint Tropics", undefined, "Jackie Moon|")?.font, "retro");
  assert.equal(playerKit("Monstars", undefined, "Pound|")?.font, "comic");
  assert.equal(playerKit("Celebrity", undefined, "Drake|")?.font, "square");
  assert.equal(playerKit("Harlem", undefined, "Uncle Drew|")?.font, DEFAULT_JERSEY_FONT);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a team or era without its own font wears the classic block", () => {
  assert.equal(jerseyKit("t-BOS", 1)?.font, DEFAULT_JERSEY_FONT);
  assert.equal(eraFont("Bulls", "Bulls"), DEFAULT_JERSEY_FONT);
  assert.equal(eraFont("Bucks", "No such era"), DEFAULT_JERSEY_FONT);
});

test("a legend's All-Star jersey has no team font: the classic block", () => {
  assert.equal(jerseyKit("1", 5)?.font, undefined);
});

// ── Invalid input ────────────────────────────────────────────────────

test("an unknown team gets the classic block, and a key that isn't a jersey no kit", () => {
  assert.equal(eraFont("Not a team", "Classic"), DEFAULT_JERSEY_FONT);
  assert.equal(jerseyKit("p-nope", 1), null);
  assert.equal(playerKit(undefined, 1990, "x"), null);
});
