/**
 * Action: a signed-in player opens a head-to-head match (POST /api/match,
 * { op: "create", category?, format?, visibility?, mode?, shotClock?, inviteeId? }).
 * Runs against the local Supabase stack: real sign-in, real database, the real route.
 */
import { MODE_UNLOCK_GAMES } from "@/domain/progression/modeUnlocks";
import { describe, test, before } from "node:test";
import assert from "node:assert/strict";
import { allPoolIds, getPool, isValidPoolId } from "@/domain/players/pools";
import { GAME_MODES, gameMode } from "@/domain/modes/modes";
import { viablePools } from "@/domain/players/randomPool";
import { POOL_CONDITIONS, getPoolCost, isPoolUnlocked } from "@/domain/progression/poolUnlocks";
import { errorOf, newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  OPEN_POOL,
  manyMatches,
  matchRequest,
  matchesHostedBy,
  nameProfile,
  notificationsOf,
  opponentNamed,
  watchRequests,
} from "../../helpers/matchApi";
import { openModes } from "../../helpers/modes";
import { addGames } from "../../helpers/adminCronApi";
import { manyGroups } from "../../helpers/groupApi";
import { MAX_WAITING_GAMES } from "@/domain/pvp/pvp";

const { admin } = useLocalStack();
watchRequests();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/match/route"));
});

/** A pool a brand-new player hasn't unlocked, big enough for any 10-player mode. */
const LOCKED_POOL = allPoolIds().find((id) => !isPoolUnlocked(id, 0, [], []) && getPool(id).length >= 10)!;
/**
 * A pool sold for coins with no wins needed, big enough for a Standard draft: the
 * kind a shared or creator link (/draft?category=<pool>&try=1) lets a player try
 * before they've bought it (violations.md, "Shared pool links open locked pools").
 */
const SHARED_POOL = POOL_CONDITIONS.find(
  (c) => getPoolCost(c.poolId) > 0 && !c.winsRequired && !c.checkWin && getPool(c.poolId).length >= 10,
)!.poolId;
/** A pool too small for Full GM's draft. */
const FULL_GM = gameMode("full-gm");
const TOO_SMALL_FOR_FULL_GM = allPoolIds().find((id) => getPool(id).length < FULL_GM.poolSize)!;

const create = (body: Record<string, unknown>, player?: TestPlayer | null) =>
  POST(matchRequest({ op: "create", ...body }, player));

/** `n` saved Standard games against the CPU, years back (out of any day's or week's counts). */
const standardGames = (userId: string, n: number) =>
  Array.from({ length: n }, (_, i) => ({ user_id: userId, mode: "cpu", played_at: `2011-03-0${i + 1}T12:00:00Z` }));

/** The one match the player hosts (asserting there is exactly one). */
async function onlyMatchOf(player: TestPlayer) {
  const rows = await matchesHostedBy(player.id);
  assert.equal(rows.length, 1, "exactly one match is stored");
  return rows[0];
}

