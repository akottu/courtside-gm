/**
 * Action: a signed-in player opens their missions (POST /api/missions): their
 * daily, weekly and monthly missions with how far along each is, from
 * everything they've played this period (games rows, daily puzzles, group
 * games), and any mission that's done paid once. Runs against the local
 * Supabase stack; the missions are today's real draw, so the expected
 * progress is worked out with the same domain code from the plays the test made.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  checkMissions,
  currentDay,
  dayStartUtc,
  monthStartUtc,
  weekStartUtc,
  currentMonth,
  currentWeek,
  getMissions,
  getMonthlyMissions,
  getWeeklyMissions,
  type MissionPlay,
  type MissionsReport,
} from "@/domain/progression/missions";
import { COINS } from "@/domain/progression/coins";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { addGames } from "../../helpers/adminCronApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/missions/route"));
});

const missions = (player: TestPlayer | null) => POST(post("/api/missions", {}, player));
const coinsOf = async (id: string) =>
  ((await admin.from("profiles").select("coins").eq("id", id).single()).data?.coins as number) ?? 0;

/** Starting state: a player who, a minute ago, won 2 Standard games, lost a Steal game and played Beat the Number. */
async function playerWhoPlayed() {
  const player = await newSignedInPlayer();
  const at = (s: number) => new Date(Date.now() - 60_000 + s * 1000).toISOString();
  await addGames([
    { user_id: player.id, played_at: at(0), mode: "cpu", user_won: true, series_result: "4-0" },
    { user_id: player.id, played_at: at(1), mode: "steal", user_won: false },
    { user_id: player.id, played_at: at(2), mode: "cpu", user_won: true, series_result: "4-3" },
  ]);
  const res = await admin.from("beat_number_results").insert({
    day: currentDay(),
    user_id: player.id,
    picks: [1, 2, 3, 4, 5],
    cost: 18,
    won: true,
    series_result: "4-1",
    par: 20,
    created_at: at(3),
  });
  assert.equal(res.error, null);
  const plays: MissionPlay[] = [
    ["cpu", true, "4-0", 0],
    ["steal", false, "4-2", 1],
    ["cpu", true, "4-3", 2],
  ].map(([mode, won, series, s]) => ({
    played_at: at(s as number),
    kind: "draft",
    mode: mode as string,
    category: "modern-day",
    user_won: won as boolean,
    series_result: series as string,
    user_avg_rating: 80,
    cpu_avg_rating: 78,
    challenge_week: null,
  }));
  plays.push({
    played_at: at(3),
    kind: "puzzle",
    mode: "beat-the-number",
    category: null,
    user_won: true,
    series_result: "4-1",
    user_avg_rating: null,
    cpu_avg_rating: null,
    challenge_week: null,
  });
  return { player, plays };
}

/** The plays in each period as the server counts them (a test run just after midnight still agrees). */
const inPeriod = (plays: MissionPlay[], start: Date) => plays.filter((p) => p.played_at >= start.toISOString());

describe("POST /api/missions", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a player sees this period's missions, each with its progress from everything they played", async () => {
    const { player, plays } = await playerWhoPlayed();
    const res = await missions(player);
    assert.equal(res.status, 200);
    const report = (await res.json()) as MissionsReport;
    const expected = {
      daily: checkMissions(getMissions(currentDay()), inPeriod(plays, dayStartUtc())),
      weekly: checkMissions(getWeeklyMissions(currentWeek()), inPeriod(plays, weekStartUtc())),
      monthly: checkMissions(getMonthlyMissions(currentMonth()), inPeriod(plays, monthStartUtc())),
    };
    for (const period of ["daily", "weekly", "monthly"] as const) {
      assert.deepEqual(
        report[period].missions.map((m) => [m.id, m.have, m.need, m.completed]),
        expected[period].map((r) => [r.mission.id, r.progress.have, r.progress.need, r.completed]),
        period,
      );
    }
    assert.deepEqual(
      [report.daily.key, report.weekly.key, report.monthly.key],
      [currentDay(), currentWeek(), currentMonth()],
    );
  });

  test("missions done are paid once: coins and ledger rows match what's done, and a second look pays nothing", async () => {
    const { player, plays } = await playerWhoPlayed();
    const before = await coinsOf(player.id);
    const owed = (list: ReturnType<typeof checkMissions>, each: number, all: number) =>
      list.filter((r) => r.completed).length * each + (list.every((r) => r.completed) ? all : 0);
    const want =
      owed(
        checkMissions(getMissions(currentDay()), inPeriod(plays, dayStartUtc())),
        COINS.MISSION_COMPLETE,
        COINS.ALL_MISSIONS_BONUS,
      ) +
      owed(
        checkMissions(getWeeklyMissions(currentWeek()), inPeriod(plays, weekStartUtc())),
        COINS.WEEKLY_MISSION_COMPLETE,
        COINS.ALL_WEEKLY_MISSIONS_BONUS,
      ) +
      owed(
        checkMissions(getMonthlyMissions(currentMonth()), inPeriod(plays, monthStartUtc())),
        COINS.MONTHLY_MISSION_COMPLETE,
        COINS.ALL_MONTHLY_MISSIONS_BONUS,
      );

    const first = (await (await missions(player)).json()) as { paid: Record<string, number> };
    const second = (await (await missions(player)).json()) as { paid: Record<string, number> };

    assert.equal(first.paid.daily + first.paid.weekly + first.paid.monthly, want);
    assert.deepEqual(second.paid, { daily: 0, weekly: 0, monthly: 0 });
    assert.equal(await coinsOf(player.id), before + want);
    const { data } = await admin
      .from("coin_awards")
      .select("amount")
      .eq("user_id", player.id)
      .in("source", ["mission", "weekly_mission", "monthly_mission"]);
    assert.equal(
      (data ?? []).reduce((s, r) => s + (r.amount as number), 0),
      want,
    );
  });

  // ── Sad path ────────────────────────────────────────────────────────────────

  test("a player who played nothing sees every mission at zero and is paid nothing", async () => {
    const player = await newSignedInPlayer();
    const report = (await (await missions(player)).json()) as MissionsReport & { paid: Record<string, number> };
    for (const period of ["daily", "weekly", "monthly"] as const) {
      assert.equal(report[period].missions.length, 3);
      assert.ok(
        report[period].missions.every((m) => m.have === 0 && !m.completed),
        period,
      );
    }
    assert.deepEqual(report.paid, { daily: 0, weekly: 0, monthly: 0 });
  });

  test("another player's plays don't count toward yours", async () => {
    const { player: other } = await playerWhoPlayed();
    assert.ok(other.id);
    const player = await newSignedInPlayer();
    const report = (await (await missions(player)).json()) as MissionsReport;
    assert.ok(report.daily.missions.every((m) => m.have === 0));
  });

  // ── Invalid ─────────────────────────────────────────────────────────────────

  test("signed out (no token, or a made-up one) is refused (401)", async () => {
    assert.equal((await errorOf(await missions(null))).status, 401);
    assert.equal((await errorOf(await missions({ id: randomUUID(), token: "not-a-token" }))).status, 401);
  });
});
