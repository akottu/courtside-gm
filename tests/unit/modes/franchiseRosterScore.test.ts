/**
 * Action: a Franchise roster's score (rosterScore, src/domain/modes/franchise.ts):
 * the Full GM team strength of its 13, each open spot played by a 65-rated
 * "minimum contract" filler who plays every position, rounded to a tenth.
 * franchiseScore adds facilities on top (tests/unit/modes/franchiseScore);
 * claims compare it before and after (tests/unit/modes/franchiseClaim).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { franchisePlayers, rosterScore } from "@/domain/modes/franchise";
import { GM_ROSTER_SIZE } from "@/domain/modes/fullGm";
import type { Player } from "@/domain/types";
import { madeUpPlayer } from "../../helpers/draft";

/** One version per player (his best), best first. */
const byRating = () => {
  const seen = new Set<number>();
  return [...franchisePlayers()]
    .sort((a, b) => b.rating - a.rating)
    .filter((p) => !seen.has(p.id) && Boolean(seen.add(p.id)));
};
/** A filler's double: 65, every position, no team (so no chemistry). */
const journeyman = (): Player => ({ ...madeUpPlayer(65, ["PG", "SG", "SF", "PF", "C"]), teams: [] });

// ── Happy path ────────────────────────────────────────────────────────────────

test("an empty roster scores the same as thirteen 65-rated players who play every position", () => {
  const thirteen = Array.from({ length: GM_ROSTER_SIZE }, journeyman);

  assert.equal(rosterScore([]), rosterScore(thirteen));
});

test("a full roster of stars scores higher than one of role players, rounded to a tenth", () => {
  const all = byRating();
  const stars = rosterScore(all.slice(0, 13));
  const role = rosterScore(all.slice(200, 213));

  assert.ok(stars > role, `${stars} > ${role}`);
  for (const s of [stars, role]) assert.equal(s, Math.round(s * 10) / 10);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("signing a player rated below the filler scores lower than leaving his spot open", () => {
  const scrub: Player = { ...madeUpPlayer(46, ["SF"]), teams: [] };

  assert.ok(rosterScore([scrub]) < rosterScore([]));
});

// ── Invalid input: more players than a roster holds ───────────────────────────

test("with more than 13 players only the best 13 count: a 14th, weaker player changes nothing, wherever he's listed", () => {
  const all = byRating();
  const best13 = all.slice(0, 13);
  const weak = all[all.length - 1];

  assert.equal(rosterScore([...best13, weak]), rosterScore(best13));
  assert.equal(rosterScore([weak, ...best13]), rosterScore(best13));
});