// Every test owns its players and matches, so they run at once.
describe('POST /api/match { op: "create" }', { concurrency: true }, () => {
  // ── Happy path ────────────────────────────────────────────────────────────────

  test("creating a match stores a waiting match hosted by the caller, with its seed, and returns its id and code", async () => {
    const host = await newSignedInPlayer();
    await nameProfile(host.id, "Hosty");
    const res = await create({ category: OPEN_POOL, format: "rounds" }, host);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { id: string; code: string };
    const row = await onlyMatchOf(host);
    assert.deepEqual(
      { id: row.id, code: row.code, ...pick(row, "status", "category", "format", "visibility", "host_name", "mode") },
      {
        id: body.id,
        code: body.code,
        status: "waiting",
        category: OPEN_POOL,
        format: "rounds",
        visibility: "private",
        host_name: "Hosty",
        mode: null,
      },
    );
    assert.equal(row.guest_id, null);
    const { data: secret } = await admin.from("match_secrets").select("seed").eq("match_id", row.id).single();
    assert.equal(typeof secret?.seed, "string", "the match's seed is stored where only the server can read it");
  });

  test("a public live match in another mode keeps its mode, visibility and a shot clock from the allowed list", async () => {
    const host = await newSignedInPlayer();
    await openModes(host.id, "blacktop");
    assert.equal(
      (
        await create(
          { category: OPEN_POOL, format: "live", visibility: "public", mode: "blacktop", shotClock: 12 },
          host,
        )
      ).status,
      200,
    );
    assert.deepEqual(pick(await onlyMatchOf(host), "format", "visibility", "mode", "shot_clock"), {
      format: "live",
      visibility: "public",
      mode: "blacktop",
      shot_clock: 12,
    });
  });

  test("a host who played 5 Standard games and bought Blacktop can open a Blacktop match", async () => {
    const host = await newSignedInPlayer();
    await addGames(standardGames(host.id, MODE_UNLOCK_GAMES));
    await openModes(host.id, "blacktop");
    assert.equal((await create({ category: OPEN_POOL, format: "rounds", mode: "blacktop" }, host)).status, 200);
    assert.equal((await onlyMatchOf(host)).mode, "blacktop");
  });

  test("a challenge to a friend is private, names them as the invitee and notifies them", async () => {
    const host = await newSignedInPlayer();
    await nameProfile(host.id, "Challenger");
    const friend = await opponentNamed("Friend");
    assert.equal(
      (await create({ category: OPEN_POOL, format: "rounds", visibility: "public", inviteeId: friend }, host)).status,
      200,
    );
    const row = await onlyMatchOf(host);
    assert.deepEqual(pick(row, "visibility", "invitee_id"), { visibility: "private", invitee_id: friend });
    assert.deepEqual(await notificationsOf(friend), [
      { type: "challenge", title: "Challenger challenged you", link: `/match/${row.id}` },
    ]);
  });

  test(`a player hosting ${MAX_WAITING_GAMES - 1} games still waiting for players can open one more`, async () => {
    const host = await newSignedInPlayer();
    await manyMatches(host.id, MAX_WAITING_GAMES - 1, "waiting");
    assert.equal((await create({ category: OPEN_POOL, format: "rounds" }, host)).status, 200);
    assert.equal((await matchesHostedBy(host.id)).length, MAX_WAITING_GAMES);
  });

  test("games under way and games the player joined don't count toward the limit", async () => {
    const host = await newSignedInPlayer();
    const other = await newSignedInPlayer();
    await manyMatches(host.id, MAX_WAITING_GAMES, "active");
    await manyMatches(other.id, MAX_WAITING_GAMES, "active");
    await admin.from("matches").update({ guest_id: host.id }).eq("host_id", other.id);
    assert.equal((await create({ category: OPEN_POOL, format: "rounds" }, host)).status, 200);
    assert.equal((await matchesHostedBy(host.id)).filter((m) => m.status === "waiting").length, 1);
  });

  test("finished and cancelled matches don't count toward the open-match limit", async () => {
    const host = await newSignedInPlayer();
    await manyMatches(host.id, 10, "done");
    await manyMatches(host.id, 10, "cancelled");
    assert.equal((await create({ category: OPEN_POOL, format: "rounds" }, host)).status, 200);
    assert.equal((await matchesHostedBy(host.id)).filter((m) => m.status === "waiting").length, 1);
  });

  // ── Sad path: valid request, not allowed ──────────────────────────────────────

  test("a mode the host hasn't opened is refused (403), saying how to open it, and no match is stored", async () => {
    const host = await newSignedInPlayer();
    await openModes(host.id, "mystery"); // another mode open doesn't open this one
    assert.deepEqual(await errorOf(await create({ category: OPEN_POOL, format: "rounds", mode: "blacktop" }, host)), {
      status: 403,
      error: `Blacktop is locked: play ${MODE_UNLOCK_GAMES} Standard games, then unlock it in the Shop.`,
    });
    assert.deepEqual(await matchesHostedBy(host.id), []);
  });

  test("5 Standard games put Blacktop on sale but don't open it: refused (403) until bought, and no match is stored", async () => {
    const host = await newSignedInPlayer();
    await addGames(standardGames(host.id, MODE_UNLOCK_GAMES));
    assert.deepEqual(await errorOf(await create({ category: OPEN_POOL, format: "rounds", mode: "blacktop" }, host)), {
      status: 403,
      error: "Blacktop is locked: unlock it with coins in the Shop.",
    });
    assert.deepEqual(await matchesHostedBy(host.id), []);
  });

  test("a pool the player hasn't unlocked is refused (403) and no match is stored", async () => {
    const host = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await create({ category: LOCKED_POOL, format: "rounds" }, host)), {
      status: 403,
      error: "You haven't unlocked that pool yet.",
    });
    assert.deepEqual(await matchesHostedBy(host.id), []);
  });

  test("a pool the player has played and won in from a shared link, but never bought, is still refused (403)", async () => {
    const host = await newSignedInPlayer();
    // What playing a shared link to the end leaves behind: saved wins in that pool, nothing bought.
    await addGames(
      Array.from({ length: 3 }, (_, i) => ({
        user_id: host.id,
        mode: "cpu",
        category: SHARED_POOL,
        user_won: true,
        played_at: `2011-06-0${i + 1}T12:00:00Z`,
      })),
    );
    assert.deepEqual(await errorOf(await create({ category: SHARED_POOL, format: "rounds" }, host)), {
      status: 403,
      error: "You haven't unlocked that pool yet.",
    });
    assert.deepEqual(await matchesHostedBy(host.id), []);
  });

  test(`a player hosting ${MAX_WAITING_GAMES} waiting games can't open another (400) until one goes`, async () => {
    const host = await newSignedInPlayer();
    await manyMatches(host.id, MAX_WAITING_GAMES, "waiting");
    assert.deepEqual(await errorOf(await create({ category: OPEN_POOL, format: "rounds" }, host)), {
      status: 400,
      error: `You have ${MAX_WAITING_GAMES} games waiting for players. Cancel one to open another.`,
    });
    assert.equal((await matchesHostedBy(host.id)).length, MAX_WAITING_GAMES);
    const [first] = await matchesHostedBy(host.id);
    await admin.from("matches").update({ status: "cancelled" }).eq("id", first.id);
    assert.equal((await create({ category: OPEN_POOL, format: "rounds" }, host)).status, 200);
  });

  test("waiting group lobbies the player hosts count toward the same limit (400)", async () => {
    const host = await newSignedInPlayer();
    await manyMatches(host.id, MAX_WAITING_GAMES - 4, "waiting");
    await manyGroups(host.id, 4, "waiting");
    assert.equal((await errorOf(await create({ category: OPEN_POOL, format: "rounds" }, host))).status, 400);
    assert.equal((await matchesHostedBy(host.id)).length, MAX_WAITING_GAMES - 4);
  });

  test("a sealed-list match in a round-by-round-only mode is refused (400)", async () => {
    const host = await newSignedInPlayer();
    const { status, error } = await errorOf(
      await create({ category: OPEN_POOL, mode: "mystery", format: "sealed" }, host),
    );
    assert.equal(status, 400);
    assert.match(error, /round by round/);
    assert.deepEqual(await matchesHostedBy(host.id), []);
  });

  test("a signed-out visitor can't create a match (401)", async () => {
    assert.equal((await errorOf(await create({ category: OPEN_POOL }, null))).status, 401);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("an unknown pool is refused (400) before anything is stored", async () => {
    const host = await newSignedInPlayer();
    for (const category of ["no-such-pool", 5]) {
      assert.deepEqual(
        await errorOf(await create({ category, format: "rounds" }, host)),
        {
          status: 400,
          error: "Unknown pool.",
        },
        String(category),
      );
    }
    assert.deepEqual(await matchesHostedBy(host.id), []);
  });

  test("a pool too small for the mode is refused (400)", async () => {
    const host = await newSignedInPlayer();
    const { status, error } = await errorOf(
      await create({ category: TOO_SMALL_FOR_FULL_GM, mode: "full-gm", format: "rounds" }, host),
    );
    assert.equal(status, 400);
    assert.match(error, /too small/);
    assert.deepEqual(await matchesHostedBy(host.id), []);
  });

  test("an unknown format and visibility fall back to a private sealed match", async () => {
    const host = await newSignedInPlayer();
    assert.equal((await create({ category: OPEN_POOL, format: "blitz", visibility: "everyone" }, host)).status, 200);
    assert.deepEqual(pick(await onlyMatchOf(host), "format", "visibility"), {
      format: "sealed",
      visibility: "private",
    });
  });

  test("a live match with a shot clock that isn't on the list gets the default clock (none stored)", async () => {
    const host = await newSignedInPlayer();
    assert.equal((await create({ category: OPEN_POOL, format: "live", shotClock: 99 }, host)).status, 200);
    assert.deepEqual(pick(await onlyMatchOf(host), "format", "shot_clock"), { format: "live", shot_clock: null });
  });

  test("challenging yourself is ignored: the match has no invitee and nobody is notified", async () => {
    const host = await newSignedInPlayer();
    assert.equal((await create({ category: OPEN_POOL, format: "rounds", inviteeId: host.id }, host)).status, 200);
    assert.equal((await onlyMatchOf(host)).invitee_id, null);
    assert.deepEqual(await notificationsOf(host.id), []);
  });

  test("a host id in the body is ignored: the caller hosts the match", async () => {
    const host = await newSignedInPlayer();
    const someoneElse = await opponentNamed("Someone");
    assert.equal(
      (await create({ category: OPEN_POOL, format: "rounds", host_id: someoneElse, userId: someoneElse }, host)).status,
      200,
    );
    assert.equal((await onlyMatchOf(host)).host_id, host.id);
    assert.deepEqual(await matchesHostedBy(someoneElse), []);
  });
});

