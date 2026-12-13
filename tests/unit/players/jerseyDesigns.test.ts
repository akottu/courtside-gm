/**
 * Action: drawing a team's jersey with its signature detail (its kits by era, drawn by jerseyArt). Every kit has
 * one, no two teams' free kits today look the same, and team cosmetics (name colors, headers) keep the team's colors
 * when the jersey changes them.
 *
 * Sad path: a team's palette has no detail. Invalid input: no detail at all draws nothing but the side lines.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { jerseyColors, teamPalette } from "@/domain/players/jerseyColors";
import { TEAM_KITS } from "@/domain/players/jerseyEras";
import { jerseyArt } from "@/domain/players/jerseyDesigns";

// ── Happy path ────────────────────────────────────────────────────────────────

test("every kit of every era has a design", () => {
  for (const [team, { eras }] of Object.entries(TEAM_KITS))
    for (const era of eras) for (const kit of Object.values(era.kits)) assert.ok(kit.detail, `${team} ${era.label}`);
});

test("no two teams' free kits today wear the same body, trim and number colors with the same detail", () => {
  const seen = new Map<string, string>();
  for (const team of Object.keys(TEAM_KITS)) {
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

test("an older team outside the locker wears a design of its own; its team palette stays plain", () => {
  const nats = jerseyColors(["Nationals"], undefined, undefined, 1955);
  assert.equal(nats.detail?.kind, "sideStripes");
  assert.equal(teamPalette("Nationals").detail, undefined);
  assert.deepEqual(
    jerseyArt(undefined),
    { shapes: [], sideLines: true },
    "a jersey without a detail keeps the thin lines",
  );
});

test("The Floridians' stripes run up one side only", () => {
  const art = jerseyArt(jerseyColors(["Floridians"], undefined, undefined, 1971).detail);
  assert.deepEqual(
    art.shapes.map((s) => s.fill),
    ["#E0218A", "#FF7F00"],
  );
  assert.ok(
    art.shapes.every((s) => Number(/^M(\d+)/.exec(s.d)![1]) < 50),
    "all on the left of the drawing",
  );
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
