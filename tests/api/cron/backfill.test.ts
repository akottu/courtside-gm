/**
 * Action: the nightly backfill (GET /api/cron/backfill, Vercel Cron with the
 * cron secret). Until 5 GMs have won today's Daily Draft and this week's
 * Weekly Challenge, the AI GMs play those boards' real drafts; every
 * alternative mode gets one game a day from that day's bot; until 5 GMs have
 * played today's Mode of the Week, bots play its ranked try; then the bot tick
 * runs and expired group games close.
 *
 * Isolation: the job acts on everyone, other API files run at the same time,
 * and the bot tests (tests/api/bots) create the bot accounts and store their
 * games while they run. So each test
 *  - freezes the clock (Date only) on a fixed day far in the future, whose Daily
 *    Draft and Weekly Challenge only the test's own players have played;
 *  - lets the job see only its players' and the bots' games up to its frozen
 *    moment (other bot tests store future-dated bot games as they run), and no
 *    matches or group games (withView scopes them; the database still answers);
 *  - holds every write (answered with an error, recorded): what the job asked
 *    to save is the ending state checked;
 *  - removes its own games afterwards.
 * Wrong or missing secrets are tested in tests/api/guards/cron.test.ts.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { currentChallenge } from "@/domain/progression/weeklyChallenge";
import { currentModeWeek, easternDay, modeWeekDay } from "@/domain/progression/modeOfTheWeek";
import { BOT_MODES } from "@/domain/pvp/botModeKinds";
import { BOT_IDS, BOTS } from "@/domain/pvp/bots";
import { useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { withCronSecret } from "../../helpers/guardsApi";
import { atTime } from "../../helpers/economyApi";
import { addGames, cronRequest, newPlayer, viewStack, withView, type HeldWrite } from "../../helpers/adminCronApi";

const { admin: db } = useLocalStack();
viewStack();
let GET: (request: Request) => Promise<Response>;
before(async () => {
  ({ GET } = await import("@/app/api/cron/backfill/route"));
});

const made: string[] = [];
after(async () => {
  if (made.length) await db.from("games").delete().in("user_id", made);
});

const SECRET = "backfill-test-secret";
const HOUR = 3_600_000;

/**
 * 22:00 Eastern (EST) on a fixed January day far in the future: nobody else
 * plays its boards (the job sees only this run's players' games, so a
 * crashed earlier run's leftovers don't count either).
 */
const farOffEvening = (year: number) => new Date(Date.UTC(year, 0, 15, 3));

/**
 * The job at `at`, with the cron secret, seeing only `players`' and the bots'
 * games, its writes held (new games answered as saved, so a board's loop ends
 * once enough bots have won).
 */
async function runJob(at: Date, players: TestPlayer[]) {
  const nothing = [randomUUID()];
  const { result, held } = await withCronSecret(SECRET, () =>
    withView(
      {
        holdWrites: true,
        answerInserts: ["games"],
        scope: {
          games: ["user_id", [...players.map((p) => p.id), ...BOT_IDS]],
          matches: ["id", nothing],
          group_matches: ["id", nothing],
          group_members: ["match_id", nothing],
        },
        // Nothing after the job's moment: bot tests in other files store future-dated bot games as they run.
        until: { games: ["played_at", at.toISOString()] },
      },
      () => atTime(at, () => GET(cronRequest("/api/cron/backfill", SECRET))),
    ),
  );
  assert.equal(result.status, 200);
  const body = (await result.json()) as { ok: boolean; results: string[] };
  return { body, saved: savedGames(held) };
}

interface SavedGame {
  user_id: string;
  mode: string;
  category: string;
  challenge_week?: string | null;
  user_won: boolean;
  played_at: string;
}
/** The games the job asked to save. */
const savedGames = (held: HeldWrite[]): SavedGame[] =>
  held
    .filter((w) => w.method === "POST" && w.table === "games")
    .flatMap((w) => (Array.isArray(w.body) ? w.body : [w.body]) as SavedGame[]);

const isBot = (id: string) => BOT_IDS.includes(id);

