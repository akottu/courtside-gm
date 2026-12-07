/**
 * Action: a player starts Read the Room against the CPUs (POST /api/group,
 * { op: "sealed_vs_cpus", mode: "read-the-room" }): them plus one CPU GM at
 * each level, one player at a time, the middle bid winning each player. The
 * CPUs bid the moment the player's bid is in, so each player is settled at
 * once. The player needs Read the Room open. Runs against the local Supabase
 * stack.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { CPU_TIER_IDS } from "@/domain/cpu/cpu";
import { groupOwing, groupPlacementOptions, groupToPlace, type GroupState } from "@/domain/pvp/groupDraft";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { groupRow, groupsHostedBy, listsOf } from "../../helpers/groupApi";
import { openModes } from "../../helpers/modes";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const roomVsCpus = (body: Record<string, unknown>, player: TestPlayer | null) =>
  POST(post("/api/group", { op: "sealed_vs_cpus", mode: "read-the-room", ...body }, player));

async function roomPlayer() {
  const player = await newSignedInPlayer();
  await openModes(player.id, "read-the-room");
  return player;
}

/** The player bids $2 on every player that comes up (placing anyone they win) until the game is over. */
async function playThrough(id: string, player: TestPlayer) {
  for (let guard = 0; guard < 200; guard++) {
    const row = await groupRow(id);
    if (row.status !== "active") return row;
    const state = row.state as GroupState;
    const seat = state.seats.findIndex((s) => s.userId === player.id);
    const toPlace = groupToPlace(state, seat);
    const res = toPlace
      ? await POST(post("/api/group", { op: "place", id, slot: groupPlacementOptions(state, seat)[0] }, player))
      : groupOwing(state).includes(seat)
        ? await POST(post("/api/group", { op: "bid", id, passed: false, amount: 2 }, player))
        : null;
    if (!res) throw new Error(`nothing for the player to do, and the game is still ${row.status}`);
    assert.equal(res.status, 200, await res.clone().text());
  }
  throw new Error("the game never finished");
}

describe("sealed_vs_cpus, Read the Room", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a player starts Read the Room against one CPU per level: a middle-bid draft, one player at a time, no lists", async () => {
    const player = await roomPlayer();
    const res = await roomVsCpus({}, player);
    assert.equal(res.status, 200);
    const { id } = (await res.json()) as { id: string };
    const row = await groupRow(id);
    const state = row.state as GroupState;
    assert.deepEqual(
      [row.mode, row.format, row.status, row.size, state.rule, state.history.length],
      ["read-the-room", "rounds", "active", CPU_TIER_IDS.length + 1, "median", 0],
    );
    assert.deepEqual(await listsOf(id), [], "nobody hands in a list");
  });

  test("the player's bid settles the player up at once: everyone's bid is stored and the middle one won", async () => {
    const player = await roomPlayer();
    const { id } = (await (await roomVsCpus({}, player)).json()) as { id: string };
    assert.equal((await POST(post("/api/group", { op: "bid", id, passed: false, amount: 3 }, player))).status, 200);
    const h = ((await groupRow(id)).state as GroupState).history[0];
    assert.equal(h.bids.length, CPU_TIER_IDS.length + 1, "a bid or pass from every GM");
    const live = h.bids.filter((b) => !b.passed).map((b) => b.amount);
    if (h.how === "bid") {
      const sorted = [...live].sort((a, b) => a - b);
      assert.equal(h.amountPaid, sorted[Math.floor((sorted.length - 1) / 2)], "the middle bid won");
    } else assert.ok(["priority", "requeued"].includes(h.how), h.how);
  });

  test("bidding every player through plays it out, and the player's Read the Room rating moves", async () => {
    const player = await roomPlayer();
    const { id } = (await (await roomVsCpus({}, player)).json()) as { id: string };
    const row = await playThrough(id, player);
    assert.equal(row.status, "done");
    const { admin } = useLocalStack();
    const { data } = await admin.from("ratings").select("format").eq("user_id", player.id);
    assert.deepEqual(
      (data ?? []).map((r) => r.format),
      ["read-the-room"],
    );
  });

  // ── Sad path ────────────────────────────────────────────────────────────────

  test("a player who has Sealed List open but not Read the Room is refused, and nothing is made", async () => {
    const player = await newSignedInPlayer();
    await openModes(player.id, "sealed-list");
    assert.equal((await errorOf(await roomVsCpus({}, player))).status, 403);
    assert.deepEqual(await groupsHostedBy(player.id), []);
  });

  test("a sealed list can't be handed in for it (400): it's one player at a time", async () => {
    const player = await roomPlayer();
    const { id } = (await (await roomVsCpus({}, player)).json()) as { id: string };
    const pool = ((await groupRow(id)).state as GroupState).pool;
    const bids = pool.map((p) => ({ player_id: p.id, passed: false, amount: 1 }));
    assert.equal((await errorOf(await POST(post("/api/group", { op: "list", id, bids }, player)))).status, 400);
    assert.equal(((await groupRow(id)).state as GroupState).history.length, 0);
  });

  // ── Invalid ─────────────────────────────────────────────────────────────────

  test("a mode that isn't a sealed group game is refused (400)", async () => {
    const player = await roomPlayer();
    for (const mode of ["gauntlet", "playoff-run", "steal", 7]) {
      assert.deepEqual(
        await errorOf(await roomVsCpus({ mode }, player)),
        { status: 400, error: "Unknown group mode." },
        String(mode),
      );
    }
    assert.deepEqual(await groupsHostedBy(player.id), []);
  });
});
