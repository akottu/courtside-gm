// Reading a share link (/share?k=…) into the card it draws (src/domain/site/shareCards.ts cardFromParams).
import { test } from "node:test";
import assert from "node:assert/strict";
import { cardFromParams } from "@/domain/site/shareCards";

const q = (s: string) => new URLSearchParams(s);

// ── Happy ────────────────────────────────────────────────────────────

test("a result link reads the win, score, opponent, pool and lineup", () => {
  assert.deepEqual(cardFromParams(q("k=result&w=1&s=4-2&o=hoopsdad&c=modern-day&p=1,7,6")), {
    kind: "result",
    won: true,
    score: "4-2",
    opponent: "hoopsdad",
    category: "modern-day",
    lineup: [1, 7, 6],
  });
});

test("a weekly-challenge and a group link read their place and field", () => {
  const c = cardFromParams(q("k=challenge&r=3&n=41&s=4-1&t=81.4&c=modern-day&p=1"));
  assert.deepEqual([c.kind, "rank" in c && c.rank, "of" in c && c.of], ["challenge", 3, 41]);
  const g = cardFromParams(q("k=group&r=2&n=6&o=hoopsdad&c=modern-day&p=1"));
  assert.deepEqual(g, {
    kind: "group-final",
    place: 2,
    size: 6,
    category: "modern-day",
    lineup: [1],
    champion: "hoopsdad",
  });
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a link with no kind, or one it doesn't know, is the site card", () => {
  assert.deepEqual(cardFromParams(q("")), { kind: "default" });
  assert.deepEqual(cardFromParams(q("k=trade&p=1,2")), { kind: "default" });
});

test("a result with no opponent is against the CPU, and a loss unless w=1", () => {
  const c = cardFromParams(q("k=result&s=2-4&c=modern-day"));
  assert.ok(c.kind === "result");
  assert.equal(c.opponent, "CPU");
  assert.equal(c.won, false);
  assert.deepEqual(c.lineup, []);
});

// ── Invalid input ────────────────────────────────────────────────────

test("a lineup keeps only positive whole ids, five at most", () => {
  const c = cardFromParams(q("k=result&p=1,abc,-3,2.5,0,7,6,22,40,99"));
  assert.ok(c.kind === "result");
  assert.deepEqual(c.lineup, [1, 7, 6, 22, 40]);
});

test("text is clipped and stripped of control characters; places and fields are kept in range", () => {
  const c = cardFromParams(q(`k=result&o=${"x".repeat(60)}%0A&s=4-2-1-0`));
  assert.ok(c.kind === "result");
  assert.equal(c.opponent.length, 24);
  assert.equal(c.score, "4-2-1");
  const g = cardFromParams(q("k=group&r=-5&n=99"));
  assert.ok(g.kind === "group-final");
  assert.deepEqual([g.place, g.size], [1, 8]);
  const small = cardFromParams(q("k=group&n=1"));
  assert.ok(small.kind === "group-final" && small.size === 3);
});
