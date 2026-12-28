// The jersey font map (src/domain/progression/jerseyFonts.ts) against the eras and designs it names, and the font
// files it needs (src/app/fonts/jersey, loaded by src/app/fonts/jerseyFonts.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { TEAM_KITS } from "@/domain/players/jerseyEras";
import { PREMIUM_NAME_IDS } from "@/domain/progression/nameColors";
import { ERA_FONTS, JERSEY_FONTS, PREMIUM_FONTS } from "@/domain/progression/jerseyFonts";

test("every era the font map names is a real team's era", () => {
  const unknown = Object.entries(ERA_FONTS).flatMap(([team, eras]) =>
    Object.keys(eras)
      .filter((era) => !TEAM_KITS[team]?.eras.some((e) => e.label === era))
      .map((era) => `${team} | ${era}`),
  );
  assert.deepEqual(unknown, []);
});

test("every Premium design has a font, and the map names no other", () => {
  assert.deepEqual(Object.keys(PREMIUM_FONTS).sort(), PREMIUM_NAME_IDS.map((id) => id.toLowerCase()).sort());
});

test("every jersey font has its file and is loaded", () => {
  const loader = readFileSync("src/app/fonts/jerseyFonts.ts", "utf8");
  const missing = JERSEY_FONTS.filter(
    (f) => !existsSync(`src/app/fonts/jersey/${f}.woff2`) || !loader.includes(`"--font-jersey-${f}"`),
  );
  assert.deepEqual(missing, []);
});
