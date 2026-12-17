/**
 * Action: a signed-in GM hires the head coach on the Franchise of the Month
 * board (POST /api/franchise, { action: "claim", lotId } on a coach's lot).
 * Runs against the local Supabase stack: real sign-in, real database, the
 * real route.
 *
 * Shared state: the route reads the month from the clock, so the clock (Date
 * only) is frozen for the whole file at AT, a month no other test file uses.
 * Each test hires from lots it inserted itself, in spots of their own, and
 * checks only its own player's team and lots. Lots left open are taken off the
 * board afterwards.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { mock } from "node:test";
import { LATE_MONEY, START_MONEY } from "@/domain/modes/franchise";
import { allCoaches } from "@/domain/modes/franchiseCoach";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { coachOf, dropOwnLots, insertLot, insertTeam, lotOf, type LotSpec } from "../../helpers/economyApi";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/franchise/route"));
});

/** 1pm Eastern on 15 April 2025: month "2025-04", day 14 (0 is the 1st). */
const AT = new Date("2025-04-15T17:00:00Z");
const MONTH = "2025-04";
const MONEY = START_MONEY + LATE_MONEY * 14;

before(() => mock.timers.enable({ apis: ["Date"], now: AT }));
after(() => mock.timers.reset());

const lots: string[] = [];
after(() => dropOwnLots(lots));

/** The best coach and a much weaker one. */
const BEST = [...allCoaches()].sort((a, b) => b.rating - a.rating)[0];
const WEAKER = [...allCoaches()].sort((a, b) => a.rating - b.rating)[0];

/** Starting state: a coach's lot on this month's board, listed just now. */
const coachLot = (coach: string, over: Partial<LotSpec> = {}) =>
  insertLot({ month: MONTH, coach, startPrice: 12, listedAt: AT, ...over }, lots);

const claim = (body: unknown, player?: TestPlayer | null) => POST(post("/api/franchise", body, player));

// First, on its own: any other claim or view tidies the board, which drops a lot for an unknown coach,
// and the hire would then be refused for that instead.
describe("hiring a coach who isn't in the game", () => {
  test("a lot for a coach who isn't in the game is refused (404)", async () => {
    const gm = await newSignedInPlayer();
    const lotId = await coachLot("no-such-coach");
    assert.equal((await errorOf(await claim({ action: "claim", lotId }, gm))).status, 404);
    assert.deepEqual(await coachOf(MONTH, gm.id), { coach: null, spent: 0 });
  });
});

// The tests share no rows, so they run side by side.
describe("hiring a head coach off the board", { concurrency: true }, () => {
  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a GM with no coach hires one: he's their coach, the lot is theirs, his price is spent", async () => {
    const gm = await newSignedInPlayer();
    const lotId = await coachLot(BEST.id);
    const res = await claim({ action: "claim", lotId }, gm);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.claimed.coach.id, BEST.id);
    assert.equal(json.claimed.player, null);
    assert.equal(json.me.coach.id, BEST.id);
    assert.equal(json.me.money, MONEY - 12);
    assert.ok(json.claimed.after > json.claimed.before, "the team got better");
    assert.deepEqual(await lotOf(lotId), { claimed_by: gm.id, price_paid: 12, dropped_at: null });
    assert.deepEqual(await coachOf(MONTH, gm.id), { coach: { id: BEST.id, paid: 12 }, spent: 12 });
  });

  test("hiring a better coach replaces the one they had; what the old one cost stays spent", async () => {
    const gm = await newSignedInPlayer();
    await insertTeam(MONTH, gm.id, {
      joined_day: 14,
      spent: 3,
      coach: { id: WEAKER.id, paid: 3, at: AT.toISOString() },
    });
    const lotId = await coachLot(BEST.id, { startPrice: 10 });
    const json = await (await claim({ action: "claim", lotId }, gm)).json();
    assert.equal(json.claimed.replaced.id, WEAKER.id);
    assert.deepEqual(await coachOf(MONTH, gm.id), { coach: { id: BEST.id, paid: 10 }, spent: 13 });
  });

  test("a coach who wouldn't help can still be hired: paid, off the board, and the team keeps its coach", async () => {
    const gm = await newSignedInPlayer();
    await insertTeam(MONTH, gm.id, {
      joined_day: 14,
      spent: 10,
      coach: { id: BEST.id, paid: 10, at: AT.toISOString() },
    });
    const lotId = await coachLot(WEAKER.id, { startPrice: 2 });
    const res = await claim({ action: "claim", lotId }, gm);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.claimed.cycled, true);
    assert.equal(json.claimed.coach.id, WEAKER.id);
    assert.deepEqual(await lotOf(lotId), { claimed_by: gm.id, price_paid: 2, dropped_at: null });
    assert.deepEqual(await coachOf(MONTH, gm.id), { coach: { id: BEST.id, paid: 10 }, spent: 12 });
  });

  // ── Sad path ──────────────────────────────────────────────────────────────────

  test("their own coach is refused (400) and nothing changes", async () => {
    const gm = await newSignedInPlayer();
    await insertTeam(MONTH, gm.id, {
      joined_day: 14,
      spent: 10,
      coach: { id: BEST.id, paid: 10, at: AT.toISOString() },
    });
    const lotId = await coachLot(BEST.id, { startPrice: 2 });
    const err = await errorOf(await claim({ action: "claim", lotId }, gm));
    assert.deepEqual(err, { status: 400, error: "He's already your coach." });
    assert.deepEqual(await lotOf(lotId), { claimed_by: null, price_paid: null, dropped_at: null });
    assert.deepEqual(await coachOf(MONTH, gm.id), { coach: { id: BEST.id, paid: 10 }, spent: 10 });
  });

  test("a coach the GM can't afford is refused (400) and nothing changes", async () => {
    const gm = await newSignedInPlayer();
    const lotId = await coachLot(BEST.id, { startPrice: MONEY + 1 });
    const err = await errorOf(await claim({ action: "claim", lotId }, gm));
    assert.equal(err.status, 400);
    assert.deepEqual(await lotOf(lotId), { claimed_by: null, price_paid: null, dropped_at: null });
    assert.deepEqual(await coachOf(MONTH, gm.id), { coach: null, spent: 0 });
  });
});
