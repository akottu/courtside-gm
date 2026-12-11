/**
 * Action: a pass of the bot tick (GET /api/bots/tick) pays the hour's rating
 * coins (src/server/ratingPay payRatingHour, the pass's first step): the top
 * RATING_PAY_PLACES on each mode's board get RATING_HOURLY by place (Standard
 * more), once per person, mode and hour (a coin_awards row each), credited to
 * their balance. To be on a board: RATING_BOARD_MIN_GAMES games and one in the
 * last RATING_ACTIVE_DAYS days. Gauntlet and Playoff Run boards are ranked by
 * games (src/domain/progression/modeBoards).
 *
 * Isolation (tests/helpers/payoutApi): the clock is frozen on a January day
 * far in the future, the pass sees only this test's players' ratings, games
 * and ledger rows, and every write but the coin ledger and award_coins_server
 * is held. Each test is on its own day, so the tick's once-a-minute throttle
 * never skips it. The file removes its players' ratings and games afterwards.
 *
 * Invalid input: n/a, the route takes no input but ?schedule=1; whom to pay
 * comes from stored rows and the clock.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { payHour, RATING_ACTIVE_DAYS, RATING_BOARD_MIN_GAMES, RATING_HOURLY } from "@/domain/progression/ratingPay";
import { newLocalAccount, useLocalStack } from "../../helpers/localSupabase";
import { addGames, viewStack } from "../../helpers/adminCronApi";
import { coinsOf, ledgerOf, paidFrom, passAt, type TickRoute } from "../../helpers/payoutApi";

const { admin } = useLocalStack();
viewStack();
let GET: TickRoute;
before(async () => {
  ({ GET } = await import("@/app/api/bots/tick/route"));
});

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** 15:20 UTC on a January day of 2094, a different day for each test. */
let days = 0;
const nextAfternoon = () => new Date(Date.UTC(2094, 0, 3 + 2 * days++, 15, 20));

/** Every player this file made: their far-future ratings and games are removed afterwards (boards elsewhere read them). */
const made: string[] = [];
after(async () => {
  if (!made.length) return;
  await admin.from("ratings").delete().in("user_id", made);
  await admin.from("games").delete().in("user_id", made);
});

/** Starting state: `n` new players. */
async function players(n: number): Promise<string[]> {
  const ids = await Promise.all(Array.from({ length: n }, (_, i) => newLocalAccount(`Rated ${i}`)));
  made.push(...ids);
  return ids;
}

/** Starting state: a rating row, last moved at `updatedAt`. */
async function rate(userId: string, format: string, rating: number, updatedAt: Date, games = RATING_BOARD_MIN_GAMES) {
  const { error } = await admin.from("ratings").insert({
    user_id: userId,
    format,
    rating,
    wins: games,
    losses: 0,
    updated_at: updatedAt.toISOString(),
  });
  if (error) throw new Error(`ratings: ${error.message}`);
}

/** Each player's coins gained since `before`. */
const gained = async (ids: string[], before: number[]) => (await coinsOf(ids)).map((c, i) => c - before[i]);

test("a pass pays the top five on the Standard board the Standard prizes by place, and the sixth nothing", async () => {
  const at = nextAfternoon();
  const ids = await players(6);
  // Ratings 1600, 1590, … in the players' order, each moved an hour ago.
  await Promise.all(ids.map((id, i) => rate(id, "standard", 1600 - 10 * i, new Date(at.getTime() - HOUR))));
  const before = await coinsOf(ids);

  await passAt(GET, at, ids);

  const ref = `standard@${payHour(at)}`;
  assert.deepEqual(
    await paidFrom(ids, "rating_hour"),
    RATING_HOURLY.standard.map((amount, place) => [place, ref, amount]),
  );
  assert.deepEqual(await gained(ids, before), [...RATING_HOURLY.standard, 0]);
});

test("another mode's board pays the smaller prizes, under that mode's own key", async () => {
  const at = nextAfternoon();
  const ids = await players(2);
  await rate(ids[0], "blacktop", 1500, new Date(at.getTime() - HOUR));
  await rate(ids[1], "blacktop", 1400, new Date(at.getTime() - HOUR));
  const before = await coinsOf(ids);

  await passAt(GET, at, ids);

  const ref = `blacktop@${payHour(at)}`;
  assert.deepEqual(await paidFrom(ids, "rating_hour"), [
    [0, ref, RATING_HOURLY.other[0]],
    [1, ref, RATING_HOURLY.other[1]],
  ]);
  assert.deepEqual(await gained(ids, before), RATING_HOURLY.other.slice(0, 2));
});

