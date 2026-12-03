/**
 * Action: something pings the bot tick (GET or POST /api/bots/tick; public by
 * decision). It runs one pass of the AI GMs' activity (src/server/botTick) and
 * answers its log, at most once a minute per server instance; a call while a
 * pass is running, or within a minute of the last one, is skipped. The
 * database's 10-minute call (?schedule=1) is never throttled and is the only
 * one that also plays the day's scheduled bot games.
 *
 * A pass acts on everyone: it joins other players' waiting games, pays the
 * rating and leaderboard coins, closes expired groups. Other API files run at
 * the same time against the same database, and the local stack has no bot
 * accounts, so every test here runs with the database offline
 * (watchStack().offline: each request is answered with an error, never
 * reaching it, and each write is recorded). What a pass asked to write is
 * what's checked, not stored rows. The clock is frozen (Date only) at 18:00
 * Eastern, a later day for each test, so the throttle starts clear.
 */
import { before, mock, test } from "node:test";
import assert from "node:assert/strict";
import { onlineBots } from "@/domain/pvp/bots";
import { useLocalStack } from "../../helpers/localSupabase";
import { watchStack } from "../../helpers/guardsApi";

useLocalStack();
const stack = watchStack();
let GET: (request: Request) => Promise<Response>;
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ GET, POST } = await import("@/app/api/bots/tick/route"));
});

/** 18:00 Eastern (EST), a day later on every call: never within a minute of an earlier test's pass. */
let days = 0;
const nextEvening = () => new Date(Date.UTC(2026, 10, 2 + days++, 23));

/** Runs `fn` with the clock frozen at `at` (advance it with mock.timers.tick) and the database offline. */
async function offlineAt<T>(at: Date, fn: () => Promise<T>): Promise<T> {
  mock.timers.enable({ apis: ["Date"], now: at });
  try {
    return await stack.offline(fn);
  } finally {
    mock.timers.reset();
  }
}

const tick = (query = "") => new Request(`http://localhost/api/bots/tick${query}`);
const bodyOf = async (res: Response) => {
  assert.equal(res.status, 200);
  return (await res.json()) as { ok: boolean; log?: string[]; skipped?: string };
};
const onlineLine = (at: Date) =>
  `online: ${onlineBots(at.getTime())
    .map((b) => b.name)
    .join(" + ")}`;
const savesGames = (writes: string[]) => writes.includes("POST /rest/v1/games");

test("a pass runs and answers its log, starting with the bots online now, without playing the scheduled games", async () => {
  const at = nextEvening();
  stack.reset();

  const body = await offlineAt(at, async () => bodyOf(await GET(tick())));

  assert.equal(body.ok, true);
  assert.equal(body.log?.[0], onlineLine(at));
  assert.equal(savesGames(stack.writes()), false, "no bot game saved outside the scheduled call");
});

test("the scheduled call (?schedule=1) also plays the day's due games: bot games saved and bot duels started", async () => {
  const at = nextEvening();
  stack.reset();

  const body = await offlineAt(at, async () => bodyOf(await GET(tick("?schedule=1"))));

  assert.equal(body.log?.[0], onlineLine(at));
  assert.ok(savesGames(stack.writes()), `asked to save bot games: ${stack.writes().join(", ")}`);
  assert.ok(
    body.log!.some((line) => line.startsWith("duel ")),
    `a duel was started: ${body.log!.join(" | ")}`,
  );
});

test("a call within a minute of the last pass is skipped (ran recently) and asks nothing of the database", async () => {
  const body = await offlineAt(nextEvening(), async () => {
    await GET(tick()); // starting state: a pass just ran
    mock.timers.tick(59_000);
    stack.reset();
    return bodyOf(await GET(tick()));
  });

  assert.deepEqual(body, { ok: true, skipped: "ran recently" });
  assert.deepEqual(stack.writes(), []);
});

test("a call a minute after the last pass runs a new pass", async () => {
  const at = nextEvening();
  const body = await offlineAt(at, async () => {
    await GET(tick());
    mock.timers.tick(60_000);
    return bodyOf(await GET(tick()));
  });

  assert.equal(body.log?.[0], onlineLine(new Date(at.getTime() + 60_000)));
});

test("the scheduled call right after a pass isn't throttled", async () => {
  const body = await offlineAt(nextEvening(), async () => {
    await GET(tick());
    mock.timers.tick(1_000);
    stack.reset();
    return bodyOf(await GET(tick("?schedule=1")));
  });

  assert.ok(body.log, `ran a pass: ${JSON.stringify(body)}`);
  assert.ok(savesGames(stack.writes()));
});

test("a call while a pass is still running is skipped (already running)", async () => {
  const body = await offlineAt(nextEvening(), async () => {
    const running = GET(tick());
    const second = await bodyOf(await GET(tick("?schedule=1")));
    await running;
    return second;
  });

  assert.deepEqual(body, { ok: true, skipped: "already running" });
});

test("POST runs the same pass as GET and shares its throttle", async () => {
  const at = nextEvening();
  const [first, second] = await offlineAt(at, async () => {
    const a = await bodyOf(await POST(tick()));
    mock.timers.tick(1_000);
    const b = await bodyOf(await GET(tick()));
    return [a, b];
  });

  assert.equal(first.log?.[0], onlineLine(at));
  assert.deepEqual(second, { ok: true, skipped: "ran recently" });
});
