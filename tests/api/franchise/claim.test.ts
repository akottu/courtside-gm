/**
 * Action: a signed-in GM claims a player off the Franchise of the Month board
 * (POST /api/franchise, { action: "claim", lotId }). Runs against the local
 * Supabase stack: real sign-in, real database, the real route.
 *
 * Shared state: the route reads the month from the clock, so the clock (Date
 * only) is frozen for the whole file at AT, a month no other test file uses.
 * Each test claims lots it inserted itself, in spots of their own (far past
 * the real board's), and checks only its own player's team and its own lots.
 * The route also tidies and refills that month's real board and finishes the
 * month before (empty); those shared rows are never asserted on. Lots a test
 * leaves open are taken off the board afterwards.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { mock } from "node:test";
import {
  LOT_LIFE_HOURS,
  START_MONEY,
  LATE_MONEY,
  franchisePlayer,
  franchisePlayers,
  lotPrice,
  planClaim,
} from "@/domain/modes/franchise";
import { GM_ROSTER_SIZE } from "@/domain/modes/fullGm";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  FRANCHISE_STARS,
  dropOwnLots,
  insertLot,
  insertTeam,
  lotOf,
  raceBefore,
  teamOf,
  writeTo,
  type LotSpec,
} from "../../helpers/economyApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/franchise/route"));
});

/** 1pm Eastern on 15 March 2025: month "2025-03", day 14 (0 is the 1st). */
const AT = new Date("2025-03-15T17:00:00Z");
const MONTH = "2025-03";
const DAY = 14;
/** What a GM joining today has to spend: the start money plus the late-joiner money. */
const MONEY = START_MONEY + LATE_MONEY * DAY;
const HOUR = 3600_000;

before(() => mock.timers.enable({ apis: ["Date"], now: AT }));
after(() => mock.timers.reset());

/** Every lot this file inserts; the ones left open are taken off the board at the end. */
const lots: string[] = [];
after(() => dropOwnLots(lots));

const STAR = FRANCHISE_STARS[0];

/** Starting state: a lot on this month's board, listed just now unless said otherwise. */
const lot = (over: Partial<LotSpec> = {}) =>
  insertLot({ month: MONTH, playerId: STAR.id, startPrice: 30, listedAt: AT, ...over }, lots);

const claim = (body: unknown, player?: TestPlayer | null) => POST(post("/api/franchise", body, player));

const asTeam = (team: Awaited<ReturnType<typeof teamOf>>) =>
  team && { roster: team.roster.map((l) => [l.player_id, l.paid]), spent: team.spent, version: team.version };

// First, on its own: any other claim or view of this month tidies the board,
// which drops an expired lot, and the claim would then be refused for that instead.
describe("claiming an expired lot", () => {
  test("a lot past its time on the board (3 days at most) can't be claimed (409) and stays unclaimed", async () => {
    const gm = await newSignedInPlayer();
    const lotId = await lot({ listedAt: new Date(AT.getTime() - LOT_LIFE_HOURS.max * HOUR) });
    assert.equal((await errorOf(await claim({ action: "claim", lotId }, gm))).status, 409);
    assert.deepEqual(await lotOf(lotId), { claimed_by: null, price_paid: null, dropped_at: null });
    assert.deepEqual(asTeam(await teamOf(MONTH, gm.id)), { roster: [], spent: 0, version: 0 });
  });
});