/** Starting state: `count` players who have each won today's Daily Draft and this week's Challenge at `at`. */
async function boardWinners(at: Date, count: number): Promise<TestPlayer[]> {
  const players = await Promise.all(Array.from({ length: count }, (_, i) => newPlayer(`Winner ${i}`)));
  made.push(...players.map((p) => p.id));
  const playedAt = new Date(at.getTime() - HOUR).toISOString();
  const { theme } = dailyTheme(at);
  const challenge = currentChallenge(at);
  await addGames(
    players.flatMap((p) => [
      { user_id: p.id, played_at: playedAt, category: theme.id },
      { user_id: p.id, played_at: playedAt, category: challenge.category, challenge_week: challenge.week },
    ]),
  );
  return players;
}

test("with 4 GMs on each board, bots play today's Daily Draft and this week's Challenge until one more has won", async () => {
  const at = farOffEvening(2091);
  const { theme } = dailyTheme(at);
  const challenge = currentChallenge(at);
  const todayStart = at.getTime() - 22 * HOUR; // midnight Eastern (EST)
  const winners = await boardWinners(at, 4);

  const { body, saved } = await runJob(at, winners);

  const log = body.results.join(" | ");
  const daily = saved.filter((g) => !g.challenge_week && g.mode === "cpu" && g.category === theme.id);
  const weekly = saved.filter((g) => g.challenge_week === challenge.week);
  for (const [board, games] of [
    ["Daily Draft", daily],
    ["Weekly Challenge", weekly],
  ] as const) {
    assert.ok(games.length > 0, `bots played the ${board}: ${log}`);
    assert.ok(
      games.every((g) => isBot(g.user_id)),
      `only bots backfill the ${board}`,
    );
    assert.deepEqual(
      games.map((g) => g.user_won),
      [...games.slice(1).map(() => false), true],
      `the ${board}'s bots stop at the first win: ${log}`,
    );
  }
  assert.ok(weekly.every((g) => g.category === challenge.category));
  for (const g of daily) {
    const t = Date.parse(g.played_at);
    assert.ok(t >= todayStart && t <= at.getTime(), `spread over today: ${g.played_at}`);
  }
});

test("with 5 GMs on each board, no bot plays either board, and each alternative mode gets one game from that day's bot, spread over the day", async () => {
  const at = farOffEvening(2092);
  const { theme } = dailyTheme(at);
  const challenge = currentChallenge(at);
  const winners = await boardWinners(at, 5);

  const { body, saved } = await runJob(at, winners);

  const log = body.results.join(" | ");
  assert.ok(body.results.includes("daily: 5 winners, no backfill needed"), log);
  assert.ok(body.results.includes("weekly: 5 winners, no backfill needed"), log);
  assert.deepEqual(
    saved.filter((g) => g.challenge_week === challenge.week || (g.mode === "cpu" && g.category === theme.id)),
    [],
  );
  const dayNumber = Math.floor(at.getTime() / 86_400_000);
  // Mode of the Week's tries are played now; the day's alternative-mode games earlier in the day.
  const alt = saved.filter(
    (g) => (BOT_MODES as readonly string[]).includes(g.mode) && Date.parse(g.played_at) < at.getTime(),
  );
  assert.deepEqual(
    alt.map((g) => [g.mode, g.user_id]),
    BOT_MODES.map((mode, m) => [mode, BOTS[(dayNumber + m) % BOTS.length].id]),
  );
  for (const g of alt) {
    const t = Date.parse(g.played_at);
    assert.ok(t >= at.getTime() - 19 * HOUR && t <= at.getTime() - HOUR, `spread over the day: ${g.played_at}`);
  }
});

test("with nobody on today's Mode of the Week, five bots play its ranked try: the day's mode and pool, played now", async () => {
  const at = farOffEvening(2093);
  const run = modeWeekDay(currentModeWeek(at), easternDay(at));

  const { body, saved } = await runJob(at, []);

  const log = body.results.join(" | ");
  const tries = saved.filter((g) => Date.parse(g.played_at) === at.getTime());
  assert.equal(tries.length, 5, log);
  assert.ok(
    tries.every((g) => g.mode === run.mode && g.category === run.pool && isBot(g.user_id)),
    log,
  );
  assert.equal(new Set(tries.map((g) => g.user_id)).size, 5, "five different bots");
});
