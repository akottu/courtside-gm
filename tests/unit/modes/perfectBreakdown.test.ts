// A Perfect Team's score taken apart for the results screen (perfectBreakdown,
// src/domain/modes/perfectTeam.ts): strength plus chemistry adds up to the
// score, and the teammates behind the chemistry are named.
// Invalid input: n/a, the picks are a team the page built.
import assert from "node:assert/strict";
import { test } from "node:test";
import { perfectBreakdown, perfectScore } from "@/domain/modes/perfectTeam";
import { getPool } from "@/domain/players/pools";

const SG = getPool("sg-only");
const picks = (...names: string[]) =>
  names.map((name) => {
    const player = SG.find((p) => p.name === name);
    assert.ok(player, `fixture: ${name} is in SG Only`);
    return { player, price: 1 };
  });

// ── Happy ────────────────────────────────────────────────────────────

test("the parts add up to the score, and the two Celtics are named as the chemistry", () => {
  const team = picks("Magic Johnson", "Sam Jones", "Paul Pierce", "Klay Thompson", "Dale Ellis");
  const b = perfectBreakdown(team, "sg-only");
  assert.equal(b.score, perfectScore(team, "sg-only"));
  assert.equal(b.strength + b.chemistry, b.score);
  assert.ok(b.chemistry > 0);
  assert.deepEqual(
    b.groups.map((g) => [g.team, [...g.names].sort()]),
    [["Celtics", ["Paul Pierce", "Sam Jones"]]],
  );
  assert.ok(b.groups[0].bonus > 0);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("five players from five teams get no chemistry and no teammate groups", () => {
  const b = perfectBreakdown(
    picks("Magic Johnson", "George Gervin", "Paul Pierce", "Steve Smith", "Jerry Stackhouse"),
    "sg-only",
  );
  assert.equal(b.chemistry, 0);
  assert.deepEqual(b.groups, []);
  assert.deepEqual(b.bonuses, [0, 0, 0, 0, 0]);
});
