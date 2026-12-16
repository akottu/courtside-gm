// Which season's jersey a player wears (kitSeason, src/domain/players/jerseyEras.ts): his own season for a season
// version, the middle of a finished career for a career player (Kobe in the Lakers of his time, not today's), and
// today's look for a career that runs into the current decade.
import assert from "node:assert/strict";
import { test } from "node:test";
import { jerseyEra, kitSeason } from "@/domain/players/jerseyEras";
import { jerseyColors } from "@/domain/players/jerseyColors";
import { realPlayer } from "../../helpers/draft";

// ── Happy ───────────────────────────────────────────────────────────

test("a season version wears that season's jersey", () => {
  assert.equal(kitSeason({ season: 1997, era: "1990s" }), 1997);
});

test("a finished career wears the middle of it: Kobe (1990s-2010s) in the Lakers' Kobe-era gold, white numbers", () => {
  const kobe = realPlayer("Kobe Bryant");
  assert.equal(kitSeason(kobe), 2005);
  assert.equal(jerseyEra("Lakers", kitSeason(kobe))?.label, "Kobe era");
  const gold = jerseyColors(["Lakers"], kobe.name, "home", kitSeason(kobe));
  assert.deepEqual([gold.number, gold.numberOutline], ["#FFFFFF", "#552583"]);
});

test("one decade: the middle of it", () => {
  assert.equal(kitSeason({ era: "1960s" }), 1965);
});

test("Kobe's era, all three: gold with white numbers, the Sunday white with purple, the road purple with white", () => {
  const kit = (k: "home" | "away" | "alt") => {
    const c = jerseyColors(["Lakers"], "Kobe Bryant", k, 2009);
    return [c.body, c.number, c.numberOutline];
  };
  assert.deepEqual(kit("home"), ["#FDB927", "#FFFFFF", "#552583"]);
  assert.deepEqual(kit("away"), ["#FFFFFF", "#552583", "#FDB927"]);
  assert.deepEqual(kit("alt"), ["#552583", "#FFFFFF", "#FDB927"]);
});

test("the Lakers' gold through the years: white numbers (Forum), purple (Showtime), white again (Kobe)", () => {
  const number = (season: number) => jerseyColors(["Lakers"], "", "home", season).number;
  assert.deepEqual([number(1972), number(1987), number(2009)], ["#FFFFFF", "#4A2A7F", "#FFFFFF"]);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a career still going (into the 2020s) wears today's look", () => {
  assert.equal(kitSeason({ era: "2000s-2020s" }), undefined);
  assert.equal(jerseyEra("Lakers", kitSeason(realPlayer("LeBron James")))?.label, "Modern");
});

// ── Invalid input ───────────────────────────────────────────────────

test("an era it can't read, or none, falls back to today's look", () => {
  assert.equal(kitSeason({ era: "" }), undefined);
  assert.equal(kitSeason({ era: "the nineties" }), undefined);
  assert.equal(kitSeason({}), undefined);
});
