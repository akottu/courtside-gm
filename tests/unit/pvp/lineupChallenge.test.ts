/**
 * "Beat my lineup" challenges (src/domain/pvp/lineupChallenge): checking a draft a browser sends, rebuilding its
 * roster from the real players, a name for the board, and ranking the board.
 *
 * Happy: a real draft parses; its roster carries the pool data's players and strength; results rank win first,
 * then power, then who played first. Sad: a roster with a player who wasn't dealt, twice, or no one; a score that
 * can't happen. Invalid input: not an object, a made-up pool, wrong types, a name of spaces.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { drawPool } from "@/domain/players/pools";
import { createDraftFromPool } from "@/domain/draft/draft";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { withSeed } from "@/domain/rng";
import { teamStrength } from "@/domain/simulation/simulation";
import { DEFAULT_POOL, ROSTER_SIZE } from "@/domain/types";
import {
  CHALLENGE_GUEST_NAME,
  CHALLENGE_MAX_PAID,
  CHALLENGE_MAX_POOL,
  challengeDraftFrom,
  challengeName,
  challengeRoster,
  parseChallengeDraft,
  parseSeries,
  rankChallenge,
  type ChallengeEntry,
} from "@/domain/pvp/lineupChallenge";

/** A real standard draft: ten dealt, the first five on the roster at $5 each, a 4-1 win. */
function draft() {
  const pool = withSeed("lineup-challenge-test", () => drawPool(DEFAULT_POOL));
  return {
    category: DEFAULT_POOL,
    pool: pool.map((p) => p.id),
    roster: pool.slice(0, ROSTER_SIZE).map((p) => ({ playerId: p.id, paid: 5 })),
    series: { winner: "user" as const, userWins: 4, cpuWins: 1 },
    players: pool,
  };
}

test("a real draft parses to its ids, amounts and score, and nothing else", () => {
  const d = draft();
  const parsed = parseChallengeDraft({ ...d, extra: "ignored", series: { ...d.series, games: [1, 2] } });
  assert.ok(parsed.ok);
  assert.deepEqual(parsed.value, { category: d.category, pool: d.pool, roster: d.roster, series: d.series });
});

test("a roster with an empty spot still parses, the spot kept empty", () => {
  const d = draft();
  const roster = [...d.roster.slice(0, 4), null];
  const parsed = parseChallengeDraft({ ...d, roster });
  assert.ok(parsed.ok);
  assert.equal(parsed.value.roster[4], null);
});

