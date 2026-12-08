/**
 * Action: a player starts Tag Team against the CPU (POST /api/group,
 * { op: "tag_vs_cpus", category?, difficulty? }): them and a CPU partner on
 * team 1 against two CPU GMs, all at one level, started at once and played
 * one player at a time. The CPUs' bids on each player go in as he comes up,
 * so the player sees their partner's before bidding (and never the other
 * team's). The player needs Tag Team open.
 * Runs against the local Supabase stack.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { GroupState } from "@/domain/pvp/groupDraft";
import { TAG_TEAM_BUDGET, teamShares } from "@/domain/pvp/tagTeam";
import {
  errorOf,
  localPlayerClient,
  newSignedInPlayer,
  post,
  useLocalStack,
  type TestPlayer,
} from "../../helpers/localSupabase";
import { groupRow, groupsHostedBy, membersOf, roundBidsOf } from "../../helpers/groupApi";
import { openModes } from "../../helpers/modes";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const tagVsCpus = (body: Record<string, unknown>, player: TestPlayer | null) =>
  POST(post("/api/group", { op: "tag_vs_cpus", ...body }, player));

async function tagPlayer() {
  const player = await newSignedInPlayer();
  await openModes(player.id, "tag-team");
  return player;
}

describe("tag_vs_cpus", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a player starts a 2v2 with a CPU partner: running, one player at a time, $50 each", async () => {
    const player = await tagPlayer();
    const res = await tagVsCpus({ difficulty: "pro" }, player);
    assert.equal(res.status, 200);
    const { id } = (await res.json()) as { id: string };
    const row = await groupRow(id);
    assert.deepEqual([row.mode, row.format, row.status, row.size], ["tag-team", "rounds", "active", 4]);
    const members = await membersOf(id);
    assert.deepEqual(
      members.map((m) => [m.user_id === player.id ? "you" : m.user_id.split("-").slice(0, 2).join("-"), m.team]),
      [
        ["you", 0],
        ["cpu-pro", 0],
        ["cpu-pro", 1],
        ["cpu-pro", 1],
      ],
    );
    const state = row.state as GroupState;
    assert.deepEqual(state.teams, [0, 0, 1, 1]);
    assert.deepEqual(
      state.seats.map((s) => s.budget),
      [...teamShares(2), ...teamShares(2)],
    );
    assert.equal(teamShares(2)[0] * 2, TAG_TEAM_BUDGET);
  });

  test("the player's bid settles the round at once: the CPUs bid on their own", async () => {
    const player = await tagPlayer();
    const { id } = (await (await tagVsCpus({}, player)).json()) as { id: string };
    assert.equal((await POST(post("/api/group", { op: "bid", id, passed: false, amount: 3 }, player))).status, 200);
    const state = (await groupRow(id)).state as GroupState;
    assert.ok(state.history.length >= 1, "the first player was settled");
  });

  test("the CPU partner's bid on the player up is in from the start, and the player can read it", async () => {
    const player = await tagPlayer();
    const { id } = (await (await tagVsCpus({}, player)).json()) as { id: string };
    const partner = (await membersOf(id)).find((m) => m.team === 0 && m.user_id !== player.id)!;
    const { data, error } = await localPlayerClient(player)
      .from("group_round_bids")
      .select("user_id, turn")
      .eq("match_id", id);
    assert.equal(error, null);
    assert.deepEqual(data, [{ user_id: partner.user_id, turn: 0 }]);
  });

  test("after the player's bid settles a player, the partner's bid on the next one is in too", async () => {
    const player = await tagPlayer();
    const { id } = (await (await tagVsCpus({}, player)).json()) as { id: string };
    assert.equal((await POST(post("/api/group", { op: "bid", id, passed: false, amount: 2 }, player))).status, 200);
    const state = (await groupRow(id)).state as GroupState;
    const turn = state.history.length;
    const partner = (await membersOf(id)).find((m) => m.team === 0 && m.user_id !== player.id)!;
    const rows = (await roundBidsOf(id)).filter((r) => r.turn === turn);
    // A partner that spent its whole share on the first player owes no bid (about 1 game in 12).
    const broke = state.seats.find((s) => s.userId === partner.user_id)!.budget <= 0;
    assert.ok(
      state.done || broke || rows.some((r) => r.user_id === partner.user_id),
      `the partner's bid on turn ${turn} is in`,
    );
  });

  // ── Sad path ────────────────────────────────────────────────────────────────

  test("the player can't read the other team's bids on the player up, though they're in", async () => {
    const player = await tagPlayer();
    const { id } = (await (await tagVsCpus({}, player)).json()) as { id: string };
    const them = (await membersOf(id)).filter((m) => m.team === 1).map((m) => m.user_id);
    assert.deepEqual(
      (await roundBidsOf(id)).filter((r) => them.includes(r.user_id)).length,
      2,
      "the other team's CPUs have bid",
    );
    const { data } = await localPlayerClient(player).from("group_round_bids").select("user_id").eq("match_id", id);
    assert.ok(!(data ?? []).some((r) => them.includes(r.user_id as string)));
  });

  test("a player who hasn't opened Tag Team is refused, and nothing is made", async () => {
    const player = await newSignedInPlayer();
    assert.equal((await errorOf(await tagVsCpus({}, player))).status, 403);
    assert.deepEqual(await groupsHostedBy(player.id), []);
  });

  // ── Invalid ─────────────────────────────────────────────────────────────────

  test("an unknown CPU level or pool is refused (400), and signed out is 401", async () => {
    const player = await tagPlayer();
    assert.deepEqual(await errorOf(await tagVsCpus({ difficulty: "godlike" }, player)), {
      status: 400,
      error: "Unknown CPU level.",
    });
    assert.equal((await errorOf(await tagVsCpus({ category: "no-such-pool" }, player))).status, 400);
    assert.equal((await errorOf(await tagVsCpus({}, null))).status, 401);
    assert.deepEqual(await groupsHostedBy(player.id), []);
  });
});
