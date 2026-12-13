// Which era of a team's jerseys a season wears (jerseyEra, src/domain/players/jerseyEras.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { jerseyEra, TEAM_KITS } from "@/domain/players/jerseyEras";

// ── Happy ────────────────────────────────────────────────────────────

test("a season wears its era: Magic's 1987 Lakers are the Forum's, Kobe's 2009 the side panels'", () => {
  assert.equal(jerseyEra("Lakers", 1987)?.label, "Forum");
  assert.equal(jerseyEra("Lakers", 2009)?.label, "Kobe era");
  assert.equal(jerseyEra("Lakers", 2020)?.label, "Modern");
  assert.equal(jerseyEra("Lakers", 1999)?.label, "Forum", "an era's last season is still in it");
  assert.equal(jerseyEra("Lakers", 2000)?.label, "Kobe era", "and the next era's first is in that one");
});

test("every designed team's eras run oldest first without gaps or overlaps, each with all three kits", () => {
  for (const [team, { free, eras }] of Object.entries(TEAM_KITS)) {
    assert.equal(eras[0].from, undefined, `${team} starts open`);
    assert.equal(eras[eras.length - 1].to, undefined, `${team} ends open`);
    for (let i = 1; i < eras.length; i++) assert.equal(eras[i].from, eras[i - 1].to! + 1, `${team}: ${eras[i].label}`);
    for (const era of eras) {
      assert.deepEqual(Object.keys(era.kits).sort(), ["alt", "away", "home"], `${team}: ${era.label}`);
      assert.ok(era.kits[free], team);
    }
  }
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a jersey without a season wears the team's latest era", () => {
  assert.equal(jerseyEra("Lakers")?.label, "Modern");
});

test("a team not designed by era has none", () => {
  assert.equal(jerseyEra("Nationals", 1950), null);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("an unknown team, or a name off the prototype, has no era", () => {
  for (const team of ["Nope", "", "constructor"]) assert.equal(jerseyEra(team, 2000), null, team);
});
