/**
 * Action: a player in a live Bidding War match raises $1 or drops out on
 * their turn (POST /api/match, { op: "raise" | "drop", id, price? }). A raise
 * holds the price and hands the turn over on a fresh clock; dropping out
 * hands him to whoever holds the price. A move names the price it answers,
 * so one sent after the price moved is refused rather than applied twice.
 * Runs against the local Supabase stack.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { MatchRow } from "@/domain/pvp/pvp";
import { errorOf, newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { activeMatch, matchRequest, storedMatch } from "../../helpers/matchApi";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/match/route"));
});

const move = (op: "raise" | "drop", body: Record<string, unknown>, player: TestPlayer | null) =>
  POST(matchRequest({ op, ...body }, player));

/** Starting state: two signed-in players at the first player of a live Bidding War match, the host to move. */
async function warMatch() {
  const [host, guest] = await Promise.all([newSignedInPlayer(), newSignedInPlayer()]);
  const match = await activeMatch(host.id, guest.id, {
    format: "live",
    mode: "bidding-war",
    host_ready: true,
    guest_ready: true,
  });
  return { host, guest, match };
}

/** The parts of a match an auction move changes. */
const auction = (m: MatchRow) => ({ war: m.state?.war ?? null, turn: m.turn, version: m.version });

describe("raise and drop", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("the host raises to $1: they hold the price and it's the guest's turn, on a fresh clock", async () => {
    const { host, match } = await warMatch();
    assert.equal(match.state!.war!.turn, "user");
    const res = await move("raise", { id: match.id, price: 0 }, host);
    assert.equal(res.status, 200);
    const after = await storedMatch(match.id);
    assert.deepEqual([after.state!.war!.price, after.state!.war!.leader, after.state!.war!.turn], [1, "user", "cpu"]);
    assert.ok(new Date(after.round_deadline!).getTime() > Date.now(), "the guest's clock is running");
  });

  test("the guest drops after the host's $1: the host has him for $1 and the next auction opens", async () => {
    const { host, guest, match } = await warMatch();
    const player = match.state!.currentPlayer!.id;
    await move("raise", { id: match.id, price: 0 }, host);
    assert.equal((await move("drop", { id: match.id, price: 1 }, guest)).status, 200);
    const after = await storedMatch(match.id);
    assert.ok(after.state!.userRoster.some((e) => e?.player.id === player));
    assert.equal(after.state!.userBudget, match.state!.userBudget - 1);
    assert.equal(after.turn, 1);
    assert.deepEqual([after.state!.war!.price, after.state!.war!.turn], [0, "cpu"]);
  });

  // ── Sad path ────────────────────────────────────────────────────────────────

  test("moving on the other side's turn is refused (400) and the auction doesn't move", async () => {
    const { guest, match } = await warMatch();
    assert.deepEqual(await errorOf(await move("raise", { id: match.id }, guest)), {
      status: 400,
      error: "It's your opponent's turn.",
    });
    assert.deepEqual(auction(await storedMatch(match.id)), auction(match));
  });

  test("a move answering a price that has moved on is refused (409), not applied twice", async () => {
    const { host, guest, match } = await warMatch();
    await move("raise", { id: match.id, price: 0 }, host);
    const before = await storedMatch(match.id);
    assert.deepEqual(await errorOf(await move("raise", { id: match.id, price: 0 }, guest)), {
      status: 409,
      error: "The price moved: look again.",
    });
    assert.deepEqual(auction(await storedMatch(match.id)), auction(before));
  });

  test("a sealed bid in a Bidding War match is refused (400)", async () => {
    const { host, match } = await warMatch();
    assert.deepEqual(
      await errorOf(await POST(matchRequest({ op: "bid", id: match.id, passed: false, amount: 3 }, host))),
      {
        status: 400,
        error: "In Bidding War you raise or drop out on your turn.",
      },
    );
  });

  test("a signed-out visitor can't move (401)", async () => {
    const { match } = await warMatch();
    assert.equal((await errorOf(await move("raise", { id: match.id }, null))).status, 401);
    assert.deepEqual(auction(await storedMatch(match.id)), auction(match));
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a price that isn't a whole number is refused (400)", async () => {
    const { host, match } = await warMatch();
    for (const price of ["one", 1.5, null, [0]]) {
      assert.deepEqual(
        await errorOf(await move("raise", { id: match.id, price }, host)),
        { status: 400, error: "Say which price you're answering." },
        JSON.stringify(price),
      );
    }
    assert.deepEqual(auction(await storedMatch(match.id)), auction(match));
  });

  test("raising in a match that isn't Bidding War is refused (400)", async () => {
    const [host, guest] = await Promise.all([newSignedInPlayer(), newSignedInPlayer()]);
    const match = await activeMatch(host.id, guest.id);
    assert.deepEqual(await errorOf(await move("raise", { id: match.id }, host)), {
      status: 400,
      error: "Only Bidding War raises a dollar at a time.",
    });
  });
});
