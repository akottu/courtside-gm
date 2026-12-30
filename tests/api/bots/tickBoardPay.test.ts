/**
 * Action: a pass of the bot tick (GET|POST /api/bots/tick) pays the closed
 * leaderboards (src/server/leaderboardPayouts, the pass's last steps):
 * yesterday's Daily Draft (closed at midnight Eastern; the top 5 wins, by team
 * rating, get DAILY_PRIZES) and last week's Weekly Challenge (closed Sunday
 * midnight Eastern; its top 5 get CHALLENGE_PRIZES). Each prize is one
 * coin_awards row keyed by place-board and day or week, so a board is paid
 * once however often the tick runs. Last week's features (src/server/weeklyFeatures) are paid the same way,
 * COINS.FEATURED a feature; the board tests count coins besides them, since a board's games can be features too.
 *
 * Isolation (tests/helpers/payoutApi): the clock is frozen in 2095, the pass
 * sees only this test's players' games and ledger rows, and every write but
 * the coin ledger and award_coins_server is held. The Weekly Challenge's
 * standings come from a database function the scope can't reach, so each
 * weekly test plays its own week (two weeks apart, so no pass pays another
 * test's week) and the file removes its games afterwards.
 *
 * Invalid input: n/a, the route takes no input but ?schedule=1; whom to pay
 * comes from stored games and the clock.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { CHALLENGE_PRIZES, COINS, DAILY_PRIZES } from "@/domain/progression/coins";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { currentChallenge, previousChallenge } from "@/domain/progression/weeklyChallenge";
import { featuredWeek } from "@/domain/progression/weeklyFeatures";
import { easternDay } from "@/data/homeLoaders";
import { newLocalAccount, useLocalStack } from "../../helpers/localSupabase";
import { addGames, viewStack, type GameRow } from "../../helpers/adminCronApi";
import { coinsOf, ledgerOf, paidFrom, passAt, type TickRoute } from "../../helpers/payoutApi";

const { admin } = useLocalStack();
viewStack();
let GET: TickRoute;
let POST: TickRoute;
before(async () => {
  ({ GET, POST } = await import("@/app/api/bots/tick/route"));
});

const made: string[] = [];
after(async () => {
  if (made.length) await admin.from("games").delete().in("user_id", made);
});

const HOUR = 3_600_000;

/** 10:00 Eastern (EST) on a January day of 2095, a different day for each daily test. */
let days = 0;
const nextMorning = () => new Date(Date.UTC(2095, 0, 4 + 2 * days++, 15));
/** Thursday 10:00 Eastern in a February or March week of 2095, two weeks apart for each weekly test. */
let weeks = 0;
const nextThursday = () => new Date(Date.UTC(2095, 1, 3 + 14 * weeks++, 15));

/** Starting state: `n` new players. */
async function players(n: number): Promise<string[]> {
  const ids = await Promise.all(Array.from({ length: n }, (_, i) => newLocalAccount(`Board ${i}`)));
  made.push(...ids);
  return ids;
}

/** Starting state: a Standard Daily Draft win on the day of `at`, with this team rating. */
const dailyWin = (userId: string, at: Date, rating: number, extra: Partial<GameRow> = {}): GameRow => ({
  user_id: userId,
  mode: "cpu",
  category: dailyTheme(at).theme.id,
  user_won: true,
  user_avg_rating: rating,
  played_at: at.toISOString(),
  ...extra,
});

/** Starting state: a win in the Weekly Challenge of the week holding `at`, with this team rating. */
const challengeWin = (userId: string, at: Date, rating: number, seriesResult = "4-1"): GameRow => {
  const week = currentChallenge(at);
  return {
    user_id: userId,
    mode: "cpu",
    category: week.category,
    challenge_week: week.week,
    series_result: seriesResult,
    user_won: true,
    user_avg_rating: rating,
    played_at: at.toISOString(),
  };
};

const gained = async (ids: string[], before: number[]) => (await coinsOf(ids)).map((c, i) => c - before[i]);
/** Coins gained besides the weekly features (a board's games can also be last week's features; tested below). */
const gainedBesidesFeatures = async (ids: string[], before: number[]) => {
  const features = await paidFrom(ids, "feature");
  return (await gained(ids, before)).map(
    (g, i) => g - features.filter(([who]) => who === i).reduce((sum, [, , amount]) => sum + amount, 0),
  );
};

