// Tag Team's draft (createTagTeamDraft, teamShares, validTeams, teamSeats,
// teamMoney, teamRoster, and resolveGroupRound on a team draft;
// src/domain/pvp/tagTeam.ts, groupDraft.ts): each team gets the same money,
// split evenly; the team's bid is the total of its GMs' bids; the winning team
// adds him to its shared roster and each GM pays what they put in.
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveGroupRound, startGroupRounds, type GroupState } from "@/domain/pvp/groupDraft";
import {
  createTagTeamDraft,
  TAG_TEAM_BUDGET,
  teamMoney,
  teamRoster,
  teamSeats,
  teamShares,
  validTeams,
} from "@/domain/pvp/tagTeam";
import { getPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";

const POOL = "modern-day";
/** A Tag Team draft, one player at a time, with GMs on `split` teams (seat i on team split[i]). */
const tag = (seed: string, split: number[]): GroupState =>
  withSeed(seed, () =>
    startGroupRounds(
      createTagTeamDraft(
        POOL,
        getPool(POOL),
        split.map((team, i) => ({ userId: `u${i}`, name: `GM ${i}`, team })),
      ),
    ),
  );
const bid = (amount: number) => ({ passed: false, amount });
const PASS = { passed: true, amount: 0 };
const round = (s: GroupState, actions: Record<number, { passed: boolean; amount: number }>) =>
  withSeed(`r${s.history.length}`, () => resolveGroupRound(s, actions));

// ── Happy ────────────────────────────────────────────────────────────

test("each team's money is split evenly, so a 2v3 still has the same total on each side", () => {
  const s = tag("tag-shares", [0, 0, 1, 1, 1]);
  assert.deepEqual(
    s.seats.map((x) => x.budget),
    [50, 50, 34, 33, 33],
  );
  assert.deepEqual([teamMoney(s, 0), teamMoney(s, 1)], [TAG_TEAM_BUDGET, TAG_TEAM_BUDGET]);
  assert.deepEqual(
    [teamSeats(s, 0), teamSeats(s, 1)],
    [
      [0, 1],
      [2, 3, 4],
    ],
  );
  assert.equal(s.pool.length, 10, "five players per team");
});

test("the team with the higher total wins him; each GM pays their own bid and the roster is shared", () => {
  const s = tag("tag-round", [0, 0, 1, 1]);
  const player = s.queue![0].id;
  const after = round(s, { 0: bid(6), 1: bid(5), 2: bid(10), 3: PASS });
  const h = after.history.at(-1)!;
  assert.deepEqual([after.teams![h.winner!], h.amountPaid], [0, 11]);
  assert.deepEqual(
    after.seats.map((x) => x.budget),
    [44, 45, 50, 50],
  );
  assert.ok(teamRoster(after, 0).some((e) => e?.player.id === player && e.paid === 11));
  assert.deepEqual(after.seats[0].roster, after.seats[1].roster, "teammates hold the same roster");
});

test("a full draft gives each team five, the pool once each, and no one overspends", () => {
  let s = tag("tag-full", [0, 0, 1, 1, 1]);
  for (let i = 0; i < 60 && !s.done; i++) {
    const acts: Record<number, { passed: boolean; amount: number }> = {};
    s.seats.forEach((seat, n) => (acts[n] = seat.budget > 0 ? bid(Math.min(seat.budget, 1 + ((i + n) % 4))) : PASS));
    s = round(s, acts);
  }
  assert.ok(s.done);
  assert.deepEqual(
    [0, 1].map((t) => teamRoster(s, t).filter(Boolean).length),
    [5, 5],
  );
  assert.ok(s.seats.every((x) => x.budget >= 0));
  const ids = [0, 1].flatMap((t) => teamRoster(s, t).map((e) => e!.player.id));
  assert.deepEqual([...ids].sort(), s.pool.map((p) => p.id).sort());
});

// ── Sad ──────────────────────────────────────────────────────────────

test("equal totals go to the team at the top of the priority list", () => {
  const s = tag("tag-tie", [0, 1]);
  const h = round(s, { 0: bid(4), 1: bid(4) }).history.at(-1)!;
  assert.equal(h.how, "priority");
  assert.equal(s.teams![h.winner!], s.teams![s.priority[0]]);
});

test("once one team is full, the rest of the pool goes to the other for free", () => {
  let s = tag("tag-free", [0, 1]);
  for (let i = 0; i < 5; i++) s = round(s, { 0: bid(1), 1: PASS });
  assert.ok(s.done);
  assert.deepEqual(
    [0, 1].map((t) => teamRoster(s, t).filter(Boolean).length),
    [5, 5],
  );
  assert.ok(s.history.slice(-5).every((h) => h.how === "free"));
  assert.equal(teamMoney(s, 1), TAG_TEAM_BUDGET, "the free players cost nothing");
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a split without two teams, each with a GM, isn't a Tag Team", () => {
  assert.equal(validTeams([0, 1]), true);
  for (const split of [[], [0], [0, 0], [1, 1, 1], [0, 2], [0, 1, -1]])
    assert.equal(validTeams(split), false, `${split}`);
  assert.throws(() => tag("tag-bad", [0, 0, 0]), /two teams/);
});

test("a share for no GMs, or a fraction of one, is nothing", () => {
  assert.deepEqual(teamShares(0), []);
  assert.deepEqual(teamShares(1.5), []);
  assert.deepEqual(teamShares(3), [34, 33, 33]);
});
