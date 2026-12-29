// The jerseys a link-preview card fans out (src/domain/site/shareCards.ts cardJerseys, lineupJerseys).
import { test } from "node:test";
import assert from "node:assert/strict";
import { CARD_LINEUP, cardJerseys, lineupJerseys, MYSTERY_JERSEYS } from "@/domain/site/shareCards";
import players from "@/content/players.json";

type P = { id: number; name: string; rating: number; number?: number };
const ALL = players as P[];
const byName = (name: string) => ALL.find((p) => p.name === name)!;

// ── Happy ────────────────────────────────────────────────────────────

test("a lineup's jerseys come best player first, one per player, with his number", () => {
  const names = ["Larry Bird", "Michael Jordan", "Magic Johnson"];
  const five = lineupJerseys(
    names.map((n) => byName(n).id),
    "modern-day",
  );
  assert.equal(five.length, 3);
  const ratings = five.map((j) => ALL.find((p) => `p${p.id}` === j.key)!.rating);
  assert.deepEqual(
    ratings,
    [...ratings].sort((a, b) => b - a),
  );
  assert.equal(five[0].key, `p${byName("Michael Jordan").id}`);
  assert.equal(five[0].number, "23");
});

test("a player whose team has no era kit still gets a jersey in his team's colors", () => {
  // Outside any pool he's on his first team (SuperSonics/Thunder), which has no era kits.
  const [kd] = lineupJerseys([byName("Kevin Durant").id], "");
  assert.equal(kd.kit.pattern, "none");
  assert.match(kd.kit.body, /^#[0-9A-Fa-f]{6}$/);
});

test("an invite shows five blank jerseys with a question mark", () => {
  const j = cardJerseys({ kind: "invite", host: "akottu", category: "modern-day", format: "live" });
  assert.equal(j, MYSTERY_JERSEYS);
  assert.ok(MYSTERY_JERSEYS.every((m) => m.number === "?"));
  assert.equal(MYSTERY_JERSEYS.length, CARD_LINEUP);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("the site card has no lineup (its route picks the day's five), and an empty lineup shows blanks", () => {
  assert.equal(cardJerseys({ kind: "default" }), null);
  const j = cardJerseys({
    kind: "result",
    won: true,
    score: "4-0",
    opponent: "CPU",
    category: "modern-day",
    lineup: [],
  });
  assert.equal(j, MYSTERY_JERSEYS);
});

// ── Invalid input ────────────────────────────────────────────────────

test("unknown ids are skipped and at most five jerseys are drawn", () => {
  const ids = ALL.slice(0, 8).map((p) => p.id);
  assert.equal(lineupJerseys([424242, ...ids], "modern-day").length, CARD_LINEUP);
  assert.deepEqual(lineupJerseys([424242, -1], "modern-day"), []);
});
