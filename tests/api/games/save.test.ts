/**
 * Action: a signed-in player's finished game against the CPU is saved
 * (POST /api/games, the game's columns). The server saves it as the caller,
 * refuses a mode they haven't opened (as the mode's page does), and keeps the
 * rating columns for itself. Runs against the local Supabase stack: real
 * sign-in, real database, the real route.
 *
 * The Mode of the Week opens its mode to everyone, so the locked mode these
 * tests use is one the week isn't on today (read with the real clock).
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { FAMILY_POOLS } from "@/domain/players/families";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { currentModeWeekDay } from "@/domain/progression/modeOfTheWeek";
import { getPoolCondition, isPoolUnlocked, poolDisplayInfo } from "@/domain/progression/poolUnlocks";
import { currentChallenge } from "@/domain/progression/weeklyChallenge";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { openModes } from "../../helpers/modes";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/games/route"));
});

const save = (body: unknown, player?: TestPlayer | null) => POST(post("/api/games", body, player));

/** A finished game as the results screen sends it. */
const game = (over: Record<string, unknown> = {}) => ({
  mode: "cpu",
  category: "modern-day",
  user_roster: [{ player_id: 1, name: "A Player", rating: 90 }],
  cpu_roster: [{ player_id: 2, name: "B Player", rating: 85 }],
  user_avg_rating: 88.5,
  cpu_avg_rating: 84.25,
  series_result: "4-2",
  user_won: true,
  draft_history: [],
  series_log: [],
  ...over,
});

/** Today's (and the last 12 hours') Mode of the Week modes: open to everyone, so not locked for anyone. */
const weekModes = new Set(
  [new Date(), new Date(Date.now() - 12 * 3_600_000)].map((t) => currentModeWeekDay(t).mode as string),
);
/** A mode a new account hasn't opened and the Mode of the Week isn't on. */
const LOCKED = ["downhill", "second-price", "xfactor"].find((m) => !weekModes.has(m))!;

/** Pools everyone plays today (or played in the last 12 hours): the daily, the weekly challenge, the Mode of the Week. */
const openToday = new Set(
  [new Date(), new Date(Date.now() - 12 * 3_600_000)].flatMap((t) => [
    dailyTheme(t).theme.id,
    currentChallenge(t).category as string,
    currentModeWeekDay(t).pool,
  ]),
);
/** A pool a new account can buy but doesn't own, that no one plays for free today. */
const LOCKED_POOL = ["fan-favorites", "highlight-reel", "clutch", "trash-talkers", "athletic-freaks"].find(
  (id) => !openToday.has(id) && getPoolCondition(id)?.cost && !getPoolCondition(id)?.winsRequired,
)!;

/** Gives a player pools as if bought. */
async function buyPools(userId: string, pools: string[]): Promise<void> {
  const { error } = await useLocalStack().admin.from("profiles").update({ purchased_pools: pools }).eq("id", userId);
  if (error) throw new Error(`buyPools: ${error.message}`);
}

/** A "beat my lineup" challenge by `creatorId` in `pool`: its id. */
async function challengeIn(creatorId: string, pool: string): Promise<string> {
  const { data, error } = await useLocalStack()
    .admin.from("challenges")
    .insert({
      creator_id: creatorId,
      creator_name: "Test GM",
      category: pool,
      pool: [],
      creator_roster: [],
      creator_series: {},
      creator_team_rating: 80,
    })
    .select("id")
    .single();
  if (error || !data) throw new Error(`challengeIn: ${error?.message ?? "no row"}`);
  return data.id as string;
}

type Stored = {
  user_id: string;
  mode: string;
  category: string;
  series_result: string;
  user_won: boolean;
  start_budget: number | null;
  cpu_tier: string | null;
  cpu_rating: number | null;
  rating_change: number | null;
  rating_after: number | null;
};

/** Ending state: every game stored for the player. */
async function gamesOf(userId: string): Promise<Stored[]> {
  const { data, error } = await useLocalStack()
    .admin.from("games")
    .select(
      "user_id, mode, category, series_result, user_won, start_budget, cpu_tier, cpu_rating, rating_change, rating_after",
    )
    .eq("user_id", userId);
  if (error) throw new Error(`gamesOf: ${error.message}`);
  return data as Stored[];
}