// The tests share no rows, so they run side by side.
describe("claiming a player off the board", { concurrency: true }, () => {
  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a GM who can afford a player claims him: the lot is theirs, he joins the roster and the price is spent", async () => {
    const gm = await newSignedInPlayer();
    const lotId = await lot({ startPrice: 30 });
    const res = await claim({ action: "claim", lotId }, gm);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.claimed.player.id, STAR.id);
    assert.equal(json.claimed.price, 30);
    assert.equal(json.me.money, MONEY - 30);
    assert.ok(!json.board.some((l: { id: string }) => l.id === lotId), "he's off the board");
    assert.deepEqual(await lotOf(lotId), { claimed_by: gm.id, price_paid: 30, dropped_at: null });
    assert.deepEqual(asTeam(await teamOf(MONTH, gm.id)), { roster: [[STAR.id, 30]], spent: 30, version: 1 });
  });

  test("the price is the server's: the lot's drops so far taken off, whatever the body says", async () => {
    const gm = await newSignedInPlayer();
    // Just under two days in: still on the board, most likely after a drop or two.
    const listedAt = new Date(AT.getTime() - (LOT_LIFE_HOURS.min - 1) * HOUR);
    const lotId = await lot({ startPrice: 40, listedAt });
    const price = lotPrice(lotId, 40, listedAt.toISOString(), AT.getTime());
    assert.ok(price > 1 && price <= 40, "not the body's $1");
    assert.equal((await claim({ action: "claim", lotId, price: 1, userId: "someone" }, gm)).status, 200);
    assert.equal((await lotOf(lotId)).price_paid, price);
    assert.deepEqual(asTeam(await teamOf(MONTH, gm.id)), { roster: [[STAR.id, price]], spent: price, version: 1 });
  });

  test("a player who wouldn't help can still be bought: paid, off the board for everyone, and the roster is the same", async () => {
    const gm = await newSignedInPlayer();
    // The 13 best, with their seasons (as claims store them), and a weak player they don't want.
    const best = [...franchisePlayers()].sort((a, b) => b.rating - a.rating).slice(0, GM_ROSTER_SIZE);
    const roster = best.map((p) => ({ player_id: p.id, season: p.season, paid: 1, at: AT.toISOString() }));
    await insertTeam(MONTH, gm.id, { joined_day: DAY, roster, spent: GM_ROSTER_SIZE });
    const weak = franchisePlayers().find((p) => {
      const listed = franchisePlayer(p.id, null);
      return p.rating < 60 && listed && !planClaim(best, listed, MONTH);
    })!;
    const lotId = await lot({ playerId: weak.id, startPrice: 4 });

    const res = await claim({ action: "claim", lotId }, gm);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.claimed.cycled, true);
    assert.equal(json.claimed.player.id, weak.id);
    assert.equal(json.claimed.price, 4);
    assert.ok(!json.board.some((l: { id: string }) => l.id === lotId), "he's off the board");
    assert.deepEqual(await lotOf(lotId), { claimed_by: gm.id, price_paid: 4, dropped_at: null });
    const team = await teamOf(MONTH, gm.id);
    assert.deepEqual(
      team!.roster.map((l) => l.player_id),
      best.map((p) => p.id),
      "the roster is the same",
    );
    assert.equal(team!.spent, GM_ROSTER_SIZE + 4);
  });

  test("on a full roster, a better player replaces the one he makes least needed", async () => {
    const gm = await newSignedInPlayer();
    const weakest = franchisePlayers()
      .filter((p) => p.rating < 70)
      .slice(0, GM_ROSTER_SIZE);
    assert.equal(weakest.length, GM_ROSTER_SIZE);
    const roster = weakest.map((p) => ({ player_id: p.id, paid: 1, at: AT.toISOString() }));
    await insertTeam(MONTH, gm.id, { joined_day: DAY, roster, spent: GM_ROSTER_SIZE });
    const lotId = await lot({ startPrice: 30 });
    const res = await claim({ action: "claim", lotId }, gm);
    assert.equal(res.status, 200);
    const cut = (await res.json()).claimed.cut.id as number;
    assert.ok(
      weakest.some((p) => p.id === cut),
      "the one cut was on the roster",
    );
    const team = (await teamOf(MONTH, gm.id))!;
    assert.equal(team.roster.length, GM_ROSTER_SIZE);
    assert.deepEqual(
      team.roster.map((l) => l.player_id).sort((a, b) => a - b),
      [...weakest.map((p) => p.id).filter((id) => id !== cut), STAR.id].sort((a, b) => a - b),
    );
    assert.equal(team.spent, GM_ROSTER_SIZE + 30);
  });

  test("players the team already had keep what they cost, including one signed before seasons were stored; only the new one costs today's price", async () => {
    const gm = await newSignedInPlayer();
    const [old, signed] = FRANCHISE_STARS.filter(
      (p, i, all) => p.id !== STAR.id && all.findIndex((q) => q.id === p.id) === i,
    );
    assert.ok(signed.season, "starting state: a player signed with his season");
    const roster = [
      { player_id: old.id, paid: 46, at: AT.toISOString() }, // no season: signed before seasons were stored
      { player_id: signed.id, season: signed.season, paid: 9, at: AT.toISOString() },
    ];
    await insertTeam(MONTH, gm.id, { joined_day: DAY, roster, spent: 55 });
    const lotId = await lot({ startPrice: 30 });
    assert.equal((await claim({ action: "claim", lotId }, gm)).status, 200);
    const team = (await teamOf(MONTH, gm.id))!;
    assert.deepEqual(
      new Map(team.roster.map((l) => [l.player_id, l.paid])),
      new Map([
        [old.id, 46],
        [signed.id, 9],
        [STAR.id, 30],
      ]),
    );
    assert.equal(team.spent, 55 + 30);
  });

  // ── Sad path: valid request, not allowed ──────────────────────────────────────

  test("a lot someone else already claimed, or one dropped from the board, can't be claimed (409)", async () => {
    const gm = await newSignedInPlayer();
    const rival = await newSignedInPlayer();
    const taken = await lot({ claimedBy: rival.id });
    const dropped = await lot({ droppedAt: new Date(AT.getTime() - HOUR) });
    for (const lotId of [taken, dropped]) {
      assert.equal((await errorOf(await claim({ action: "claim", lotId }, gm))).status, 409, lotId);
    }
    assert.equal((await lotOf(taken)).claimed_by, rival.id);
    assert.equal((await lotOf(dropped)).claimed_by, null);
    assert.deepEqual(asTeam(await teamOf(MONTH, gm.id)), { roster: [], spent: 0, version: 0 });
  });

  test("a lot from another month's board, or an id that isn't on any board, is not found (404)", async () => {
    const gm = await newSignedInPlayer();
    const lastMonth = await lot({ month: "2025-02", listedAt: new Date(AT.getTime() - 30 * 24 * HOUR) });
    for (const lotId of [lastMonth, "00000000-0000-4000-8000-000000000000", "not-a-lot-id"]) {
      assert.deepEqual(await errorOf(await claim({ action: "claim", lotId }, gm)), {
        status: 404,
        error: "That player isn't on the board.",
      });
    }
    assert.equal((await lotOf(lastMonth)).claimed_by, null);
    assert.deepEqual(asTeam(await teamOf(MONTH, gm.id)), { roster: [], spent: 0, version: 0 });
  });

  test("a player who costs more than the GM has is refused (400) and stays on the board", async () => {
    const gm = await newSignedInPlayer();
    const lotId = await lot({ startPrice: MONEY + 1 });
    assert.deepEqual(await errorOf(await claim({ action: "claim", lotId }, gm)), {
      status: 400,
      error: `He costs $${MONEY + 1} and you have $${MONEY}.`,
    });
    assert.equal((await lotOf(lotId)).claimed_by, null);
    assert.deepEqual(asTeam(await teamOf(MONTH, gm.id)), { roster: [], spent: 0, version: 0 });
  });

  test("a player already on the team is refused (400) and stays on the board", async () => {
    const gm = await newSignedInPlayer();
    await insertTeam(MONTH, gm.id, {
      joined_day: DAY,
      roster: [{ player_id: STAR.id, paid: 5, at: AT.toISOString() }],
      spent: 5,
    });
    const lotId = await lot({ startPrice: 10 });
    assert.deepEqual(await errorOf(await claim({ action: "claim", lotId }, gm)), {
      status: 400,
      error: "He's already on your team.",
    });
    assert.equal((await lotOf(lotId)).claimed_by, null);
    assert.deepEqual(asTeam(await teamOf(MONTH, gm.id)), { roster: [[STAR.id, 5]], spent: 5, version: 0 });
  });

  test("a claim whose roster write loses the version race is a 409 and gives the lot back", async () => {
    const gm = await newSignedInPlayer();
    await insertTeam(MONTH, gm.id, { joined_day: DAY, version: 4 });
    const lotId = await lot({ startPrice: 30 });
    let res: Response | undefined;
    const writes = await raceBefore(
      writeTo("franchise_teams", "PATCH", "version", ["user_id", gm.id]),
      async () => {
        // Another claim of the GM's lands first and moves the team's version on.
        const { error } = await admin
          .from("franchise_teams")
          .update({ version: 5 })
          .eq("month", MONTH)
          .eq("user_id", gm.id);
        if (error) throw new Error(error.message);
      },
      async () => {
        res = await claim({ action: "claim", lotId }, gm);
      },
    );
    assert.equal(writes, 1);
    assert.deepEqual(await errorOf(res!), { status: 409, error: "Your roster just changed. Try again." });
    assert.deepEqual(await lotOf(lotId), { claimed_by: null, price_paid: null, dropped_at: null }, "the lot is back");
    assert.deepEqual(asTeam(await teamOf(MONTH, gm.id)), { roster: [], spent: 0, version: 5 });
  });

  test("a signed-out visitor can't claim (401) and the lot stays on the board", async () => {
    const lotId = await lot();
    assert.equal((await errorOf(await claim({ action: "claim", lotId }, null))).status, 401);
    assert.equal((await lotOf(lotId)).claimed_by, null);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("a claim with no lot id or a lot id that isn't text is refused (400) and doesn't join the GM up", async () => {
    const gm = await newSignedInPlayer();
    for (const body of [{ action: "claim" }, { action: "claim", lotId: 5 }, { action: "claim", lotId: null }]) {
      assert.equal((await errorOf(await claim(body, gm))).status, 400, JSON.stringify(body));
    }
    assert.equal(await teamOf(MONTH, gm.id), null);
  });
});
