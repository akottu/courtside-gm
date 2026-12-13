// A team's jersey in one of its kits (jerseyColors with a kit, src/domain/players/jerseyColors.ts; the kits by era in
// jerseyEras.ts): every locker team has its free kit and two more for sale.
import { test } from "node:test";
import assert from "node:assert/strict";
import { jerseyColors } from "@/domain/players/jerseyColors";
import { KITS, sellsKits, TEAM_KITS } from "@/domain/players/jerseyEras";
import { JERSEYS } from "@/domain/players/jerseyIndex.generated";

// ── Happy ────────────────────────────────────────────────────────────

test("a kit dresses the team's jersey in it, in the era's own look: the Lakers' gold, then white, then purple", () => {
  assert.equal(jerseyColors(["Lakers"], undefined, undefined, 2009).body, "#FDB927", "gold is the free kit");
  assert.equal(jerseyColors(["Lakers"], undefined, "away", 2009).body, "#FFFFFF");
  assert.equal(jerseyColors(["Lakers"], undefined, "alt", 2009).body, "#552583");
  assert.equal(
    jerseyColors(["Lakers"], undefined, "alt", 2009).detail?.kind,
    "sidePanels",
    "Kobe's era had side panels",
  );
  assert.equal(jerseyColors(["Lakers"], undefined, "alt", 1987).detail?.kind, "plain", "Showtime's didn't");
});

test("a kit keeps the era's signature detail, recoloured where it has to be", () => {
  const usual = jerseyColors(["76ers"], undefined, undefined, 2020);
  const red = jerseyColors(["76ers"], undefined, "alt", 2020);
  assert.equal(red.detail?.kind, usual.detail?.kind);
  assert.equal(red.body, "#ED174C");
});

test("every locker team sells the two kits besides its free one, and the teams outside the locker don't", () => {
  const teams = new Set(JERSEYS.map((j) => j.team));
  for (const team of Array.from(teams)) {
    assert.ok(sellsKits(team), team);
    assert.equal(KITS.filter((k) => k !== TEAM_KITS[team].free).length, 2, team);
  }
  assert.equal(sellsKits("Floridians"), false);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a kit the team's free one already is changes nothing", () => {
  assert.deepEqual(jerseyColors(["Celtics"], undefined, "away"), jerseyColors(["Celtics"]));
});

// ── Invalid ──────────────────────────────────────────────────────────

test("an unknown kit (an old colorway id), or a name off the prototype, is the free kit", () => {
  for (const id of ["nope", "", "constructor", "white"])
    assert.deepEqual(jerseyColors(["Bulls"], undefined, id), jerseyColors(["Bulls"]), id);
  for (const team of ["Nope", "", "constructor"]) assert.equal(sellsKits(team), false, team);
});
