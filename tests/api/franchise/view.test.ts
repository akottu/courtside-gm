/**
 * Action: a signed-in GM opens Franchise of the Month (POST /api/franchise,
 * { action: "view" }): today counts as a day shown, a first visit this month
 * joins the league, and the board, the league and the GM's team come back.
 * Runs against the local Supabase stack: real sign-in, real database, the real route.
 *
 * Shared state: the route reads the month from the clock, so the clock (Date
 * only) is frozen for the whole file at AT, a month only the franchise test
 * files use. Each test checks only its own player's team and check-ins. The
 * route also tidies and refills that month's real board and finishes the
 * month before (empty); the board is only checked to be there, never for
 * particular lots.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { mock } from "node:test";
import { DAILY_MONEY, LATE_MONEY, START_MONEY, daysInMonth } from "@/domain/modes/franchise";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { checkinDays, insertTeam, teamOf } from "../../helpers/economyApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/franchise/route"));
});

/** 1pm Eastern on 15 June 2025: month "2025-06", day 14 (0 is the 1st). Not the claim tests' month, nor the month after it (which would finish theirs). */
const AT = new Date("2025-06-15T17:00:00Z");
const MONTH = "2025-06";
const DAY = 14;

before(() => mock.timers.enable({ apis: ["Date"], now: AT }));
after(() => mock.timers.reset());

const view = (body: unknown, player?: TestPlayer | null) => POST(post("/api/franchise", body, player));

const asTeam = (team: Awaited<ReturnType<typeof teamOf>>) =>
  team && { joinedDay: team.joined_day, roster: team.roster, spent: team.spent, version: team.version };

describe("opening Franchise of the Month", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a first visit this month joins the league on today's day and counts today as shown", async () => {
    const gm = await newSignedInPlayer();
    const res = await view({ action: "view" }, gm);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.deepEqual(asTeam(await teamOf(MONTH, gm.id)), { joinedDay: DAY, roster: [], spent: 0, version: 0 });
    assert.deepEqual(await checkinDays(MONTH, gm.id), [DAY]);
    assert.deepEqual(json.me, {
      joinedDay: DAY,
      daysShown: 1,
      spent: 0,
      money: START_MONEY + LATE_MONEY * DAY,
      score: json.me.score,
      coach: null,
      roster: [],
    });
    assert.deepEqual([json.month, json.day, json.days], [MONTH, DAY + 1, daysInMonth(MONTH)]);
    assert.ok(Array.isArray(json.board) && json.board.length > 0, "the board is filled");
    assert.ok(
      json.league.some((t: { userId: string }) => t.userId === gm.id),
      "the GM is in the league",
    );
  });

  test("a GM who joined earlier and comes back on a new day gains that day's money and keeps their join day", async () => {
    const gm = await newSignedInPlayer();
    await insertTeam(MONTH, gm.id, { joined_day: 3, spent: 20 });
    const { error } = await admin.from("franchise_checkins").insert({ month: MONTH, user_id: gm.id, day: 3 });
    if (error) throw new Error(error.message);
    const res = await view({ action: "view" }, gm);
    assert.equal(res.status, 200);
    const { me } = await res.json();
    assert.deepEqual([me.joinedDay, me.daysShown, me.money], [3, 2, START_MONEY + LATE_MONEY * 3 + DAILY_MONEY - 20]);
    assert.deepEqual(await checkinDays(MONTH, gm.id), [3, DAY]);
    assert.deepEqual(asTeam(await teamOf(MONTH, gm.id)), { joinedDay: 3, roster: [], spent: 20, version: 0 });
  });

  test("opening it again the same day doesn't count the day twice or change the team", async () => {
    const gm = await newSignedInPlayer();
    await insertTeam(MONTH, gm.id, { joined_day: DAY });
    const { error } = await admin.from("franchise_checkins").insert({ month: MONTH, user_id: gm.id, day: DAY });
    if (error) throw new Error(error.message);
    const res = await view({ action: "view" }, gm);
    assert.equal(res.status, 200);
    assert.equal((await res.json()).me.daysShown, 1);
    assert.deepEqual(await checkinDays(MONTH, gm.id), [DAY]);
    assert.deepEqual(asTeam(await teamOf(MONTH, gm.id)), { joinedDay: DAY, roster: [], spent: 0, version: 0 });
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a signed-out visitor can't open their team (401)", async () => {
    assert.equal((await errorOf(await view({ action: "view" }, null))).status, 401);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("an unknown or missing action, or a body that isn't JSON, is refused (400) and doesn't join the GM up", async () => {
    const gm = await newSignedInPlayer();
    for (const body of [{ action: "steal" }, {}, { action: 5 }, "{not json"]) {
      assert.deepEqual(
        await errorOf(await view(body, gm)),
        { status: 400, error: "Bad request." },
        JSON.stringify(body),
      );
    }
    assert.equal(await teamOf(MONTH, gm.id), null);
    assert.deepEqual(await checkinDays(MONTH, gm.id), []);
  });
});
