// A team's jersey in another colorway (jerseyColors with a colorway, src/domain/players/jerseyColors.ts; the
// colorways in jerseyColorways.ts): every locker team has its usual jersey and two more.
import { test } from "node:test";
import assert from "node:assert/strict";
import { jerseyColors } from "@/domain/players/jerseyColors";
import { TEAM_COLORWAYS, USUAL_COLORWAY } from "@/domain/players/jerseyColorways";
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

test("every locker team has its usual jersey's name and two more colorways, with ids safe to store", () => {
  const teams = new Set(JERSEYS.map((j) => j.team));
  assert.deepEqual([...Object.keys(TEAM_COLORWAYS)].sort(), Array.from(teams).sort());
  for (const team of Array.from(teams)) {
    assert.ok(USUAL_COLORWAY[team], team);
    const ids = TEAM_COLORWAYS[team].map((c) => c.id);
    assert.equal(new Set(ids).size, 2, team);
    for (const id of ids) assert.match(id, /^[a-z]+(-[a-z]+)*$/, `${team}: ${id}`);
    assert.ok(!ids.includes(USUAL_COLORWAY[team].toLowerCase()), `${team}: an extra colorway isn't the usual one`);
  }
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a colorway another team has but this one doesn't is the usual jersey", () => {
  assert.deepEqual(jerseyColors(["Celtics"], undefined, "gold"), jerseyColors(["Celtics"]));
});

// ── Invalid ──────────────────────────────────────────────────────────

test("an unknown colorway, or a name off the prototype, is the usual jersey", () => {
  for (const id of ["nope", "", "constructor"])
    assert.deepEqual(jerseyColors(["Bulls"], undefined, id), jerseyColors(["Bulls"]), id);
});
