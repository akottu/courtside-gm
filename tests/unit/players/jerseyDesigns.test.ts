/**
 * Action: drawing a current team's jersey with its signature detail
 * (jerseyColors' designs, drawn by jerseyArt). Every current team has one, no
 * two teams wear the same body color with the same detail, and team cosmetics
 * (name colors, headers) keep the team's colors when the jersey changes them.
 *
 * Sad path: an older team (SuperSonics) has no design and keeps the thin side
 * lines. Invalid input: no detail at all draws nothing but the side lines.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { JERSEY_DESIGN_TEAMS, jerseyColors, teamPalette } from "@/domain/players/jerseyColors";
import { jerseyArt } from "@/domain/players/jerseyDesigns";
import { FRANCHISES } from "@/domain/progression/franchises";

// ── Happy path ────────────────────────────────────────────────────────────────

test("every current franchise's jersey has a design, and only those", () => {
  assert.deepEqual([...JERSEY_DESIGN_TEAMS].sort(), FRANCHISES.map((f) => f.team).sort());
  for (const f of FRANCHISES) assert.ok(jerseyColors([f.team]).detail, f.team);
});

test("no two teams wear the same body, trim and number colors with the same detail", () => {
  const seen = new Map<string, string>();
  for (const team of JERSEY_DESIGN_TEAMS) {
    const { body, trim, number, detail } = jerseyColors([team]);
    const key = `${body.toUpperCase()} ${trim.toUpperCase()} ${number.toUpperCase()} ${detail!.kind}`;
    assert.equal(seen.get(key), undefined, `${team} looks like ${seen.get(key)} (${key})`);
    seen.set(key, team);
  }
});

test("the classics stay plain: no shapes and no side lines", () => {
  for (const team of ["Bulls", "Celtics", "Lakers"]) {
    const art = jerseyArt(jerseyColors([team]).detail);
    assert.deepEqual(art, { shapes: [], fade: undefined, sideLines: false }, team);
  }
});

test("a detail draws its shapes in the detail's colors", () => {
  const hawks = jerseyArt(jerseyColors(["Hawks"], undefined, undefined, 2018).detail);
  assert.equal(hawks.shapes.length, 2);
  for (const s of hawks.shapes) assert.equal(s.fill, "#C1D32F");
  const jazz = jerseyArt(jerseyColors(["Jazz"], undefined, undefined, 1998).detail);
  assert.deepEqual(jazz.fade && [jazz.fade.from, jazz.fade.to], ["#00A9B7", "#6B4FA0"]);
  assert.equal(jazz.shapes.length, 1, "the peaks along the hem");
});

test("a number with a detail behind it is outlined; one on a clear chest is not", () => {
  assert.ok(jerseyColors(["Magic"]).numberOutline, "pinstripes run behind the number");
  assert.equal(jerseyColors(["Celtics"]).numberOutline, undefined);
});

test("a jersey in a new color leaves the team's cosmetics in the team's colors", () => {
  assert.equal(jerseyColors(["Lakers"]).body, "#FDB927", "the gold home jersey");
  assert.equal(teamPalette("Lakers").body, "#552583", "name colors and headers stay purple");
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("an older team outside the locker has no design and keeps the thin side lines", () => {
  const royals = jerseyColors(["Nationals"]);
  assert.equal(royals.detail, undefined);
  assert.deepEqual(jerseyArt(royals.detail), { shapes: [], sideLines: true });
  assert.deepEqual(teamPalette("Nationals"), royals);
});

test("the locker's teams outside the thirty wear a design of their own, without changing their team cosmetics", () => {
  const sonics = jerseyColors(["SuperSonics"], undefined, undefined, 1990);
  assert.deepEqual(sonics.detail, { kind: "shoulders", color: "#FFC200" });
  assert.equal(teamPalette("SuperSonics").detail, undefined, "name colors and banners still use the plain team look");
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("no detail draws nothing but the side lines", () => {
  assert.deepEqual(jerseyArt(undefined), { shapes: [], sideLines: true });
});
