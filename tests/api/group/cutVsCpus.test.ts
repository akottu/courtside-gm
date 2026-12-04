/**
 * Action: a player starts a game of The Cut against the CPUs (POST /api/group,
 * { op: "cut_vs_cpus", category? }): them plus one CPU GM at each level,
 * Rookie to Legend, started at once, the CPUs playing each round as it opens.
 * The player needs The Cut open (played into or bought).
 * Runs against the local Supabase stack: real sign-in, real database, the
 * real route.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { CPU_TIER_IDS } from "@/domain/cpu/cpu";
import { getPoolCost, POOL_CONDITIONS } from "@/domain/progression/poolUnlocks";
import type { GauntletState } from "@/domain/pvp/groupGauntlet";
import { DEFAULT_POOL } from "@/domain/types";
import { MAX_WAITING_GAMES } from "@/domain/pvp/pvp";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  cutRoundsOf,
  groupRow,
  groupsHostedBy,
  groupWith,
  guestJoins,
  manyGroups,
  guestPost,
  membersOf,
} from "../../helpers/groupApi";
import { openModes } from "../../helpers/modes";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const cutVsCpus = (body: Record<string, unknown>, player: TestPlayer | null) =>
  POST(post("/api/group", { op: "cut_vs_cpus", ...body }, player));

/** A pool sold for coins that needs no wins: locked for a new player until bought (as create.test.ts uses). */
const LOCKED = POOL_CONDITIONS.find((c) => getPoolCost(c.poolId) > 0 && !c.winsRequired && !c.checkWin)!.poolId;

/** A new signed-in player with The Cut open (bought). */
async function cutPlayer(name?: string) {
  const player = await newSignedInPlayer(name);
  await openModes(player.id, "group-gauntlet");
  return player;
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

describe("cut_vs_cpus", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a player starts The Cut against one CPU per level: it's running, the CPUs have played round 1, the player hasn't", async () => {
    const player = await cutPlayer("Solo");
    const res = await cutVsCpus({}, player);
    assert.equal(res.status, 200);
    const { id } = (await res.json()) as { id: string };
    const row = await groupRow(id);
    assert.deepEqual(
      [row.host_id, row.mode, row.format, row.visibility, row.status, row.size],
      [player.id, "gauntlet", "rounds", "private", "active", CPU_TIER_IDS.length + 1],
    );
    const members = await membersOf(id);
    assert.equal(members[0].user_id, player.id);
    assert.deepEqual(
      members.slice(1).map((m) => [m.user_id.replace(new RegExp(`-${UUID}$`), ""), m.cpu]),
      CPU_TIER_IDS.map((tier) => [`cpu-${tier}`, true]),
      "one CPU per level, Rookie to Legend",
    );
    const g = row.gauntlet as GauntletState;
    assert.deepEqual(g.elimination!.results, [], "round 1 waits for the player");
    assert.deepEqual(
      g.players.map((p) => p.log.map((l) => l.round)),
      [[], ...CPU_TIER_IDS.map(() => [1])],
    );
    assert.deepEqual(
      (await cutRoundsOf(id)).map((r) => r.user_id).sort(),
      members
        .slice(1)
        .map((m) => m.user_id)
        .sort(),
      "each CPU's round-1 draft is kept",
    );
  });

  test("with a pool chosen, every round is drafted from that pool", async () => {
    const player = await cutPlayer();
    const res = await cutVsCpus({ category: DEFAULT_POOL }, player);
    assert.equal(res.status, 200);
    const g = (await groupRow(((await res.json()) as { id: string }).id)).gauntlet as GauntletState;
    assert.deepEqual(new Set(g.rounds.map((r) => r.category)), new Set([DEFAULT_POOL]));
  });

  test(`a player hosting ${MAX_WAITING_GAMES} waiting games can still play the CPUs: that game never waits`, async () => {
    const player = await cutPlayer();
    await manyGroups(player.id, MAX_WAITING_GAMES, "waiting");
    const res = await cutVsCpus({}, player);
    assert.equal(res.status, 200);
    assert.equal((await groupRow(((await res.json()) as { id: string }).id)).status, "active");
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a player who hasn't opened The Cut is refused (403), saying how to open it, and no game is made", async () => {
    const player = await newSignedInPlayer();
    await openModes(player.id, "playoff-run"); // the mode before it, open, isn't enough
    assert.deepEqual(await errorOf(await cutVsCpus({}, player)), {
      status: 403,
      error: "The Cut is locked: play Playoff Run to unlock it, or buy it on your profile's Modes tab.",
    });
    assert.deepEqual(await groupsHostedBy(player.id), []);
  });

  test("a pool the player hasn't unlocked is refused (403) and no game is made", async () => {
    const player = await cutPlayer();
    assert.deepEqual(await errorOf(await cutVsCpus({ category: LOCKED }, player)), {
      status: 403,
      error: "You haven't unlocked that pool yet.",
    });
    assert.deepEqual(await groupsHostedBy(player.id), []);
  });

  test(
    "a guest can't start The Cut against the CPUs (403)",
    { todo: "violations.md: a guest starting The Cut against the CPUs gets a 500 with the database's error" },
    async () => {
      const lobby = await groupWith({ size: 4 });
      const guest = await guestJoins(lobby.id);
      assert.deepEqual(await errorOf(await POST(guestPost({ op: "cut_vs_cpus" }, guest))), {
        status: 403,
        error: "Guests can't do that. Sign in to create or manage games.",
      });
    },
  );

  test("a signed-out visitor can't start one (401)", async () => {
    assert.equal((await errorOf(await cutVsCpus({}, null))).status, 401);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a pool that doesn't exist is refused (400) and no game is made", async () => {
    const player = await cutPlayer();
    for (const category of ["no-such-pool", 5, true, { id: DEFAULT_POOL }]) {
      assert.deepEqual(
        await errorOf(await cutVsCpus({ category }, player)),
        { status: 400, error: "Unknown game type." },
        JSON.stringify(category),
      );
    }
    assert.deepEqual(await groupsHostedBy(player.id), []);
  });

  test(
    "a pool id sent as a list is refused (400) and no game is made",
    { todo: 'violations.md: a pool id sent as a one-item list is accepted and stored as the text ["modern-day"]' },
    async () => {
      const player = await cutPlayer();
      assert.deepEqual(await errorOf(await cutVsCpus({ category: [DEFAULT_POOL] }, player)), {
        status: 400,
        error: "Unknown game type.",
      });
      assert.deepEqual(await groupsHostedBy(player.id), []);
    },
  );
});