// ── Daily Draft ───────────────────────────────────────────────────────────────

test("a pass pays yesterday's Daily Draft top five by team rating, once each; the sixth and below nothing", async () => {
  const at = nextMorning();
  const yesterday = new Date(at.getTime() - 24 * HOUR);
  const ids = await players(8);
  await addGames([
    // Six wins, team ratings 90 down to 85, in the players' order.
    ...ids.slice(0, 6).map((id, i) => dailyWin(id, yesterday, 90 - i)),
    // A better team that lost (on the board, below every win), and a Gauntlet round that drew the same
    // pool (not the Daily Draft's board).
    dailyWin(ids[6], yesterday, 99, { user_won: false, series_result: "2-4" }),
    dailyWin(ids[7], yesterday, 99, { mode: "gauntlet" }),
  ]);
  const before = await coinsOf(ids);

  await passAt(GET, at, ids);

  const ref = easternDay(yesterday);
  assert.deepEqual(
    await paidFrom(ids, "daily_place"),
    DAILY_PRIZES.map((amount, place) => [place, ref, amount]),
  );
  assert.deepEqual(await gainedBesidesFeatures(ids, before), [...DAILY_PRIZES, 0, 0, 0]);
});

test("a pass ranks yesterday's Daily Draft by result, then margin, then team: a sweep over a better 4-3 team, losses paid below the wins", async () => {
  const at = nextMorning();
  const yesterday = new Date(at.getTime() - 24 * HOUR);
  const ids = await players(5);
  await addGames([
    dailyWin(ids[0], yesterday, 80, { series_result: "4-0" }),
    dailyWin(ids[1], yesterday, 95, { series_result: "4-3" }),
    // Losses: the closer one first, whatever the team.
    dailyWin(ids[2], yesterday, 70, { user_won: false, series_result: "4-3" }),
    dailyWin(ids[3], yesterday, 99, { user_won: false, series_result: "4-1" }),
    // A GM's best game counts: this one's win, not its loss.
    dailyWin(ids[4], yesterday, 99, { user_won: false, series_result: "4-0" }),
    dailyWin(ids[4], new Date(yesterday.getTime() + HOUR), 60, { series_result: "4-2" }),
  ]);

  await passAt(GET, at, ids);

  const ref = easternDay(yesterday);
  // Places: player 0 (4-0 win), 4 (4-2 win), 1 (4-3 win, the best team), 2 (the closer loss), 3.
  assert.deepEqual(await paidFrom(ids, "daily_place"), [
    [0, ref, DAILY_PRIZES[0]],
    [1, ref, DAILY_PRIZES[2]],
    [2, ref, DAILY_PRIZES[3]],
    [3, ref, DAILY_PRIZES[4]],
    [4, ref, DAILY_PRIZES[1]],
  ]);
});

test("a pass doesn't pay today's Daily Draft, which hasn't closed", async () => {
  const at = nextMorning();
  const ids = await players(1);
  await addGames([dailyWin(ids[0], new Date(at.getTime() - HOUR), 95)]);
  const before = await coinsOf(ids);

  await passAt(GET, at, ids);

  assert.deepEqual(await ledgerOf(ids), []);
  assert.deepEqual(await coinsOf(ids), before);
});

test("a second pass after yesterday's Daily Draft was paid pays nobody again", async () => {
  const at = nextMorning();
  const ids = await players(2);
  const yesterday = new Date(at.getTime() - 24 * HOUR);
  await addGames([dailyWin(ids[0], yesterday, 90), dailyWin(ids[1], yesterday, 80)]);
  await passAt(GET, at, ids); // starting state: the board was paid
  const [ledger, coins] = [await ledgerOf(ids), await coinsOf(ids)];
  assert.equal((await paidFrom(ids, "daily_place")).length, 2, "the first pass paid both places");

  await passAt(GET, new Date(at.getTime() + 2 * 60_000), ids);

  assert.deepEqual(await ledgerOf(ids), ledger);
  assert.deepEqual(await coinsOf(ids), coins);
});

// ── Weekly Challenge ──────────────────────────────────────────────────────────

