/**
 * Action: a signed-in player creates a group (POST /api/group, { op: "create",
 * mode, category, size, … }): a Sealed List in one pool or a game of The Cut
 * ("gauntlet"). Playoff Run is played against the CPUs only, so new group
 * Playoff Runs are refused. The host needs the mode open (played into or
 * bought); the players who join don't (tests/api/group/join.test.ts). Runs
 * against the local Supabase stack: real sign-in, real database, the real route.
 */
import { MODE_UNLOCK_GAMES } from "@/domain/progression/modeUnlocks";
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { GAUNTLET_ROUNDS } from "@/domain/pvp/groupGauntlet";
import { POOL_CONDITIONS, getPoolCost } from "@/domain/progression/poolUnlocks";
import { DEFAULT_POOL } from "@/domain/types";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  groupRow,
  groupsHostedBy,
  groupWith,
  guestJoins,
  guestPost,
  manyGroups,
  membersOf,
} from "../../helpers/groupApi";
import { manyMatches } from "../../helpers/matchApi";
import { MAX_WAITING_GAMES } from "@/domain/pvp/pvp";
import { openModes } from "../../helpers/modes";
import { addGames } from "../../helpers/adminCronApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

/** A pool sold for coins that needs no wins: locked for a new player until bought. */
const LOCKED = POOL_CONDITIONS.find((c) => getPoolCost(c.poolId) > 0 && !c.winsRequired && !c.checkWin)!.poolId;

const create = (body: Record<string, unknown>, player: TestPlayer) =>
  POST(post("/api/group", { op: "create", ...body }, player));

/** A new signed-in player with Sealed List, Read the Room and The Cut open (bought). */
async function host(name?: string) {
  const player = await newSignedInPlayer(name);
  await openModes(player.id, "sealed-list", "read-the-room", "group-gauntlet");
  return player;
}

async function displayNameOf(id: string) {
  const { data } = await admin.from("profiles").select("display_name").eq("id", id).single();
  return (data as { display_name: string }).display_name;
}

async function seedOf(id: string) {
  const { data } = await admin.from("group_secrets").select("seed").eq("match_id", id).maybeSingle();
  return (data as { seed: string } | null)?.seed;
}