test("the Gauntlet board pays the longest straight-win run first, from the saved games", async () => {
  const at = nextAfternoon();
  const ids = await players(2);
  // Player 0: five straight wins. Player 1: win, loss, three wins (best run 3), more wins overall doesn't matter.
  const runs = [
    [true, true, true, true, true],
    [true, false, true, true, true],
  ];
  await addGames(
    runs.flatMap((won, p) =>
      won.map((user_won, k) => ({
        user_id: ids[p],
        mode: "gauntlet",
        user_won,
        played_at: new Date(at.getTime() - (10 - k) * HOUR).toISOString(),
      })),
    ),
  );
  const before = await coinsOf(ids);

  await passAt(GET, at, ids);

  const ref = `gauntlet-streak@${payHour(at)}`;
  assert.deepEqual(await paidFrom(ids, "rating_hour"), [
    [0, ref, RATING_HOURLY.other[0]],
    [1, ref, RATING_HOURLY.other[1]],
  ]);
  assert.deepEqual(await gained(ids, before), RATING_HOURLY.other.slice(0, 2));
});

test("the Playoff Run board pays titles first, then the Playoff Run rating between GMs with as many titles", async () => {
  const at = nextAfternoon();
  const ids = await players(3);
  // Players 0 and 1: one title each in five runs; player 1 has the higher rating. Player 2: no title, top rating.
  const titles = [1, 1, 0];
  await addGames(
    titles.flatMap((n, p) =>
      Array.from({ length: RATING_BOARD_MIN_GAMES }, (_, k) => ({
        user_id: ids[p],
        mode: "playoff-run",
        user_won: k < n,
        series_result: k < n ? "4-0" : "0-1",
        played_at: new Date(at.getTime() - (10 - k) * HOUR).toISOString(),
      })),
    ),
  );
  await rate(ids[0], "playoff-run", 1300, new Date(at.getTime() - HOUR));
  await rate(ids[1], "playoff-run", 1500, new Date(at.getTime() - HOUR));
  await rate(ids[2], "playoff-run", 1900, new Date(at.getTime() - HOUR));
  const before = await coinsOf(ids);

  await passAt(GET, at, ids);

  const ref = `playoff-runs@${payHour(at)}`;
  assert.deepEqual(await paidFrom(ids, "rating_hour"), [
    [0, ref, RATING_HOURLY.other[1]],
    [1, ref, RATING_HOURLY.other[0]],
    [2, ref, RATING_HOURLY.other[2]],
  ]);
  assert.deepEqual(await gained(ids, before), [RATING_HOURLY.other[1], RATING_HOURLY.other[0], RATING_HOURLY.other[2]]);
});

test("a second pass in the same hour pays nobody again", async () => {
  const at = nextAfternoon();
  const ids = await players(2);
  await rate(ids[0], "standard", 1600, new Date(at.getTime() - HOUR));
  await rate(ids[1], "standard", 1500, new Date(at.getTime() - HOUR));
  await passAt(GET, at, ids); // starting state: this hour already paid
  const [ledger, coins] = [await ledgerOf(ids), await coinsOf(ids)];
  assert.equal(ledger.length, 2, "the first pass paid both");

  // A ratings change inside the hour doesn't earn a second payment either.
  const { error } = await admin.from("ratings").update({ rating: 1700 }).eq("user_id", ids[1]).eq("format", "standard");
  if (error) throw new Error(error.message);
  await passAt(GET, new Date(at.getTime() + 2 * 60_000), ids);

  assert.deepEqual(await ledgerOf(ids), ledger);
  assert.deepEqual(await coinsOf(ids), coins);
});

test("the next hour is paid again, under the new hour's key", async () => {
  const at = nextAfternoon();
  const ids = await players(1);
  await rate(ids[0], "standard", 1600, new Date(at.getTime() - HOUR));
  await passAt(GET, at, ids); // starting state: this hour already paid
  const coins = await coinsOf(ids);

  const next = new Date(at.getTime() + HOUR);
  await passAt(GET, next, ids);

  assert.deepEqual(await paidFrom(ids, "rating_hour"), [
    [0, `standard@${payHour(at)}`, RATING_HOURLY.standard[0]],
    [0, `standard@${payHour(next)}`, RATING_HOURLY.standard[0]],
  ]);
  assert.deepEqual(await gained(ids, coins), [RATING_HOURLY.standard[0]]);
});

test(`a rating with too few games, or no game in ${RATING_ACTIVE_DAYS} days, or in an unpaid mode, is paid nothing`, async () => {
  const at = nextAfternoon();
  const ids = await players(3);
  await rate(ids[0], "standard", 1900, new Date(at.getTime() - HOUR), RATING_BOARD_MIN_GAMES - 1);
  await rate(ids[1], "standard", 1900, new Date(at.getTime() - RATING_ACTIVE_DAYS * DAY - 60_000));
  // The solo Gauntlet's rating isn't paid: its board is the best streak (paid as gauntlet-streak).
  await rate(ids[2], "solo-gauntlet", 1900, new Date(at.getTime() - HOUR));
  const before = await coinsOf(ids);

  await passAt(GET, at, ids);

  assert.deepEqual(await ledgerOf(ids), []);
  assert.deepEqual(await coinsOf(ids), before);
});
