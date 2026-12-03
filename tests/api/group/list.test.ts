/**
 * Action: a GM in a sealed group sends their bid list, one line per player in
 * the pool (POST /api/group, { op: "list", id, bids }). Once every GM's list
 * is in, the draft and its bracket play out. Runs against the local Supabase
 * stack: real sign-in, real database, the real route.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { playBracket, resolveGroupDraft, type GroupLine, type GroupState } from "@/domain/pvp/groupDraft";
import { withSeed } from "@/domain/rng";
import { STARTING_BUDGET } from "@/domain/types";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { groupRow, groupWith, listsOf, membersOf, playerSeat } from "../../helpers/groupApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const send = (id: unknown, bids: unknown, player: TestPlayer) =>
  POST(post("/api/group", { op: "list", id, bids }, player));

/** Starting state: a sealed draft between the host (seat 0) and another GM (seat 1), taking lists. */
async function sealedGroup() {
  const other = await playerSeat("Second GM");
  const group = await groupWith({ others: [other], status: "active", format: "sealed" });
  return { ...group, other, state: group.state! };
}

/** A list in pool order: `amount` on the first player, a pass on everyone else. */
const listFor = (state: GroupState, amount: number): GroupLine[] =>
  state.pool.map((p, i) =>
    i === 0 ? { player_id: p.id, passed: false, amount } : { player_id: p.id, passed: true, amount: 0 },
  );

const submittedOf = async (groupId: string, userId: string) =>
  (await membersOf(groupId)).find((m) => m.user_id === userId)!.submitted;

describe("list", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a GM's list is stored in pool order and they're marked submitted; the draft waits for the other list", async () => {
    const group = await sealedGroup();
    const list = listFor(group.state, STARTING_BUDGET);
    const res = await send(group.id, [...list].reverse(), group.host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.deepEqual(await listsOf(group.id), [{ user_id: group.host.id, list }]);
    assert.equal(await submittedOf(group.id, group.host.id), true);
    const row = await groupRow(group.id);
    assert.deepEqual([row.status, row.version, row.state], ["active", 1, group.state], "announced, not resolved");
  });

  test("the last list in plays the draft and the bracket: the group is done", async () => {
    const group = await sealedGroup();
    const otherList = listFor(group.state, 3);
    await admin.from("group_lists").insert({ match_id: group.id, user_id: group.other.id, list: otherList });
    await admin
      .from("group_members")
      .update({ submitted: true })
      .eq("match_id", group.id)
      .eq("user_id", group.other.id);
    const hostList = listFor(group.state, 10);
    assert.equal((await send(group.id, hostList, group.host)).status, 200);
    const expected = withSeed(group.seed, () => {
      const final = resolveGroupDraft(group.state, [hostList, otherList]);
      return { final, results: playBracket(final) };
    });
    const row = await groupRow(group.id);
    assert.equal(row.status, "done");
    assert.deepEqual(row.state, expected.final);
    assert.deepEqual(row.results, expected.results);
  });

  test("sending a list again before the draft plays replaces the first one", async () => {
    const group = await sealedGroup();
    await admin
      .from("group_lists")
      .insert({ match_id: group.id, user_id: group.host.id, list: listFor(group.state, 1) });
    await admin.from("group_members").update({ submitted: true }).eq("match_id", group.id).eq("user_id", group.host.id);
    const second = listFor(group.state, 20);
    assert.equal((await send(group.id, second, group.host)).status, 200);
    assert.deepEqual(await listsOf(group.id), [{ user_id: group.host.id, list: second }]);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a player who isn't in the group can't send a list (403) and nothing is stored", async () => {
    const group = await sealedGroup();
    const outsider = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await send(group.id, listFor(group.state, 1), outsider)), {
      status: 403,
      error: "You're not in this match.",
    });
    assert.deepEqual(await listsOf(group.id), []);
  });

  test("a group that hasn't started or has finished takes no lists (400)", async () => {
    const group = await sealedGroup();
    const list = listFor(group.state, 1);
    for (const status of ["waiting", "done"]) {
      await admin.from("group_matches").update({ status }).eq("id", group.id);
      assert.deepEqual(
        await errorOf(await send(group.id, list, group.host)),
        { status: 400, error: "This match isn't taking lists." },
        status,
      );
    }
    assert.deepEqual(await listsOf(group.id), []);
  });

  test("a round-by-round group takes no sealed lists (400)", async () => {
    const group = await groupWith({ others: [await playerSeat()], status: "active", format: "rounds" });
    assert.deepEqual(await errorOf(await send(group.id, listFor(group.state!, 1), group.host)), {
      status: 400,
      error: "This draft is played round by round.",
    });
    assert.deepEqual(await listsOf(group.id), []);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a list naming a player who isn't in the pool, or that isn't a list, is refused (400) and nothing is stored", async () => {
    const group = await sealedGroup();
    const stranger = listFor(group.state, 1);
    stranger[0] = { player_id: 987654321, passed: false, amount: 1 };
    for (const bids of [stranger, "everyone", null, { 0: stranger[1] }]) {
      assert.equal(
        (await errorOf(await send(group.id, bids, group.host))).status,
        400,
        JSON.stringify(bids).slice(0, 40),
      );
    }
    assert.deepEqual(await listsOf(group.id), []);
    assert.equal(await submittedOf(group.id, group.host.id), false);
  });

  test("a list missing a player, naming one twice, or bidding outside $0 to the budget is refused (400)", async () => {
    const group = await sealedGroup();
    const full = listFor(group.state, 1);
    const twice = [...full, full[0]]; // every player, and one of them again
    const over = listFor(group.state, STARTING_BUDGET + 1);
    const fraction = listFor(group.state, 1.5);
    for (const [what, bids] of Object.entries({ missing: full.slice(1), twice, over, fraction })) {
      assert.equal((await errorOf(await send(group.id, bids, group.host))).status, 400, what);
    }
    assert.deepEqual(await listsOf(group.id), []);
    assert.equal(await submittedOf(group.id, group.host.id), false);
  });

  test("a group id that isn't text up to 64 characters is refused (400), and an unknown group is not found (404)", async () => {
    const group = await sealedGroup();
    const list = listFor(group.state, 1);
    assert.deepEqual(await errorOf(await send("x".repeat(65), list, group.host)), {
      status: 400,
      error: "Bad match id.",
    });
    assert.equal((await errorOf(await send(randomUUID(), list, group.host))).status, 404);
  });
});
