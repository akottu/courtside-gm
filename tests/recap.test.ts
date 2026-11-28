import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "@/domain/recap/recapTemplates";
import { generateSeriesNarrative } from "@/domain/recap/narrative";
import { personalizeRecap } from "@/domain/pvp/pvp";
import { simulateSeries } from "@/domain/simulation/simulation";
import playersData from "@/content/players.json";
import type { Player, Roster } from "@/domain/types";

const P = playersData as Player[];
const banks = Object.entries(T).filter(([, v]) => Array.isArray(v)) as [string, string[]][];
const ALLOWED = new Set([
  "W",
  "L",
  "Wp",
  "Lp",
  "s1",
  "s2",
  "n1",
  "n2",
  "unit",
  "star",
  "starN",
  "mp",
  "mpos",
  "slot",
  "g",
  "score",
  "B",
  "tally",
  "bp",
  "bpaid",
  "games",
]);

test("recap templates: enough variety, no duplicates, only known placeholders, no 'you'", () => {
  const all = banks.flatMap(([, b]) => b);
  assert.ok(all.length >= 400, `only ${all.length} templates`);
  assert.equal(new Set(all).size, all.length, "duplicate template");
  for (const t of all) {
    for (const k of (t.match(/\{\w+\}/g) ?? []).map((x) => x.slice(1, -1)))
      assert.ok(ALLOWED.has(k), `unknown {${k}} in: ${t}`);
    assert.ok(!/\byou\b/i.test(t), `says "you": ${t}`);
  }
});

function roster(offset: number): Roster {
  return P.slice(offset, offset + 5).map((player, i) => ({ player, paid: (i * 3) % 7, userBid: 0, cpuBid: 0 }));
}

test("recaps read cleanly from both sides and after personalizing", () => {
  const seen = new Set<string>();
  for (let i = 0; i < 400; i++) {
    const a = roster((i * 5) % 250);
    const b = roster((i * 7 + 13) % 250);
    const series = simulateSeries(a, b);
    const raw = generateSeriesNarrative(series, a, b);
    // First line is the headline ("Nance Jr. leads the sweep"); the story follows.
    const [headline, ...rest] = raw.split("\n");
    assert.ok(headline.split(" ").length <= 6 && !/[.!?]$/.test(headline), `headline: ${headline}`);
    assert.ok(!/[.!?]\s+[a-z]/.test(rest.join("\n")), `lowercase sentence start: ${raw}`);
    for (const text of [raw, personalizeRecap(raw, "Alex K.")]) {
      assert.ok(!text.includes("{"), text);
      assert.ok(!/\s{2,}/.test(text), text);
      seen.add(text);
    }
    assert.equal(
      generateSeriesNarrative(series, a, b),
      generateSeriesNarrative(series, a, b),
      "same series, same recap",
    );
  }
  assert.ok(seen.size > 700, `only ${seen.size} distinct recaps`);
});
