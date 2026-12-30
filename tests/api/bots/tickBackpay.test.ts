/**
 * Action: the database's scheduled pass of the bot tick (GET
 * /api/bots/tick?schedule=1) pays the AI GMs their back pay
 * (src/server/botBackpay, once): the coins a person would have had for the
 * bots' games (src/domain/pvp/botBackpay planBackpay) and for their unpaid
 * Daily Draft and Weekly Challenge places. Every payment is a coin_awards row
 * under the key the live rewards use, so nothing is paid twice, and is
 * credited to the bot's balance. People aren't back paid.
 *
 * Isolation (tests/helpers/payoutApi): the AI GM accounts are shared with
 * other files (ensureBotAccounts), so the pass sees only this test's games (by
 * id), and the clock is frozen in January 2096: every ledger row the pass
 * writes is for a 2096 day, which is what's read back and removed after each
 * test. One-time updates are hidden (back pay hasn't been marked done) and
 * every write but the coin ledger and award_coins_server is held (so it's
 * never marked done either). The bot's balance moves with other files' games,
 * so what was credited to it is read from the pass's award_coins_server calls;
 * a person's is read from their profile. Each test is on a later day than the
 * one before, so the tick's throttle never skips the unscheduled pass.
 *
 * Invalid input: n/a, the route takes no input but ?schedule=1; what's owed
 * comes from stored games and the ledger.
 */
import { after, afterEach, before, test } from "node:test";
import assert from "node:assert/strict";
import { COINS, CHALLENGE_PRIZES, DAILY_PRIZES } from "@/domain/progression/coins";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { currentChallenge, previousChallenge } from "@/domain/progression/weeklyChallenge";
import { BOTS } from "@/domain/pvp/bots";
import { easternDay } from "@/data/homeLoaders";
import { newLocalAccount, useLocalStack } from "../../helpers/localSupabase";
import { addGames, viewStack, type GameRow } from "../../helpers/adminCronApi";
import { ensureBotAccounts } from "../../helpers/matchApi";
import { coinsOf, ledgerOf, ledgerTotal, paidFrom, passAt, type TickRoute } from "../../helpers/payoutApi";

const { admin } = useLocalStack();
viewStack();
let GET: TickRoute;

const YEAR = 2096;
const BOT = BOTS[0].id;

/**
 * Removes the bot's ledger rows for YEAR's days (only this file writes them),
 * taking their coins back off its balance, and this file's games.
 */
const games: string[] = [];
async function cleanUp() {
  const rows = await ledgerOf([BOT], YEAR);
  if (rows.length) {
    // Awards only add (award_coins_server refuses a negative amount), so the coins come off the balance directly.
    const { data, error: readError } = await admin.from("profiles").select("coins").eq("id", BOT).single();
    if (readError) throw new Error(`read coins: ${readError.message}`);
    const coins = Math.max(0, (data as { coins: number }).coins - ledgerTotal(rows));
    const { error: takeError } = await admin.from("profiles").update({ coins }).eq("id", BOT);
    if (takeError) throw new Error(`take back coins: ${takeError.message}`);
  }
  const { error } = await admin.from("coin_awards").delete().eq("user_id", BOT).like("day", `${YEAR}-%`);
  if (error) throw new Error(`clean up ledger: ${error.message}`);
  if (games.length) await admin.from("games").delete().in("id", games.splice(0));
}
before(async () => {
  await ensureBotAccounts();
  await cleanUp(); // a crashed earlier run's rows
  ({ GET } = await import("@/app/api/bots/tick/route"));
});
afterEach(cleanUp);
after(cleanUp);

const HOUR = 3_600_000;
const X = COINS.STANDARD_MULTIPLIER;

/** 01:00 Eastern (EST) on a January day of YEAR, three days later for each test. */
let days = 0;
const nextNight = () => new Date(Date.UTC(YEAR, 0, 24 + 3 * days++, 6));

/** Starting state: these games stored (and removed after the test). Returns their ids. */
async function stored(rows: GameRow[]): Promise<string[]> {
  const ids = await addGames(rows);
  games.push(...ids);
  return ids;
}

/** A Standard Daily Draft game on the day of `at`. */
const dailyGame = (userId: string, at: Date, rating: number, won = true): GameRow => ({
  user_id: userId,
  mode: "cpu",
  category: dailyTheme(at).theme.id,
  series_result: won ? "4-2" : "2-4",
  user_won: won,
  user_avg_rating: rating,
  played_at: at.toISOString(),
});