describe("create", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a player creates a Sealed List: it's waiting, they host it, hold its first seat, and it has a secret seed", async () => {
    const player = await host("Creator GM");
    const res = await create({ mode: "sealed-list", category: DEFAULT_POOL, size: 4 }, player);
    assert.equal(res.status, 200);
    const json = (await res.json()) as { id: string; code: string; hostPlays: boolean };
    assert.equal(json.hostPlays, true);
    const row = await groupRow(json.id);
    const name = await displayNameOf(player.id);
    assert.deepEqual(
      {
        code: row.code,
        category: row.category,
        size: row.size,
        mode: row.mode,
        format: row.format,
        pace: row.pace,
        visibility: row.visibility,
        status: row.status,
        host_id: row.host_id,
        host_name: row.host_name,
        host_plays: row.host_plays,
        custom_deadline: row.custom_deadline,
        state: row.state,
        version: row.version,
      },
      {
        code: json.code,
        category: DEFAULT_POOL,
        size: 4,
        mode: "sealed-list",
        format: "sealed",
        pace: "async",
        visibility: "private",
        status: "waiting",
        host_id: player.id,
        host_name: name,
        host_plays: true,
        custom_deadline: null,
        state: null,
        version: 0,
      },
    );
    assert.deepEqual(
      (await membersOf(json.id)).map((m) => [m.user_id, m.name]),
      [[player.id, name]],
    );
    assert.ok(await seedOf(json.id), "a seed is stored for the draft");
  });

  test("a player creates Read the Room for 3 GMs, its smallest size: one player at a time even when sealed lists are asked for, waiting for players", async () => {
    const player = await host();
    const res = await create({ mode: "read-the-room", category: DEFAULT_POOL, size: 3, format: "sealed" }, player);
    assert.equal(res.status, 200);
    const row = await groupRow(((await res.json()) as { id: string }).id);
    assert.deepEqual([row.mode, row.format, row.size, row.status], ["read-the-room", "rounds", 3, "waiting"]);
  });

  test("Read the Room asked for live is live, one player at a time on the shot clock", async () => {
    const player = await host();
    const res = await create({ mode: "read-the-room", category: DEFAULT_POOL, size: 3, format: "live" }, player);
    assert.equal(res.status, 200);
    const row = await groupRow(((await res.json()) as { id: string }).id);
    assert.deepEqual([row.mode, row.format], ["read-the-room", "live"]);
  });

  test("a host who doesn't play gets no seat, and the smallest size (2) is accepted", async () => {
    const player = await host();
    const res = await create({ mode: "sealed-list", category: DEFAULT_POOL, size: 2, hostPlays: false }, player);
    assert.equal(res.status, 200);
    const { id, hostPlays } = (await res.json()) as { id: string; hostPlays: boolean };
    assert.equal(hostPlays, false);
    const row = await groupRow(id);
    assert.deepEqual([row.host_id, row.host_plays, row.size], [player.id, false, 2]);
    assert.deepEqual(await membersOf(id), []);
  });

  test("a round-by-round public game of The Cut with the longest custom deadline (a week) is stored that way", async () => {
    const player = await host();
    const before = Date.now();
    const res = await create(
      {
        mode: "gauntlet",
        category: DEFAULT_POOL,
        size: 3,
        visibility: "public",
        format: "rounds",
        customDeadlineHours: 168,
      },
      player,
    );
    assert.equal(res.status, 200);
    const row = await groupRow(((await res.json()) as { id: string }).id);
    assert.deepEqual([row.visibility, row.format, row.pace], ["public", "rounds", "async"]);
    const deadline = new Date(row.custom_deadline as string).getTime();
    const week = 168 * 3600_000;
    assert.ok(deadline >= before + week - 1000 && deadline <= Date.now() + week, String(row.custom_deadline));
  });

  test("a game of The Cut with no pool picks a pool for every round, for the largest size (8)", async () => {
    const player = await host();
    const res = await create({ mode: "gauntlet", category: null, size: 8, format: "rounds" }, player);
    assert.equal(res.status, 200);
    const row = await groupRow(((await res.json()) as { id: string }).id);
    const gauntlet = row.gauntlet as {
      rounds: { category: string }[];
      elimination: { round: number; randomPools: boolean };
    };
    assert.deepEqual([row.mode, row.size], ["gauntlet", 8]);
    assert.equal(gauntlet.rounds.length, GAUNTLET_ROUNDS);
    assert.equal(row.category, gauntlet.rounds[0].category, "the group's pool is its first round's");
    assert.deepEqual([gauntlet.elimination.round, gauntlet.elimination.randomPools], [1, true]);
  });

  test("a player who bought a pool can create a group in it", async () => {
    const player = await host();
    await admin
      .from("profiles")
      .update({ purchased_pools: [LOCKED] })
      .eq("id", player.id);
    const res = await create({ mode: "sealed-list", category: LOCKED, size: 2 }, player);
    assert.equal(res.status, 200);
    assert.equal((await groupRow(((await res.json()) as { id: string }).id)).category, LOCKED);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test(`a host with ${MAX_WAITING_GAMES} games waiting for players (lobbies and 1v1s together) can't open another (400)`, async () => {
    const player = await host();
    await manyGroups(player.id, MAX_WAITING_GAMES - 3, "waiting");
    await manyMatches(player.id, 3, "waiting");
    assert.deepEqual(await errorOf(await create({ mode: "sealed-list", category: DEFAULT_POOL, size: 4 }, player)), {
      status: 400,
      error: `You have ${MAX_WAITING_GAMES} games waiting for players. Cancel one to open another.`,
    });
    assert.equal((await groupsHostedBy(player.id)).length, MAX_WAITING_GAMES - 3);
  });

  test("lobbies already under way don't count: a host with many running groups opens another", async () => {
    const player = await host();
    await manyGroups(player.id, MAX_WAITING_GAMES, "active");
    assert.equal((await create({ mode: "sealed-list", category: DEFAULT_POOL, size: 4 }, player)).status, 200);
  });

  for (const [mode, modeId, name, after] of [
    ["sealed-list", "sealed-list", "Sealed List", "The Cut"],
    ["gauntlet", "group-gauntlet", "The Cut", "Standard"],
  ]) {
    test(`${name} when the host hasn't opened it is refused (403), saying how to open it, and no group is created`, async () => {
      const player = await newSignedInPlayer();
      // The other group mode open doesn't open this one.
      await openModes(player.id, modeId === "sealed-list" ? "group-gauntlet" : "sealed-list");
      assert.deepEqual(await errorOf(await create({ mode, category: DEFAULT_POOL, size: 2 }, player)), {
        status: 403,
        error: `${name} is locked: play ${MODE_UNLOCK_GAMES} ${after} games, then unlock it in the Shop.`,
      });
      assert.deepEqual(await groupsHostedBy(player.id), []);
    });
  }

  test("a pool the player hasn't unlocked is refused (403) and no group is created", async () => {
    const player = await host();
    assert.deepEqual(await errorOf(await create({ mode: "sealed-list", category: LOCKED, size: 2 }, player)), {
      status: 403,
      error: "You haven't unlocked that pool yet.",
    });
    assert.deepEqual(await groupsHostedBy(player.id), []);
  });

  test("a pool the host has played and won in from a shared link, but never bought, is still refused (403)", async () => {
    const player = await host();
    // What playing a shared link (/draft?category=<pool>&try=1) to the end leaves behind: saved wins in it, nothing bought.
    await addGames(
      Array.from({ length: 3 }, (_, i) => ({
        user_id: player.id,
        mode: "cpu",
        category: LOCKED,
        user_won: true,
        played_at: `2011-06-0${i + 1}T12:00:00Z`,
      })),
    );
    assert.deepEqual(await errorOf(await create({ mode: "sealed-list", category: LOCKED, size: 2 }, player)), {
      status: 403,
      error: "You haven't unlocked that pool yet.",
    });
    assert.deepEqual(await groupsHostedBy(player.id), []);
  });

  // No group can be stored for a guest (host_id is an account), so the 403 is the whole outcome.
  test("a guest can't create a group (403)", async () => {
    const lobby = await groupWith({ size: 3 });
    const guest = await guestJoins(lobby.id);
    const res = await POST(guestPost({ op: "create", category: DEFAULT_POOL, size: 2 }, guest));
    assert.deepEqual(await errorOf(res), {
      status: 403,
      error: "Guests can't do that. Sign in to create or manage games.",
    });
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("an unknown pool is refused (400) and no group is created", async () => {
    const player = await host();
    for (const category of ["no-such-pool", 5]) {
      assert.deepEqual(
        await errorOf(await create({ mode: "sealed-list", category, size: 2 }, player)),
        { status: 400, error: "Unknown game type." },
        String(category),
      );
    }
    assert.deepEqual(await groupsHostedBy(player.id), []);
  });

  test("a pool id sent as a list, or a name every object has, is refused (400) and no group is created", async () => {
    const player = await host();
    for (const category of [[DEFAULT_POOL], "constructor", "toString"]) {
      assert.deepEqual(
        await errorOf(await create({ mode: "sealed-list", category, size: 2 }, player)),
        { status: 400, error: "Unknown game type." },
        JSON.stringify(category),
      );
    }
    assert.deepEqual(await groupsHostedBy(player.id), []);
  });

  test("a size that isn't a whole number from 2 to 8 is refused (400) and no group is created", async () => {
    const player = await host();
    for (const size of [0, 1, 9, 99, 2.5, "four", null]) {
      const res = await create({ mode: "gauntlet", category: null, size }, player);
      assert.equal((await errorOf(res)).status, 400, `The Cut, size ${size}`);
    }
    for (const size of [1, 9]) {
      const res = await create({ mode: "sealed-list", category: DEFAULT_POOL, size }, player);
      assert.deepEqual(
        await errorOf(res),
        { status: 400, error: "This pool supports 2 to 8 GMs." },
        `Sealed List, ${size}`,
      );
    }
    // Read the Room needs three: with two, the median is just the lower bid.
    for (const size of [2, 9]) {
      assert.deepEqual(
        await errorOf(await create({ mode: "read-the-room", category: DEFAULT_POOL, size }, player)),
        { status: 400, error: "This pool supports 3 to 8 GMs." },
        `Read the Room, ${size}`,
      );
    }
    assert.deepEqual(await groupsHostedBy(player.id), []);
  });

  test("a custom deadline that isn't 1 hour to a week is refused (400) and no group is created", async () => {
    const player = await host();
    for (const customDeadlineHours of ["abc", 1e20, -5, 0.5, 24 * 7 + 1, true, [24]]) {
      const res = await create({ mode: "gauntlet", category: null, size: 2, customDeadlineHours }, player);
      assert.deepEqual(
        await errorOf(res),
        { status: 400, error: "The deadline must be 1 to 168 hours." },
        JSON.stringify(customDeadlineHours),
      );
    }
    assert.deepEqual(await groupsHostedBy(player.id), []);
  });

  test("a host id in the body is ignored, and unknown format and visibility fall back to the defaults", async () => {
    const player = await host();
    const other = await newSignedInPlayer();
    const res = await create(
      {
        mode: "gauntlet",
        category: DEFAULT_POOL,
        size: 2,
        host_id: other.id,
        userId: other.id,
        format: "blitz",
        visibility: "secret",
      },
      player,
    );
    assert.equal(res.status, 200);
    const row = await groupRow(((await res.json()) as { id: string }).id);
    assert.deepEqual([row.host_id, row.mode, row.format, row.visibility], [player.id, "gauntlet", "sealed", "private"]);
    assert.deepEqual(await groupsHostedBy(other.id), []);
  });

  test("a mode other than The Cut, Sealed List, Read the Room or Tag Team (a Playoff Run, an unknown one, none) is refused (400) and no group is created", async () => {
    const player = await host();
    await openModes(player.id, "playoff-run");
    for (const mode of ["playoff-run", "battle-royale", 5, undefined]) {
      assert.deepEqual(
        await errorOf(await create({ mode, category: DEFAULT_POOL, size: 2 }, player)),
        { status: 400, error: "Group games are The Cut, Sealed List, Read the Room and Tag Team." },
        String(mode),
      );
    }
    assert.deepEqual(await groupsHostedBy(player.id), []);
  });
});
