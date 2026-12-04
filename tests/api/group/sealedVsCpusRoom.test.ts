/**
 * Action: a player starts Read the Room against the CPUs (POST /api/group,
 * { op: "sealed_vs_cpus", mode: "read-the-room" }): them plus one CPU GM at
 * each level, sealed lists with the CPUs' already in, and the median bid
 * winning each player. The player needs Read the Room open. Runs against the
 * local Supabase stack.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { CPU_TIER_IDS } from "@/domain/cpu/cpu";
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

describe("sealed_vs_cpus, Read the Room", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a player starts Read the Room against one CPU per level: a median draft, every CPU's list in", async () => {
    const player = await roomPlayer();
    const res = await roomVsCpus({}, player);
    assert.equal(res.status, 200);
    const { id } = (await res.json()) as { id: string };
    const row = await groupRow(id);
    assert.deepEqual(
      [row.mode, row.format, row.status, row.size, (row.state as { rule?: string }).rule],
      ["read-the-room", "sealed", "active", CPU_TIER_IDS.length + 1, "median"],
    );
    assert.equal((await listsOf(id)).length, CPU_TIER_IDS.length, "the CPUs' lists are in");
  });

  test("once the player's list is in it plays out, and their Read the Room rating moves", async () => {
    const player = await roomPlayer();
    const { id } = (await (await roomVsCpus({}, player)).json()) as { id: string };
    const pool = ((await groupRow(id)).state as { pool: { id: number }[] }).pool;
    const bids = pool.map((p) => ({ player_id: p.id, passed: false, amount: 2 }));
    assert.equal((await POST(post("/api/group", { op: "list", id, bids }, player))).status, 200);
    assert.equal((await groupRow(id)).status, "done");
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