test("a POST pass pays last week's Weekly Challenge top five by margin then team rating; the sixth nothing", async () => {
  const at = nextThursday();
  const lastWeek = previousChallenge(at);
  const playedAt = new Date(lastWeek.startsAt.getTime() + 30 * HOUR);
  const ids = await players(6);
  // Player 0 swept with the weakest team (the bigger margin ranks first); the rest won 4-1, ratings 90 down to 86.
  await addGames(
    ids.map((id, i) => (i === 0 ? challengeWin(id, playedAt, 70, "4-0") : challengeWin(id, playedAt, 91 - i))),
  );
  const before = await coinsOf(ids);

  await passAt(POST, at, ids);

  assert.deepEqual(
    await paidFrom(ids, "weekly_place"),
    CHALLENGE_PRIZES.map((amount, place) => [place, lastWeek.week, amount]),
  );
  assert.deepEqual(await gainedBesidesFeatures(ids, before), [...CHALLENGE_PRIZES, 0]);
});

test("a pass doesn't pay this week's Weekly Challenge, which hasn't closed", async () => {
  const at = nextThursday();
  const ids = await players(1);
  await addGames([challengeWin(ids[0], new Date(at.getTime() - HOUR), 95)]);
  const before = await coinsOf(ids);

  await passAt(GET, at, ids);

  assert.deepEqual(await ledgerOf(ids), []);
  assert.deepEqual(await coinsOf(ids), before);
});

test("a second pass after last week's Weekly Challenge was paid pays nobody again", async () => {
  const at = nextThursday();
  const lastWeek = previousChallenge(at);
  const ids = await players(2);
  const playedAt = new Date(lastWeek.startsAt.getTime() + 30 * HOUR);
  await addGames([challengeWin(ids[0], playedAt, 90), challengeWin(ids[1], playedAt, 80)]);
  await passAt(GET, at, ids); // starting state: the week was paid
  const [ledger, coins] = [await ledgerOf(ids), await coinsOf(ids)];
  assert.equal((await paidFrom(ids, "weekly_place")).length, 2, "the first pass paid both");

  await passAt(GET, new Date(at.getTime() + 2 * 60_000), ids);

  assert.deepEqual(await ledgerOf(ids), ledger);
  assert.deepEqual(await coinsOf(ids), coins);
});

// ── Weekly features ───────────────────────────────────────────────────────────
// Last in the file and latest in time: the tick won't run a pass at a time before one it has already run.

/** 09:00 Eastern on a Tuesday in April or May 2095, two weeks apart for each features test. */
let featureWeeks = 0;
const nextTuesday = () => new Date(Date.UTC(2095, 3, 5 + 14 * featureWeeks++, 13));

test("a pass pays last week's features, COINS.FEATURED each, once", async () => {
  const at = nextTuesday();
  const week = featuredWeek(at);
  const ids = await players(3);
  const midweek = (h: number) => new Date(week.from.getTime() + (30 + h) * HOUR).toISOString();
  // Player 0 won three games, player 1 one, player 2 lost: player 0 has the most wins and the most money left
  // over across his wins (no roster spent anything), the two GM features these games give.
  await addGames([
    ...[0, 1, 2].map((k) => ({ user_id: ids[0], played_at: midweek(k) })),
    { user_id: ids[1], played_at: midweek(0) },
    { user_id: ids[2], user_won: false, series_result: "2-4", played_at: midweek(0) },
  ]);
  const before = await coinsOf(ids);

  await passAt(GET, at, ids);
  await passAt(GET, new Date(at.getTime() + 2 * 60_000), ids);

  assert.deepEqual(await paidFrom(ids, "feature"), [
    [0, `${week.ref}:gm:most-wins`, COINS.FEATURED],
    [0, `${week.ref}:gm:penny-pincher`, COINS.FEATURED],
  ]);
  assert.deepEqual(await gained(ids, before), [2 * COINS.FEATURED, 0, 0]);
});

test("a pass pays no features for this week's games, which haven't closed", async () => {
  const at = nextTuesday();
  const ids = await players(1);
  await addGames(
    [0, 1].map((k) => ({ user_id: ids[0], played_at: new Date(at.getTime() - (k + 1) * HOUR).toISOString() })),
  );

  await passAt(GET, at, ids);

  assert.deepEqual(await paidFrom(ids, "feature"), []);
});