/** The Weekly Challenge two weeks before the one holding `at` (only back pay reaches it). */
const twoWeeksBack = (at: Date) => currentChallenge(new Date(previousChallenge(at).startsAt.getTime() - 1));

test("a scheduled pass pays a bot its unpaid game coins, Daily Draft place and Weekly Challenge place, and credits them", async () => {
  const at = nextNight();
  const twoDaysAgo = new Date(at.getTime() - 48 * HOUR);
  const week = twoWeeksBack(at);
  const [challengeWin, dailyWin, mysteryLoss] = await stored([
    {
      user_id: BOT,
      mode: "cpu",
      category: week.category,
      challenge_week: week.week,
      series_result: "4-1",
      user_won: true,
      played_at: new Date(week.startsAt.getTime() + 30 * HOUR).toISOString(),
    },
    dailyGame(BOT, twoDaysAgo, 88),
    {
      user_id: BOT,
      mode: "mystery",
      series_result: "1-4",
      user_won: false,
      played_at: new Date(twoDaysAgo.getTime() + HOUR).toISOString(),
    },
  ]);

  const pass = await passAt(GET, at, [BOT], { schedule: true, games: [challengeWin, dailyWin, mysteryLoss] });

  const paidGames: [number, string, number][] = [
    [0, challengeWin, COINS.CPU_WIN * X],
    [0, dailyWin, COINS.CPU_WIN * X],
    [0, mysteryLoss, COINS.CPU_LOSS],
  ];
  assert.deepEqual(
    await paidFrom([BOT], "game", YEAR),
    paidGames.sort((a, b) => a[1].localeCompare(b[1])),
  );
  assert.deepEqual(await paidFrom([BOT], "daily_place", YEAR), [[0, easternDay(twoDaysAgo), DAILY_PRIZES[0]]]);
  assert.deepEqual(await paidFrom([BOT], "weekly_place", YEAR), [[0, week.week, CHALLENGE_PRIZES[0]]]);
  // Everything it was paid (streak days and missions too) was credited to its balance, once.
  assert.equal(pass.credited.get(BOT), ledgerTotal(await ledgerOf([BOT], YEAR)), pass.log.join(" | "));
});

test("a second scheduled pass pays the bot nothing more", async () => {
  const at = nextNight();
  const twoDaysAgo = new Date(at.getTime() - 48 * HOUR);
  const ids = await stored([
    dailyGame(BOT, twoDaysAgo, 88),
    dailyGame(BOT, new Date(twoDaysAgo.getTime() + HOUR), 80, false),
  ]);
  await passAt(GET, at, [BOT], { schedule: true, games: ids }); // starting state: back pay ran (not marked done)
  const ledger = await ledgerOf([BOT], YEAR);
  assert.ok(
    ledger.some((r) => r.source === "daily_place"),
    "the first pass paid the place",
  );

  const pass = await passAt(GET, new Date(at.getTime() + 10 * 60_000), [BOT], { schedule: true, games: ids });

  assert.deepEqual(await ledgerOf([BOT], YEAR), ledger);
  assert.equal(pass.credited.get(BOT), undefined, "nothing credited to the bot");
});

test("a person ahead of the bot on an old Daily Draft isn't back paid; the bot gets its own place's prize", async () => {
  const at = nextNight();
  const twoDaysAgo = new Date(at.getTime() - 48 * HOUR);
  const person = await newLocalAccount("Daily Person");
  const ids = await stored([dailyGame(person, twoDaysAgo, 95), dailyGame(BOT, twoDaysAgo, 88)]);
  const [personBefore] = await coinsOf([person]);

  await passAt(GET, at, [person, BOT], { schedule: true, games: ids });

  assert.deepEqual(await paidFrom([BOT], "daily_place", YEAR), [[0, easternDay(twoDaysAgo), DAILY_PRIZES[1]]]);
  // The person's only coins can be last week's features (paid to people, tested in tickBoardPay), never back pay.
  const personRows = await ledgerOf([person]);
  assert.deepEqual(
    personRows.filter((r) => r.source !== "feature"),
    [],
  );
  assert.deepEqual(await coinsOf([person]), [personBefore + ledgerTotal(personRows)]);
});

test("a pass outside the schedule doesn't pay back pay", async () => {
  const at = nextNight();
  const ids = await stored([dailyGame(BOT, new Date(at.getTime() - 48 * HOUR), 88)]);

  const pass = await passAt(GET, at, [BOT], { games: ids });

  assert.deepEqual(await ledgerOf([BOT], YEAR), []);
  assert.equal(pass.credited.get(BOT), undefined);
});
