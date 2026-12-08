// The template recap of a finished series (generateSeriesNarrative): a short headline line, then the
// story. It reads for both GMs, so it is checked from each side and after personalizing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { flipSeries, personalizeRecap } from "@/domain/pvp/pvp";
import { generateSeriesNarrative } from "@/domain/recap/narrative";
import { withSeed } from "@/domain/rng";
import { simulateSeries, type SeriesResult } from "@/domain/simulation/simulation";
import type { Roster } from "@/domain/types";
import { PLAYERS } from "../../helpers/progression";

function roster(offset: number): Roster {
  return PLAYERS.slice(offset, offset + 5).map((player, i) => ({ player, paid: (i * 3) % 7, userBid: 0, cpuBid: 0 }));
}

/**
 * 40 seeded series between varied real rosters (simulating is the slow part), each recapped from both
 * sides: 80 recaps, half won by the side the recap is written for.
 */
const CASES = Array.from({ length: 40 }, (_, i) => {
  const a = roster((i * 5) % 250);
  const b = roster((i * 7 + 13) % 250);
  const series: SeriesResult = withSeed(`recap-test-${i}`, () => simulateSeries(a, b));
  const flipped = flipSeries(series);
  return [
    { a, b, series, text: generateSeriesNarrative(series, a, b) },
    { a: b, b: a, series: flipped, text: generateSeriesNarrative(flipped, b, a) },
  ];
}).flat();
const userWon = CASES.filter((c) => c.series.winner === "user");
const otherWon = CASES.filter((c) => c.series.winner !== "user");

function assertReadsCleanly(text: string) {
  const [headline, ...rest] = text.split("\n");
  assert.ok(headline.split(" ").length <= 6, `headline over 6 words: ${headline}`);
  assert.ok(!/[.!?]$/.test(headline), `headline ends in punctuation: ${headline}`);
  assert.ok(rest.join("\n").length > 0, `no story: ${text}`);
  assert.ok(!/[.!?]\s+[a-z]/.test(rest.join("\n")), `lowercase sentence start: ${text}`);
  assert.ok(!text.includes("{"), `unfilled placeholder: ${text}`);
  assert.ok(!/\s{2,}/.test(text), `double space: ${text}`);
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** The recap with every player's name, position label and number replaced, so only the template's wording is left. */
function wording(c: (typeof CASES)[number]): string {
  const names = [...c.a, ...c.b]
    .flatMap((e) => {
      const parts = e!.player.name.split(" ");
      return [e!.player.name, parts.slice(1).join(" "), parts[parts.length - 1], parts[0]];
    })
    .filter(Boolean)
    .sort((x, y) => y.length - x.length);
  let t = c.text;
  for (const n of names) t = t.replace(new RegExp(`\\b${escape(n)}\\b`, "g"), "P");
  return t.replace(/\([A-Z/]+\)/g, "(POS)").replace(/\d+/g, "N");
}

// ── Happy ────────────────────────────────────────────────────────────

test("a series the side it's written for won gives a short headline, then a clean story", () => {
  assert.ok(userWon.length >= 30);
  for (const c of userWon) assertReadsCleanly(c.text);
});

test("with the opponent's name put in, a recap has no placeholders or stray spacing", () => {
  for (const c of CASES) {
    const text = personalizeRecap(c.text, "Alex K.");
    assert.ok(!text.includes("{") && !/\s{2,}/.test(text), text);
  }
});

test("the same series and rosters always give the same recap", () => {
  for (const c of CASES) assert.equal(generateSeriesNarrative(c.series, c.a, c.b), c.text);
});

test("the wording varies, not just the names: 80 recaps use at least 10 headlines and 30 opening sentences", () => {
  const headlines = new Set(CASES.map((c) => wording(c).split("\n")[0]));
  const openers = new Set(CASES.map((c) => wording(c).split("\n")[1].split(". ")[0]));
  assert.ok(headlines.size >= 10, `${headlines.size} headlines`);
  assert.ok(openers.size >= 30, `${openers.size} openers`);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a series the other side won reads just as cleanly", () => {
  assert.ok(otherWon.length >= 30);
  for (const c of otherWon) assertReadsCleanly(c.text);
});

// Invalid input doesn't apply: the series always comes from simulateSeries for the same two rosters.

test("a Snake Draft recap never talks prices: picked players are nobody's bargain", () => {
  // Every player free (so stars under the bargain line), once bought and once picked.
  const free = (r: Roster): Roster => r.map((e) => e && { ...e, paid: 0 });
  const picked = (r: Roster): Roster => r.map((e) => e && { ...e, paid: 0, picked: true as const });
  const price = /\$\d/;
  let bought = 0;
  for (const c of CASES) {
    if (price.test(generateSeriesNarrative(c.series, free(c.a), free(c.b)))) bought++;
    assert.doesNotMatch(generateSeriesNarrative(c.series, picked(c.a), picked(c.b)), price);
  }
  assert.ok(bought > 0, "bought for $0, some stars read as bargains");
});
