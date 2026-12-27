// Configuration: the court catalog (src/domain/progression/courtStyles.ts): one court per locker team, the twelve
// solids and the sixteen Premium gradients, and honors that add up.
import { test } from "node:test";
import assert from "node:assert/strict";
import { COURTS, courtLook, PREMIUM_COURT_IDS, SOLID_COURT_IDS } from "@/domain/progression/courtStyles";
import { COSMETIC_TEAMS } from "@/domain/progression/franchises";
import { PREMIUM_ITEMS } from "@/domain/progression/premiumCosmetics";

test("every locker team has a court, and the solids and Premium courts match the names'", () => {
  const byKind = (kind: string) => Object.keys(COURTS).filter((id) => COURTS[id].kind === kind);
  assert.deepEqual(byKind("team").sort(), COSMETIC_TEAMS.map((t) => t.id).sort());
  assert.deepEqual(byKind("solid"), [...SOLID_COURT_IDS]);
  assert.deepEqual(byKind("premium"), [...PREMIUM_COURT_IDS]);
  assert.deepEqual([...PREMIUM_ITEMS.court], [...PREMIUM_COURT_IDS]);
  assert.deepEqual([SOLID_COURT_IDS.length, PREMIUM_COURT_IDS.length, byKind("team").length], [12, 16, 32]);
});

test("every team's honors are whole numbers, none below zero", () => {
  for (const t of COSMETIC_TEAMS) {
    const h = courtLook(t.id, 1)!.honors!;
    for (const n of [h.titles, h.cups, h.finalsLost, h.retired]) assert.ok(Number.isInteger(n) && n >= 0, t.id);
  }
});

test("every Blacktop is outdoors with its own place on the band; no arena floor is", () => {
  for (const t of COSMETIC_TEAMS) {
    const [home, alt, park, cup, city] = COURTS[t.id].tiers;
    assert.ok(park.outdoor && park.apron.text && park.apron.text !== home.apron.text, t.id);
    assert.ok(
      [home, alt, cup, city].every((l) => !l.outdoor),
      t.id,
    );
  }
});
