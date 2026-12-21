// src/content/seasonAwards.json (built by scripts/data/build-season-awards.ts): what each season version won that
// season. Checks the table is well formed and agrees with the cards' own career-so-far accolades.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import type { PoolEntry } from "@/domain/types";

const AWARDS = JSON.parse(readFileSync(join(process.cwd(), "src/content/seasonAwards.json"), "utf8")) as Record<
  string,
  Record<string, string[]>
>;
const LABELS = [
  "Champion",
  "Finals MVP",
  "MVP",
  "ABA MVP",
  "DPOY",
  "Scoring Champ",
  "Rookie of the Year",
  "Sixth Man of the Year",
  "Most Improved",
  "All-NBA 1st",
  "All-NBA 2nd",
  "All-NBA 3rd",
  "All-ABA 1st",
  "All-ABA 2nd",
  "All-Defense 1st",
  "All-Defense 2nd",
  "All-Star",
];
const DIR = join(process.cwd(), "src/content/pools");
const entries = readdirSync(DIR)
  .filter((f) => f.endsWith(".json"))
  .flatMap((f) => JSON.parse(readFileSync(join(DIR, f), "utf8")) as PoolEntry[]);

test("every season's awards are known labels, each once, in card order", () => {
  for (const [id, seasons] of Object.entries(AWARDS))
    for (const [season, won] of Object.entries(seasons)) {
      for (const a of won) assert.ok(LABELS.includes(a), `${id} ${season}: unknown label ${a}`);
      const ranks = won.map((a) => LABELS.indexOf(a));
      assert.deepEqual(
        ranks,
        [...ranks].sort((x, y) => x - y),
        `${id} ${season}: out of order`,
      );
      assert.equal(new Set(won).size, won.length, `${id} ${season}: a label twice`);
    }
});

test("every player in the table has a season version in a pool", () => {
  const seasonal = new Set(entries.filter((e) => e.season).map((e) => String(e.playerId)));
  for (const id of Object.keys(AWARDS)) assert.ok(seasonal.has(id), `player ${id} has no season version`);
});

test("a card that says he was MVP by then has an MVP season in the table at or before it", () => {
  // The MVP count agreed for every card when the table was built; this keeps it from drifting.
  let checked = 0;
  for (const e of entries) {
    if (!e.season) continue;
    const said = e.accolades.find((a) => /^(\d+x )?MVP$/.test(a));
    const count = said ? Number(said.match(/^(\d+)x/)?.[1] ?? 1) : 0;
    const won = Object.entries(AWARDS[e.playerId] ?? {}).filter(
      ([s, w]) => Number(s) <= e.season! && w.includes("MVP"),
    ).length;
    assert.equal(won, count, `${e.playerId} ${e.season}: card says ${count} MVP, table has ${won}`);
    checked++;
  }
  assert.ok(checked > 10000);
});
