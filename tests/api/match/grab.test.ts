/**
 * Action: a player in a live Falling Price match grabs the player up (POST
 * /api/match, { op: "grab", id }). The server works out the price from its
 * own clock (how long since the player came up: the round's deadline minus
 * its length, src/domain/modes/fallingPrice) and the first grab wins: it
 * passes for the other side, so a later grab finds its seat taken (409). A
 * grab names the turn it's for, so one that lands after the round has moved
 * on can't take the next player.
 * Runs against the local Supabase stack.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { errorOf, newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { frozenAt } from "../../helpers/siteApi";
import { activeMatch, bidsOf, matchRequest, storedMatch } from "../../helpers/matchApi";
import {
  FALLING_COUNT_MS,
  FALLING_LEAD_IN_MS,
  FALLING_TICK_MS,
  fallingOpenPrice,
  fallingRoundMs,
} from "@/domain/modes/fallingPrice";
import { STARTING_BUDGET } from "@/domain/types";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/match/route"));
});

const grab = (id: string, player: TestPlayer | null, turn = 0) => POST(matchRequest({ op: "grab", id, turn }, player));
const START = fallingOpenPrice(STARTING_BUDGET, STARTING_BUDGET);

/**
 * Starting state: two signed-in players at the first player of a live Falling Price match,
 * `msIn` after he came up as of `at`. A price test grabs with the clock frozen at `at`
 * (grabAt), so the price is exactly the one for `msIn`, however long the setup took.
 */
async function fallingAt(msIn: number) {
  const [host, guest] = await Promise.all([newSignedInPlayer(), newSignedInPlayer()]);
  const at = new Date();
  const deadline = new Date(at.getTime() - msIn + fallingRoundMs(START)).toISOString();
  const match = await activeMatch(host.id, guest.id, {
    format: "live",
    mode: "falling-price",
    host_ready: true,
    guest_ready: true,
    round_deadline: deadline,
  });
  return { host, guest, match, at };
}

/** A grab with the server's clock frozen at `at` (Date only). */
const grabAt = (at: Date, id: string, player: TestPlayer) => frozenAt(at, () => grab(id, player));

// ── Happy path ──────────────────────────────────────────────────────────────
// The price tests freeze the process's clock, so they run one at a time, on their own.
describe("grab: the price", () => {
  test("grabbing during the countdown takes him at the opening price; the other side passes", async () => {
    const { host, match, at } = await fallingAt(0);
    const res = await grabAt(at, match.id, host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true, price: START });
    assert.deepEqual(
      (await bidsOf(match.id)).map((b) => [b.user_id === host.id ? "host" : "guest", b.passed, b.amount]).sort(),
      [
        ["guest", true, 0],
        ["host", false, START],
      ],
    );
    const after = await storedMatch(match.id);
    assert.equal(after.turn, 1, "the round resolved");
  });

  test("three ticks into the fall, he costs three dollars less", async () => {
    const msIn = FALLING_LEAD_IN_MS + 3 * FALLING_COUNT_MS + 3 * FALLING_TICK_MS + FALLING_TICK_MS / 2;
    const { guest, match, at } = await fallingAt(msIn);
    const res = await grabAt(at, match.id, guest);
    assert.deepEqual(await res.json(), { ok: true, price: START - 3 });
  });
});

describe("grab", { concurrency: true }, () => {
  // ── Sad path ────────────────────────────────────────────────────────────────

  test("the second grab is too late (409), and the first stands", async () => {
    const { host, guest, match } = await fallingAt(0);
    await grab(match.id, host);
    assert.deepEqual(await errorOf(await grab(match.id, guest)), {
      status: 409,
      error: "Too late: they grabbed him first.",
    });
    assert.equal((await bidsOf(match.id)).filter((b) => !b.passed).length, 1);
  });

  test("a grab for a turn that's already over is too late, and doesn't take the next player", async () => {
    const { host, match } = await fallingAt(0);
    assert.deepEqual(await errorOf(await grab(match.id, host, 5)), {
      status: 409,
      error: "Too late: they grabbed him first.",
    });
    assert.deepEqual(await bidsOf(match.id), []);
  });

  test("a plain bid is refused in Falling Price: you grab on the clock", async () => {
    const { host, match } = await fallingAt(0);
    const res = await POST(matchRequest({ op: "bid", id: match.id, passed: false, amount: 1 }, host));
    assert.equal((await errorOf(res)).status, 400);
    assert.deepEqual(await bidsOf(match.id), []);
  });

  // ── Invalid ─────────────────────────────────────────────────────────────────

  test("someone not in the match, or signed out, can't grab", async () => {
    const { match } = await fallingAt(0);
    const stranger = await newSignedInPlayer();
    assert.equal((await errorOf(await grab(match.id, stranger))).status, 403);
    assert.equal((await errorOf(await grab(match.id, null))).status, 401);
    assert.deepEqual(await bidsOf(match.id), []);
  });

  test("a grab that doesn't say which turn it's for is refused (400)", async () => {
    const { host, match } = await fallingAt(0);
    for (const turn of [undefined, "0", 0.5]) {
      const res = await POST(matchRequest({ op: "grab", id: match.id, turn }, host));
      assert.equal((await errorOf(res)).status, 400, String(turn));
    }
    assert.deepEqual(await bidsOf(match.id), []);
  });
});