// Outside the concurrent block: it fixes Math.random's next draw, which no other test may take.
test("with no pool given, a public (Online) match gets a random pool from every pool big enough for its mode", async (t) => {
  const host = await newSignedInPlayer();
  await openModes(host.id, "full-gm");
  // A draw that, among every pool big enough for the smallest mode, lands on one too small for Full GM:
  // a server that drew from the wrong list would pick it.
  const anySize = viablePools(Math.min(...GAME_MODES.map((m) => m.poolSize)));
  const smallAt = anySize.findIndex((id) => getPool(id).length < FULL_GM.poolSize);
  assert.ok(smallAt >= 0, "some pool is too small for Full GM");
  const realRandom = Math.random;
  let draws = 0;
  t.mock.method(Math, "random", () => (draws++ === 0 ? (smallAt + 0.5) / anySize.length : realRandom()));
  assert.equal((await create({ mode: "full-gm", format: "rounds", visibility: "public" }, host)).status, 200);
  t.mock.restoreAll();
  const { category } = await onlyMatchOf(host);
  assert.ok(isValidPoolId(category), category);
  assert.ok(getPool(category).length >= FULL_GM.poolSize, `${category} has room for Full GM`);
});

// Outside the concurrent block too: it fixes Math.random's draws.
test("with no pool given, a friend's match gets a random pool the host can play, never a locked one", async (t) => {
  const host = await newSignedInPlayer();
  const friend = await newSignedInPlayer();
  // A brand-new player can play only the free pools; every draw aims at a locked one.
  const all = viablePools(gameMode("standard").poolSize);
  const lockedAt = all.findIndex((id) => !isPoolUnlocked(id, 0, [], []));
  assert.ok(lockedAt >= 0, "some pool is locked for a new player");
  t.mock.method(Math, "random", () => (lockedAt + 0.5) / all.length);
  const res = await create({ mode: "standard", format: "rounds", visibility: "private", inviteeId: friend.id }, host);
  t.mock.restoreAll();
  assert.equal(res.status, 200);
  const { category } = await onlyMatchOf(host);
  assert.ok(isPoolUnlocked(category, 0, [], []), `${category} is one the host can play`);
});

function pick<T extends object, K extends keyof T>(row: T, ...keys: K[]): Pick<T, K> {
  return Object.fromEntries(keys.map((k) => [k, row[k]])) as Pick<T, K>;
}