describe("POST /api/games", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a Standard game is saved as the caller, with the id returned", async () => {
    const me = await newSignedInPlayer();
    const res = await save(game({ start_budget: 120 }), me);
    assert.equal(res.status, 200);
    const { id } = (await res.json()) as { id: string };
    assert.match(id, /^[0-9a-f-]{36}$/);
    assert.deepEqual(await gamesOf(me.id), [
      {
        user_id: me.id,
        mode: "cpu",
        category: "modern-day",
        series_result: "4-2",
        user_won: true,
        start_budget: 120,
        cpu_tier: null,
        cpu_rating: null,
        rating_change: null,
        rating_after: null,
      },
    ]);
  });

  test("a game in a mode the player has opened is saved", async () => {
    const me = await newSignedInPlayer();
    await openModes(me.id, LOCKED);
    assert.equal((await save(game({ mode: LOCKED }), me)).status, 200);
    assert.deepEqual(
      (await gamesOf(me.id)).map((g) => g.mode),
      [LOCKED],
    );
  });

  test("today's Mode of the Week is saved for a player who hasn't opened it", async () => {
    const me = await newSignedInPlayer();
    const mode = currentModeWeekDay(new Date()).mode as string;
    const saved = mode === "standard" ? "cpu" : mode;
    assert.equal((await save(game({ mode: saved }), me)).status, 200);
    assert.deepEqual(
      (await gamesOf(me.id)).map((g) => g.mode),
      [saved],
    );
  });

  test("Package Deal on a family pool is saved for a player who hasn't opened it", async () => {
    const me = await newSignedInPlayer();
    const family = Array.from(FAMILY_POOLS)[0];
    assert.equal((await save(game({ mode: "package-deal", category: family }), me)).status, 200);
    assert.deepEqual(
      (await gamesOf(me.id)).map((g) => [g.mode, g.category]),
      [["package-deal", family]],
    );
  });

  test("a game in a pool the player bought is saved", async () => {
    const me = await newSignedInPlayer();
    await buyPools(me.id, [LOCKED_POOL]);
    assert.equal((await save(game({ category: LOCKED_POOL }), me)).status, 200);
    assert.deepEqual(
      (await gamesOf(me.id)).map((g) => g.category),
      [LOCKED_POOL],
    );
  });

  test(
    "today's daily draft is saved in its pool for a player who doesn't own it",
    { skip: isPoolUnlocked(dailyTheme(new Date()).theme.id, 0) && "today's daily pool is open to new accounts anyway" },
    async () => {
      const me = await newSignedInPlayer();
      const daily = dailyTheme(new Date()).theme.id;
      assert.equal((await save(game({ category: daily }), me)).status, 200);
      assert.deepEqual(
        (await gamesOf(me.id)).map((g) => g.category),
        [daily],
      );
    },
  );

  test("someone else's beat-my-lineup challenge is saved in its pool for a player who doesn't own it", async () => {
    const [me, friend] = [await newSignedInPlayer(), await newSignedInPlayer()];
    const lineup = await challengeIn(friend.id, LOCKED_POOL);
    assert.equal((await save(game({ category: LOCKED_POOL, lineup_challenge: lineup }), me)).status, 200);
    assert.deepEqual(
      (await gamesOf(me.id)).map((g) => g.category),
      [LOCKED_POOL],
    );
  });

  test("a Standard game from a shared pool link is saved in a pool the player doesn't own, and the flag isn't stored", async () => {
    const me = await newSignedInPlayer();
    assert.equal((await save(game({ category: LOCKED_POOL, from_link: true }), me)).status, 200);
    assert.deepEqual(
      (await gamesOf(me.id)).map((g) => [g.mode, g.category]),
      [["cpu", LOCKED_POOL]],
    );
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a game in a pool the player doesn't own is refused (403) and nothing is saved", async () => {
    const me = await newSignedInPlayer();
    // A challenge of their own in it doesn't open it, nor someone else's that the game doesn't name:
    // only the lineup it was played against does.
    const own = await challengeIn(me.id, LOCKED_POOL);
    await challengeIn((await newSignedInPlayer()).id, LOCKED_POOL);
    for (const over of [{}, { lineup_challenge: own }, { lineup_challenge: "not-a-challenge" }]) {
      assert.deepEqual(await errorOf(await save(game({ category: LOCKED_POOL, ...over }), me)), {
        status: 403,
        error: `${poolDisplayInfo(LOCKED_POOL).name} is locked: unlock it in the Shop to play it.`,
      });
    }
    assert.deepEqual(await gamesOf(me.id), []);
  });

  test("the shared-link flag doesn't let another mode into a pool the player doesn't own", async () => {
    const me = await newSignedInPlayer();
    await openModes(me.id, LOCKED);
    const res = await save(game({ mode: LOCKED, category: LOCKED_POOL, from_link: true }), me);
    assert.equal(res.status, 403);
    assert.deepEqual(await gamesOf(me.id), []);
  });

  test("the rating columns and another player's id are the server's: ignored, the game is saved unrated as the caller", async () => {
    const [me, someoneElse] = [await newSignedInPlayer(), await newSignedInPlayer()];
    const body = game({
      user_id: someoneElse.id,
      cpu_tier: "legend",
      cpu_rating: 1800,
      rating_change: 400,
      rating_after: 1400,
    });
    assert.equal((await save(body, me)).status, 200);
    const [stored] = await gamesOf(me.id);
    assert.deepEqual(
      [stored.user_id, stored.cpu_tier, stored.cpu_rating, stored.rating_change, stored.rating_after],
      [me.id, null, null, null, null],
    );
    assert.deepEqual(await gamesOf(someoneElse.id), []);
  });

  test("a game resigned during the draft is saved as a loss, marked resigned", async () => {
    const me = await newSignedInPlayer();
    const res = await save(game({ user_won: false, series_result: "4-0", resigned: true }), me);
    assert.equal(res.status, 200);
    const { id } = (await res.json()) as { id: string };
    const { data, error } = await useLocalStack()
      .admin.from("games")
      .select("user_won, series_result, resigned")
      .eq("id", id)
      .single();
    assert.equal(error, null);
    assert.deepEqual(data, { user_won: false, series_result: "4-0", resigned: true });
  });

  test("a signed-out visitor can't save a game (401)", async () => {
    assert.equal((await errorOf(await save(game(), null))).status, 401);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a head-to-head mode, an unknown mode or pool, or a malformed result is refused (400) and nothing is saved", async () => {
    const me = await newSignedInPlayer();
    const bad: [Record<string, unknown>, string][] = [
      [{ mode: "pvp_live" }, "Unknown mode."],
      [{ mode: "no-such-mode" }, "Unknown mode."],
      [{ mode: 7 }, "Unknown mode."],
      [{ category: "no-such-pool" }, "Unknown pool."],
      [{ series_result: "four-two" }, "Bad series result."],
      [{ user_won: "yes" }, "Bad result."],
      [{ user_roster: "five guys" }, "Bad roster."],
      [{ user_avg_rating: "88" }, "Bad rating."],
      [{ cpu_avg_rating: Number.NaN }, "Bad rating."],
      [{ series_log: {} }, "Bad game log."],
      [{ recap_source: "me" }, "Bad game."],
      [{ start_budget: 2.5 }, "Bad game."],
      // Only a loss can be resigned, and resigned is only ever true.
      [{ resigned: true }, "Bad game."],
      [{ user_won: false, resigned: "yes" }, "Bad game."],
    ];
    for (const [over, message] of bad) {
      assert.deepEqual(
        await errorOf(await save(game(over), me)),
        { status: 400, error: message },
        JSON.stringify(over),
      );
    }
    for (const body of [null, [], "a game"]) {
      assert.deepEqual(await errorOf(await save(body, me)), { status: 400, error: "Bad game." }, JSON.stringify(body));
    }
    assert.deepEqual(await gamesOf(me.id), []);
  });
});
