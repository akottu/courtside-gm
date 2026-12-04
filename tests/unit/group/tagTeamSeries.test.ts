// Tag Team's finish (playTeamSeries, and playGroupFinish on a team draft;
// src/domain/pvp/tagTeam.ts, groupRoundRobin.ts): the two teams' rosters play
// a best-of-7; every GM on the winning team finishes 1st, the rest 2nd.
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveGroupRound, startGroupRounds, type GroupState } from "@/domain/pvp/groupDraft";
import { playGroupFinish } from "@/domain/pvp/groupRoundRobin";
import { createTagTeamDraft, playTeamSeries } from "@/domain/pvp/tagTeam";
import { getPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";

/** A finished 2v2 where team 1 (seats 0 and 1) took every player it bid on. */
function finished(seed: string): GroupState {
  return withSeed(seed, () => {
    let s = startGroupRounds(
      createTagTeamDraft(
        "modern-day",
        getPool("modern-day"),
        [0, 0, 1, 1].map((team, i) => ({ userId: `u${i}`, name: `GM ${i}`, team })),
      ),
    );
    for (let i = 0; i < 40 && !s.done; i++)
      s = resolveGroupRound(s, {
        0: { passed: false, amount: Math.min(s.seats[0].budget, 2) },
        1: { passed: false, amount: Math.min(s.seats[1].budget, 1) },
        2: { passed: false, amount: Math.min(s.seats[2].budget, 1) },
        3: { passed: true, amount: 0 },
      });
    return s;
  });
}

// ── Happy ────────────────────────────────────────────────────────────

test("the winners all finish 1st and the losers 2nd, and the champion is on the winning team", () => {
  const s = finished("tag-series");
  const r = withSeed("tag-series", () => playTeamSeries(s));
  const winners = s.teams!.map((t) => t === s.teams![r.champion]);
  assert.deepEqual(
    r.place,
    winners.map((w) => (w ? 1 : 2)),
  );
  assert.equal(r.rounds.length, 1);
  assert.equal(r.rounds[0][0].series!.games.length >= 4, true);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("teammates share one team score", () => {
  const s = finished("tag-scores");
  const r = withSeed("tag-scores", () => playTeamSeries(s));
  assert.equal(r.teamRatings[0], r.teamRatings[1]);
  assert.equal(r.teamRatings[2], r.teamRatings[3]);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a team draft plays its series whatever mode name it's finished under", () => {
  const s = finished("tag-finish");
  const r = withSeed("tag-finish", () => playGroupFinish("sealed-list", s));
  assert.equal(r.table, undefined, "not a round robin");
  assert.deepEqual(Array.from(new Set(r.place)).sort(), [1, 2]);
});
