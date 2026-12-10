/**
 * Action: a player starts a Sealed List against the CPUs (POST /api/group,
 * { op: "sealed_vs_cpus", category? }): them plus one CPU GM at each level,
 * Rookie to Legend, started at once with the CPUs' lists already in, so it
 * plays out as soon as the player's list is in. The player needs Sealed List
 * open. Runs against the local Supabase stack.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { CPU_TIER_IDS } from "@/domain/cpu/cpu";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { groupRow, groupsHostedBy, listsOf, membersOf, placesOf } from "../../helpers/groupApi";
import { openModes } from "../../helpers/modes";
import { groupPlaceCoins } from "@/domain/progression/coins";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const sealedVsCpus = (body: Record<string, unknown>, player: TestPlayer | null) =>
  POST(post("/api/group", { op: "sealed_vs_cpus", ...body }, player));

async function sealedPlayer() {
  const player = await newSignedInPlayer();
  await openModes(player.id, "sealed-list");
  return player;
}

describe("sealed_vs_cpus", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a player starts a Sealed List against one CPU per level: running, every CPU's list in, theirs not", async () => {
    const player = await sealedPlayer();
    const res = await sealedVsCpus({}, player);
    assert.equal(res.status, 200);
    const { id } = (await res.json()) as { id: string };
    const row = await groupRow(id);
    assert.deepEqual(
      [row.host_id, row.mode, row.format, row.visibility, row.status, row.size],
      [player.id, "sealed-list", "sealed", "private", "active", CPU_TIER_IDS.length + 1],
    );
    const members = await membersOf(id);
    assert.equal(members.filter((m) => m.cpu).length, CPU_TIER_IDS.length);
    const lists = await listsOf(id);
    assert.equal(lists.length, CPU_TIER_IDS.length, "the CPUs' lists are in");
    assert.ok(!lists.some((l) => l.user_id === player.id));
  });

  test("once the player's list is in it plays out, and their Sealed List rating moves against the CPU GMs", async () => {
    const player = await sealedPlayer();
    const { id } = (await (await sealedVsCpus({}, player)).json()) as { id: string };
    const pool = ((await groupRow(id)).state as { pool: { id: number }[] }).pool;
    const bids = pool.map((p) => ({ player_id: p.id, passed: false, amount: 1 }));
    const res = await POST(post("/api/group", { op: "list", id, bids }, player));
    assert.equal(res.status, 200);
    assert.equal((await groupRow(id)).status, "done");
    const { admin } = useLocalStack();
    const { data } = await admin.from("ratings").select("format, wins, losses").eq("user_id", player.id);
    assert.deepEqual(
      (data ?? []).map((r) => [r.format, (r.wins as number) + (r.losses as number)]),
      [["sealed-list", 1]],
    );
  });

  // ── Sad path ────────────────────────────────────────────────────────────────

  test("when it plays out the player is paid for their place once, recorded in the coin ledger", async () => {
    const player = await sealedPlayer();
    const { admin } = useLocalStack();
    const coins = async () =>
      ((await admin.from("profiles").select("coins").eq("id", player.id).single()).data?.coins as number) ?? 0;
    const before = await coins();
    const { id } = (await (await sealedVsCpus({}, player)).json()) as { id: string };
    const pool = ((await groupRow(id)).state as { pool: { id: number }[] }).pool;
    const bids = pool.map((p) => ({ player_id: p.id, passed: false, amount: 1 }));
    assert.equal((await POST(post("/api/group", { op: "list", id, bids }, player))).status, 200);
    // Paid by place in the field (CPU seats count: they're GMs to beat).
    const places = await placesOf(id);
    const paid = groupPlaceCoins(places[player.id] as number, Object.keys(places).length);
    assert.equal(await coins(), before + paid);
    const { data: ledger } = await admin.from("coin_awards").select("source, ref, amount").eq("user_id", player.id);
    assert.deepEqual(ledger, [{ source: "group", ref: id, amount: paid }]);
  });

  test("a player who hasn't opened Sealed List is refused and nothing is made", async () => {
    const player = await newSignedInPlayer();
    assert.equal((await errorOf(await sealedVsCpus({}, player))).status, 403);
    assert.deepEqual(await groupsHostedBy(player.id), []);
  });

  // ── Invalid ─────────────────────────────────────────────────────────────────

  test("signed out is refused, and so is a pool that doesn't exist", async () => {
    assert.equal((await errorOf(await sealedVsCpus({}, null))).status, 401);
    const player = await sealedPlayer();
    assert.equal((await errorOf(await sealedVsCpus({ category: "no-such-pool" }, player))).status, 400);
    assert.deepEqual(await groupsHostedBy(player.id), []);
  });
});
