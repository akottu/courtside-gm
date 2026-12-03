/**
 * Action: a GM in a round-by-round draft calls time on the player up once the
 * bid clock has run out (POST /api/group, { op: "timeout", id }). Every GM who
 * owed a bid and didn't make one gets a miss (enough in a row and the CPU bids
 * for them), and the round resolves with the bids that are in. Runs against
 * the local Supabase stack: real sign-in, real database, the real route.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { cpuSeatTier } from "@/domain/cpu/cpu";
import { groupBrainBid } from "@/domain/cpu/groupBrain";
import { resolveGroupRound } from "@/domain/pvp/groupDraft";
import { missesToTakeover } from "@/domain/pvp/pvp";
import { withSeed } from "@/domain/rng";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { groupRow, groupWith, membersOf, playerSeat, roundBidsOf } from "../../helpers/groupApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const timeout = (id: unknown, player: TestPlayer | null) => POST(post("/api/group", { op: "timeout", id }, player));

const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

/**
 * Starting state: a round-by-round draft between the host (seat 0) and another
 * GM (seat 1), first player up, the bid clock at `deadline`. With `hostBid`,
 * the host has already bid $`hostBid` on this player.
 */
async function roundsGroup(deadline: string, opts: { hostBid?: number; format?: "rounds" | "live" } = {}) {
  const other = await playerSeat("Second");
  const group = await groupWith({ others: [other], status: "active", format: opts.format ?? "rounds" });
  await admin.from("group_matches").update({ round_deadline: deadline }).eq("id", group.id);
  if (opts.hostBid !== undefined) {
    await admin
      .from("group_round_bids")
      .insert({ match_id: group.id, user_id: group.host.id, turn: 0, passed: false, amount: opts.hostBid });
    await admin.from("group_members").update({ bid_turn: 0 }).eq("match_id", group.id).eq("user_id", group.host.id);
  }
  return { ...group, other, state: group.state! };
}

const memberOf = async (groupId: string, userId: string) =>
  (await membersOf(groupId)).find((m) => m.user_id === userId)!;

describe("timeout", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("after the clock runs out, a GM who bid calls time: the late GM gets a miss and the round resolves without them", async () => {
    const group = await roundsGroup(ago(60_000), { hostBid: 4 });
    const res = await timeout(group.id, group.host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    const late = await memberOf(group.id, group.other.id);
    assert.deepEqual([late.misses, late.cpu], [1, false]);
    const expected = withSeed(group.seed, () => resolveGroupRound(group.state, { 0: { passed: false, amount: 4 } }));
    const row = await groupRow(group.id);
    assert.deepEqual(row.state, expected);
    assert.equal(row.version, 1);
    assert.ok(new Date(row.round_deadline as string).getTime() > Date.now(), "the next player's clock is set");
  });

  test(`a late GM's miss number ${missesToTakeover("rounds")} hands their seat to the CPU, which bids for them`, async () => {
    const group = await roundsGroup(ago(60_000), { hostBid: 4 });
    await admin
      .from("group_members")
      .update({ misses: missesToTakeover("rounds") - 1 })
      .eq("match_id", group.id)
      .eq("user_id", group.other.id);
    assert.equal((await timeout(group.id, group.host)).status, 200);
    const late = await memberOf(group.id, group.other.id);
    assert.deepEqual([late.misses, late.cpu], [missesToTakeover("rounds"), true]);
    const cpuBid = groupBrainBid(group.state, 1, cpuSeatTier(group.other.id));
    const expected = withSeed(group.seed, () =>
      resolveGroupRound(group.state, { 0: { passed: false, amount: 4 }, 1: cpuBid }),
    );
    assert.deepEqual((await groupRow(group.id)).state, expected, "resolved with the CPU's bid for the late seat");
  });

  test("in a live draft, anyone at the table can call time, even a GM who hasn't bid", async () => {
    const group = await roundsGroup(ago(1_000), { format: "live" });
    assert.equal((await timeout(group.id, group.other.player)).status, 200);
    const row = await groupRow(group.id);
    assert.deepEqual(
      row.state,
      withSeed(group.seed, () => resolveGroupRound(group.state, {})),
    );
    assert.deepEqual(
      (await membersOf(group.id)).map((m) => m.misses),
      [1, 1],
      "both GMs missed this one",
    );
  });

  test("calling time on a draft that's finished or sealed does nothing", async () => {
    const group = await roundsGroup(ago(60_000), { hostBid: 4 });
    for (const patch of [{ status: "done" }, { format: "sealed" }]) {
      await admin
        .from("group_matches")
        .update({ status: "active", format: "rounds", ...patch })
        .eq("id", group.id);
      const res = await timeout(group.id, group.host);
      assert.deepEqual([res.status, await res.json()], [200, { ok: true }], JSON.stringify(patch));
    }
    assert.deepEqual((await groupRow(group.id)).state, group.state);
    assert.equal((await memberOf(group.id, group.other.id)).misses, 0);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("before the clock runs out, time can't be called (400): no misses, nothing resolved", async () => {
    const group = await roundsGroup(new Date(Date.now() + 60_000).toISOString(), { hostBid: 4 });
    assert.deepEqual(await errorOf(await timeout(group.id, group.host)), {
      status: 400,
      error: "The clock hasn't run out yet.",
    });
    assert.equal((await memberOf(group.id, group.other.id)).misses, 0);
    const row = await groupRow(group.id);
    assert.deepEqual([row.version, row.state], [0, group.state]);
  });

  test("in an async draft, a GM who still owes a bid can't call time (403): they may still bid", async () => {
    const group = await roundsGroup(ago(60_000), { hostBid: 4 });
    assert.deepEqual(await errorOf(await timeout(group.id, group.other.player)), {
      status: 403,
      error: "Make your own bid first.",
    });
    assert.equal((await memberOf(group.id, group.other.id)).misses, 0);
    assert.deepEqual((await groupRow(group.id)).state, group.state);
    assert.equal((await roundBidsOf(group.id)).length, 1);
  });

  test("a player who isn't in the group can't call time (403)", async () => {
    const group = await roundsGroup(ago(60_000), { hostBid: 4 });
    assert.deepEqual(await errorOf(await timeout(group.id, await newSignedInPlayer())), {
      status: 403,
      error: "You're not in this match.",
    });
    assert.deepEqual((await groupRow(group.id)).state, group.state);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a group id that isn't text up to 64 characters is refused (400), and an unknown group is not found (404)", async () => {
    const player = await newSignedInPlayer();
    for (const id of ["x".repeat(65), 5, null]) {
      assert.deepEqual(await errorOf(await timeout(id, player)), { status: 400, error: "Bad match id." }, String(id));
    }
    assert.equal((await errorOf(await timeout(randomUUID(), player))).status, 404);
  });
});
