/**
 * Action: a GM in a round-by-round group bids on (or passes on) the player up
 * now (POST /api/group, { op: "bid", id, passed, amount }). Once every GM who
 * owes a bid has one in, the round resolves. Runs against the local Supabase
 * stack: real sign-in, real database, the real route.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { resolveGroupRound, type GroupState } from "@/domain/pvp/groupDraft";
import { withSeed } from "@/domain/rng";
import { BOTS } from "@/domain/pvp/bots";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  groupRow,
  groupWith,
  guestJoins,
  guestPost,
  membersOf,
  playerSeat,
  roundBidsOf,
  startedWith,
  withCompetingWrite,
} from "../../helpers/groupApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const bid = (id: unknown, body: Record<string, unknown>, player: TestPlayer | null) =>
  POST(post("/api/group", { op: "bid", id, ...body }, player));

/** Starting state: a round-by-round draft between the host (seat 0) and another GM (seat 1), first player up. */
async function roundsGroup() {
  const other = await playerSeat("Second GM");
  const group = await groupWith({ others: [other], status: "active", format: "rounds" });
  return { ...group, other, state: group.state! };
}

/** Starting state: `userId` already bid on turn 0, as the route stores it. */
async function alreadyBid(groupId: string, userId: string, passed: boolean, amount: number) {
  await admin.from("group_round_bids").insert({ match_id: groupId, user_id: userId, turn: 0, passed, amount });
  await admin.from("group_members").update({ bid_turn: 0 }).eq("match_id", groupId).eq("user_id", userId);
}

/** Starting state: the stored draft replaced by `state`. */
const storeState = (groupId: string, state: GroupState) =>
  admin.from("group_matches").update({ state }).eq("id", groupId);