test("a roster is refused with a player who wasn't dealt, a player twice, no players or the wrong number of spots", () => {
  const d = draft();
  const stranger = { playerId: 999_999_999, paid: 1 };
  const cases: [unknown, RegExp][] = [
    [[stranger, ...d.roster.slice(1)], /wasn't dealt/],
    [[d.roster[0], d.roster[0], ...d.roster.slice(2)], /twice/],
    [Array(ROSTER_SIZE).fill(null), /empty/],
    [d.roster.slice(0, 4), new RegExp(`${ROSTER_SIZE} spots`)],
  ];
  for (const [roster, error] of cases) {
    const parsed = parseChallengeDraft({ ...d, roster });
    assert.equal(parsed.ok, false);
    if (!parsed.ok) assert.match(parsed.error, error);
  }
});

test("a score that can't happen is refused: nobody reached four, both did, or the winner is the other side", () => {
  for (const s of [
    { winner: "user", userWins: 3, cpuWins: 2 },
    { winner: "user", userWins: 4, cpuWins: 4 },
    { winner: "cpu", userWins: 4, cpuWins: 1 },
    { winner: "user", userWins: 5, cpuWins: 0 },
  ])
    assert.equal(parseSeries(s).ok, false, JSON.stringify(s));
  assert.deepEqual(parseSeries({ winner: "cpu", userWins: 2, cpuWins: 4 }), {
    ok: true,
    value: { winner: "cpu", userWins: 2, cpuWins: 4 },
  });
});

test("invalid input is refused: not an object, a made-up pool, a price out of range, ids that aren't numbers", () => {
  const d = draft();
  for (const bad of [
    null,
    "draft",
    { ...d, category: "not-a-pool" },
    { ...d, pool: ["a", "b", "c", "d", "e"] },
    { ...d, pool: [...d.pool, d.pool[0]] },
    { ...d, roster: [{ playerId: d.pool[0], paid: CHALLENGE_MAX_PAID + 1 }, ...d.roster.slice(1)] },
    { ...d, roster: [{ playerId: d.pool[0], paid: -1 }, ...d.roster.slice(1)] },
    { ...d, roster: [{ playerId: "1", paid: 1 }, ...d.roster.slice(1)] },
    { ...d, series: null },
  ])
    assert.equal(parseChallengeDraft(bad).ok, false, JSON.stringify(bad)?.slice(0, 60));
});

test("the kept roster is the pool data's own players in their spots, and its strength is theirs", () => {
  const d = draft();
  const built = challengeRoster(d.category, d.roster);
  assert.ok(built);
  assert.deepEqual(
    built.roster.map((e) => e?.player.id),
    d.roster.map((s) => s.playerId),
  );
  assert.deepEqual(
    built.roster.map((e) => e?.player.rating),
    d.players.slice(0, ROSTER_SIZE).map((p) => p.rating),
    "ratings come from the data, not the browser",
  );
  assert.equal(built.teamRating, teamStrength(built.roster));
});

test("a roster naming a player the data doesn't have can't be kept", () => {
  assert.equal(challengeRoster(DEFAULT_POOL, [{ playerId: 999_999_999, paid: 1 }, null, null, null, null]), null);
});

test("a finished draft becomes what the browser sends: ids, amounts and the bare score", () => {
  const d = draft();
  const roster = d.players.slice(0, ROSTER_SIZE).map((p) => ({ player: p, paid: 5, userBid: 5, cpuBid: 3 }));
  const sent = challengeDraftFrom(d.category, d.players, [...roster.slice(0, 4), null], {
    ...d.series,
    games: [],
  } as never);
  assert.deepEqual(sent, {
    category: d.category,
    pool: d.pool,
    roster: [...d.roster.slice(0, 4), null],
    series: d.series,
  });
  assert.ok(parseChallengeDraft(sent).ok, "and it parses back");
});

test("a draft with no players dealt or an empty roster can't be sent as a challenge", () => {
  const sent = challengeDraftFrom(DEFAULT_POOL, [], [null, null, null, null, null], {
    winner: "cpu",
    userWins: 0,
    cpuWins: 4,
  });
  assert.equal(parseChallengeDraft(sent).ok, false);
});

test("a board name is trimmed to single spaces; too short, too long or not text is the guest name", () => {
  assert.equal(challengeName("  Big   Jim "), "Big Jim");
  for (const bad of ["", " x ", "a".repeat(25), 42, null]) assert.equal(challengeName(bad), CHALLENGE_GUEST_NAME);
});

test("the board ranks a series win above a loss, then the stronger team, then who played first", () => {
  const e = (id: string, won: boolean, teamRating: number, at: string): ChallengeEntry => ({
    id,
    userId: null,
    name: id,
    avatar: null,
    series: { winner: won ? "user" : "cpu", userWins: won ? 4 : 2, cpuWins: won ? 2 : 4 },
    teamRating,
    at,
  });
  const ranked = rankChallenge([
    e("loss-strong", false, 95, "2027-01-01T01:00:00Z"),
    e("win-weak", true, 70, "2027-01-01T03:00:00Z"),
    e("win-later", true, 80, "2027-01-01T05:00:00Z"),
    e("win-first", true, 80, "2027-01-01T04:00:00Z"),
  ]);
  assert.deepEqual(
    ranked.map((x) => x.id),
    ["win-first", "win-later", "win-weak", "loss-strong"],
  );
});

test("a Daily Draft's challenge carries the ten players it dealt, not the day's whole pool, and that's a real list", () => {
  // Jan 1, 2027's Daily Draft (Trash Talkers) has far more players than a challenge may carry.
  const day = dailyTheme(new Date("2027-01-01T17:00:00Z"));
  assert.ok(day.pool.length > CHALLENGE_MAX_POOL, `${day.pool.length} players in the day's pool`);
  const draft = withSeed("daily-challenge", () => createDraftFromPool(day.theme.id, day.pool));
  const roster = draft.userRoster.map((_, i) => ({ player: draft.pool[i], paid: 1, userBid: 1, cpuBid: 0 }));
  const series = { winner: "user" as const, userWins: 4, cpuWins: 3 };
  const sent = challengeDraftFrom(draft.category, draft.pool, roster, series);
  assert.equal(sent.pool.length, draft.pool.length);
  assert.equal(parseChallengeDraft(sent).ok, true);
  // The day's whole pool is what the results page used to send: refused, so the challenge couldn't be made.
  assert.deepEqual(parseChallengeDraft(challengeDraftFrom(draft.category, day.pool, roster, series)), {
    ok: false,
    error: "The players dealt aren't a real list.",
  });
});
