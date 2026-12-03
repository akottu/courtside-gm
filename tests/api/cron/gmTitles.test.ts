/**
 * Action: the nightly GM-titles job (GET /api/cron/gm-titles, Vercel Cron with
 * the cron secret). Only the run in the midnight Eastern hour works: it gives
 * a new AI title to every player who has played (in the last 7 days) since
 * their title was last updated, unless their stats are in the same buckets as
 * last time.
 *
 * The job looks at everyone's recent games and other API files run at the same
 * time, so each test lets it see only its own players' games (withView scopes
 * `games` to them; the database still answers). The clock is frozen (Date
 * only) at a fixed instant, the Anthropic API is faked
 * (tests/helpers/outsideServices.ts). Wrong or missing secrets are tested in
 * tests/api/guards/cron.test.ts.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { errorOf, uniqueTag, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { withCronSecret } from "../../helpers/guardsApi";
import { atTime } from "../../helpers/economyApi";
import {
  addGames,
  cronRequest,
  msBefore,
  newPlayer,
  profileOf,
  setCurrentBasis,
  viewStack,
  withView,
} from "../../helpers/adminCronApi";
import { withEnv, withFakeAnthropic, type AiRequest } from "../../helpers/outsideServices";

useLocalStack();
viewStack();
let GET: (request: Request) => Promise<Response>;
before(async () => {
  ({ GET } = await import("@/app/api/cron/gm-titles/route"));
});

const SECRET = "gm-titles-test-secret";
/** 00:30 Eastern (EST) on 2026-11-20. */
const MIDNIGHT_HOUR = new Date("2026-11-20T05:30:00Z");
const HOUR = 3_600_000;

/** Starting state: a player with these title columns and games played `hoursAgo` before the frozen clock. */
async function gm(name: string, title: Record<string, unknown>, ...hoursAgo: number[]): Promise<TestPlayer> {
  const player = await newPlayer(name, title);
  if (hoursAgo.length)
    await addGames(hoursAgo.map((h) => ({ user_id: player.id, played_at: msBefore(MIDNIGHT_HOUR, h * HOUR) })));
  return player;
}

/** The job, at `at`, with the cron secret, seeing only `players`' games. */
const runJob = (at: Date, players: TestPlayer[]) =>
  withCronSecret(SECRET, () =>
    withView({ scope: { games: ["user_id", players.map((p) => p.id)] } }, () =>
      atTime(at, () => GET(cronRequest("/api/cron/gm-titles", SECRET))),
    ),
  ).then((v) => v.result);

const titleFromPrompt = (req: AiRequest) => `${req.prompt.match(/^GM: (.+)$/m)![1]} Title\nKnown for winning.`;
/** Ending state: the player's title and when it was last updated (ms, or null). */
async function titleOf(id: string) {
  const row = await profileOf<{ gm_title: string | null; gm_title_updated_at: string | null }>(
    id,
    "gm_title, gm_title_updated_at",
  );
  return { title: row.gm_title, updatedAt: row.gm_title_updated_at && Date.parse(row.gm_title_updated_at) };
}

test("at midnight Eastern, players who played since their title changed get a new one; the rest are left alone", async () => {
  const tag = uniqueTag();
  const stale = await gm(
    `Stale ${tag}`,
    { gm_title: `Old ${tag}`, gm_title_updated_at: msBefore(MIDNIGHT_HOUR, 72 * HOUR) },
    2,
  );
  const untitled = await gm(`New ${tag}`, {}, 5);
  const current = await gm(
    `Current ${tag}`,
    { gm_title: `Kept ${tag}`, gm_title_updated_at: msBefore(MIDNIGHT_HOUR, HOUR) },
    2,
  );
  const away = await gm(`Away ${tag}`, {}, 8 * 24);

  const { result: res, requests } = await withFakeAnthropic(titleFromPrompt, () =>
    runJob(MIDNIGHT_HOUR, [stale, untitled, current, away]),
  );

  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), {
    candidates: 2,
    updated: 2,
    unchanged: 0,
    no_games: 0,
    failed: 0,
    skipped: 0,
    deferred: 0,
  });
  assert.deepEqual(requests.map((r) => r.prompt.split("\n")[0]).sort(), [`GM: New ${tag}`, `GM: Stale ${tag}`]);
  assert.deepEqual(await titleOf(stale.id), { title: `Stale ${tag} Title`, updatedAt: +MIDNIGHT_HOUR });
  assert.deepEqual(await titleOf(untitled.id), { title: `New ${tag} Title`, updatedAt: +MIDNIGHT_HOUR });
  assert.deepEqual(await titleOf(current.id), { title: `Kept ${tag}`, updatedAt: +MIDNIGHT_HOUR - HOUR });
  assert.deepEqual(await titleOf(away.id), { title: null, updatedAt: null });
});

test("a player whose stats are in the same buckets as last time keeps their title without asking the AI (unchanged)", async () => {
  const tag = uniqueTag();
  const player = await gm(
    `Steady ${tag}`,
    { gm_title: `Steady ${tag}`, gm_title_updated_at: msBefore(MIDNIGHT_HOUR, 72 * HOUR) },
    2,
  );
  await setCurrentBasis(player.id);

  const { result: res, requests } = await withFakeAnthropic(titleFromPrompt, () => runJob(MIDNIGHT_HOUR, [player]));

  assert.deepEqual(await res.json(), {
    candidates: 1,
    updated: 0,
    unchanged: 1,
    no_games: 0,
    failed: 0,
    skipped: 0,
    deferred: 0,
  });
  assert.deepEqual(requests, []);
  assert.equal((await titleOf(player.id)).title, `Steady ${tag}`);
});

test("outside the midnight Eastern hour the job does nothing and says why", async () => {
  const tag = uniqueTag();
  const player = await gm(`New ${tag}`, {}, 2);
  const afternoon = new Date("2026-11-20T20:00:00Z"); // 15:00 Eastern

  const { result: res, requests } = await withFakeAnthropic(titleFromPrompt, () => runJob(afternoon, [player]));

  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { skipped: "not midnight Eastern", easternHour: 15 });
  assert.deepEqual(requests, []);
  assert.deepEqual(await titleOf(player.id), { title: null, updatedAt: null });
});

test("at midnight without an Anthropic key the job fails (500) and no title changes", async () => {
  const tag = uniqueTag();
  const player = await gm(`New ${tag}`, {}, 2);

  const res = await withEnv({ ANTHROPIC_API_KEY: undefined }, () => runJob(MIDNIGHT_HOUR, [player]));

  assert.deepEqual(await errorOf(res), { status: 500, error: "ANTHROPIC_API_KEY not set" });
  assert.deepEqual(await titleOf(player.id), { title: null, updatedAt: null });
});