describe("bid", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a GM's bid is stored for this turn, and the round waits for the GM who hasn't bid", async () => {
    const group = await roundsGroup();
    const res = await bid(group.id, { passed: false, amount: 5 }, group.host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.deepEqual(await roundBidsOf(group.id), [{ user_id: group.host.id, turn: 0, passed: false, amount: 5 }]);
    const host = (await membersOf(group.id)).find((m) => m.user_id === group.host.id)!;
    assert.equal(host.bid_turn, 0);
    const row = await groupRow(group.id);
    assert.deepEqual([row.version, row.state], [0, group.state], "nothing resolves yet");
  });

  test("the last bid in resolves the round: a whole-budget bid beats a pass, and the next player is up", async () => {
    const group = await roundsGroup();
    const budget = group.state.seats[0].budget;
    await alreadyBid(group.id, group.other.id, true, 0);
    assert.equal((await bid(group.id, { passed: false, amount: budget }, group.host)).status, 200);
    const expected = withSeed(group.seed, () =>
      resolveGroupRound(group.state, { 0: { passed: false, amount: budget }, 1: { passed: true, amount: 0 } }),
    );
    const row = await groupRow(group.id);
    assert.equal(row.version, 1);
    assert.deepEqual(row.state, expected);
    assert.equal(row.state!.history.length, 1);
    assert.ok(row.round_deadline, "the next player's clock is set");
  });

  test("a pass is stored as a pass for $0, whatever amount comes with it", async () => {
    const group = await roundsGroup();
    assert.equal((await bid(group.id, { passed: true, amount: 7 }, group.other.player)).status, 200);
    assert.deepEqual(await roundBidsOf(group.id), [{ user_id: group.other.id, turn: 0, passed: true, amount: 0 }]);
  });

  test("bidding puts a GM the CPU was covering for back in charge: misses cleared, CPU off", async () => {
    const group = await roundsGroup();
    await admin
      .from("group_members")
      .update({ cpu: true, misses: 2 })
      .eq("match_id", group.id)
      .eq("user_id", group.other.id);
    assert.equal((await bid(group.id, { passed: false, amount: 0 }, group.other.player)).status, 200);
    const other = (await membersOf(group.id)).find((m) => m.user_id === group.other.id)!;
    assert.deepEqual([other.cpu, other.misses, other.bid_turn], [false, 0, 0]);
  });

  test("a guest in the draft bids with their guest token", async () => {
    const group = await groupWith({ format: "rounds", size: 2 });
    const guest = await guestJoins(group.id, "Visitor");
    await startedWith(
      group,
      [
        { id: group.host.id, name: "Host GM" },
        { id: guest.guestId, name: "Visitor" },
      ],
      "rounds",
    );
    const res = await POST(guestPost({ op: "bid", id: group.id, passed: false, amount: 3 }, guest));
    assert.equal(res.status, 200);
    assert.deepEqual(await roundBidsOf(group.id), [{ user_id: guest.guestId, turn: 0, passed: false, amount: 3 }]);
  });

  test("an Online bot at the table bids as soon as the GM has, so the player up is settled at once", async () => {
    const bot = BOTS[0];
    const group = await groupWith({ others: [{ id: bot.id, name: bot.name }], status: "active", format: "rounds" });
    const res = await bid(group.id, { passed: false, amount: 4 }, group.host);
    assert.equal(res.status, 200);
    const h = (await groupRow(group.id)).state!.history[0];
    assert.ok(h, "the first player was settled");
    const botBid = h.bids.find((b) => b.seat === 1)!;
    assert.equal(botBid.timedOut, undefined, "the bot bid; it didn't run out of time");
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("the bidder is whoever the token says: a userId in the body is ignored, and an outsider is refused (403)", async () => {
    const group = await roundsGroup();
    const outsider = await newSignedInPlayer();
    const res = await bid(group.id, { passed: false, amount: 5, userId: group.host.id }, outsider);
    assert.deepEqual(await errorOf(res), { status: 403, error: "You're not in this match." });
    assert.deepEqual(await roundBidsOf(group.id), []);
    assert.equal((await membersOf(group.id)).find((m) => m.user_id === group.host.id)!.bid_turn, null);
  });

  test("a second bid on the same player is refused (409) and the first one stands", async () => {
    const group = await roundsGroup();
    await alreadyBid(group.id, group.host.id, false, 4);
    assert.deepEqual(await errorOf(await bid(group.id, { passed: false, amount: 9 }, group.host)), {
      status: 409,
      error: "You've already bid on this player.",
    });
    assert.deepEqual(await roundBidsOf(group.id), [{ user_id: group.host.id, turn: 0, passed: false, amount: 4 }]);
  });

  test("a GM with no budget left can't bid (400): they bid $0 automatically", async () => {
    const group = await roundsGroup();
    const state = structuredClone(group.state);
    state.seats[0].budget = 0;
    await storeState(group.id, state);
    assert.deepEqual(await errorOf(await bid(group.id, { passed: false, amount: 0 }, group.host)), {
      status: 400,
      error: "You're out of budget, so you bid $0 automatically.",
    });
    assert.deepEqual(await roundBidsOf(group.id), []);
  });

  test("a GM with a won player still to slot can't bid until they place it (400)", async () => {
    const group = await roundsGroup();
    const state = structuredClone(group.state);
    const won = state.pool.at(-1)!;
    state.seats[0].pending = [{ player: won, paid: 3, userBid: 3, cpuBid: 0 }];
    await storeState(group.id, state);
    assert.deepEqual(await errorOf(await bid(group.id, { passed: false, amount: 1 }, group.host)), {
      status: 400,
      error: `Put ${won.name} in a roster slot first.`,
    });
    assert.deepEqual(await roundBidsOf(group.id), []);
  });

  test("a sealed-list group takes no round bids (400)", async () => {
    const group = await groupWith({ others: [await playerSeat()], status: "active", format: "sealed" });
    assert.deepEqual(await errorOf(await bid(group.id, { passed: false, amount: 1 }, group.host)), {
      status: 400,
      error: "This draft uses sealed lists.",
    });
    assert.deepEqual(await roundBidsOf(group.id), []);
  });

  test("a group that hasn't started takes no bids (400)", async () => {
    const group = await groupWith({ others: [await playerSeat()], format: "rounds" });
    assert.deepEqual(await errorOf(await bid(group.id, { passed: false, amount: 1 }, group.host)), {
      status: 400,
      error: "This draft isn't taking bids.",
    });
    assert.deepEqual(await roundBidsOf(group.id), []);
  });

  // The server cancels a round-by-round draft mid-way when every GM has left it to the CPU; its state stays.
  test("a draft cancelled part-way takes no bids (400)", async () => {
    const group = await roundsGroup();
    await admin.from("group_matches").update({ status: "cancelled" }).eq("id", group.id);
    assert.deepEqual(await errorOf(await bid(group.id, { passed: false, amount: 1 }, group.host)), {
      status: 400,
      error: "This draft isn't taking bids.",
    });
    assert.deepEqual(await roundBidsOf(group.id), []);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a bid that isn't a whole number from $0 to the GM's budget is refused (400) and nothing is stored", async () => {
    const group = await roundsGroup();
    const budget = group.state.seats[0].budget;
    for (const amount of [-1, 1.5, budget + 1, "ten", "1e9", { n: 5 }, null, true, [], "5", undefined]) {
      assert.deepEqual(
        await errorOf(await bid(group.id, { passed: false, amount }, group.host)),
        { status: 400, error: `Bid must be a whole number from $0 to $${budget}.` },
        JSON.stringify(amount),
      );
    }
    assert.deepEqual(await roundBidsOf(group.id), []);
    assert.equal((await membersOf(group.id)).find((m) => m.user_id === group.host.id)!.bid_turn, null);
  });

  test("a group id that isn't text up to 64 characters is refused (400)", async () => {
    const group = await roundsGroup();
    for (const id of ["x".repeat(65), 5, null]) {
      assert.deepEqual(
        await errorOf(await bid(id, { passed: true }, group.host)),
        { status: 400, error: "Bad match id." },
        String(id),
      );
    }
    assert.deepEqual(await roundBidsOf(group.id), []);
  });

  test("a group that doesn't exist is not found (404)", async () => {
    const player = await newSignedInPlayer();
    assert.equal((await errorOf(await bid(randomUUID(), { passed: true }, player))).status, 404);
  });
});

// ── Race (run alone: it wraps fetch) ─────────────────────────────────────────

test("when the GM's bid from another tab lands first, this one is refused (409) and the other one stands", async () => {
  const group = await roundsGroup();
  const res = await withCompetingWrite(
    { method: "POST", table: "group_round_bids", groupId: group.id },
    async () => {
      const other = await admin
        .from("group_round_bids")
        .insert({ match_id: group.id, user_id: group.host.id, turn: 0, passed: true, amount: 0 });
      assert.equal(other.error, null);
    },
    () => bid(group.id, { passed: false, amount: 6 }, group.host),
  );
  assert.deepEqual(await errorOf(res), { status: 409, error: "You've already bid on this player." });
  assert.deepEqual(await roundBidsOf(group.id), [{ user_id: group.host.id, turn: 0, passed: true, amount: 0 }]);
});
