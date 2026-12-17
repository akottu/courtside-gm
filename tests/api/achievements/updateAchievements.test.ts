/**
 * Action: the bot pass brings one GM's achievements up to date (src/server/achievementsServer
 * updateAchievements): replays their whole history the first time and only what's new after, saves
 * each unlock for good (achievement_unlocks), pays each one made from ACHIEVEMENT_PAY_FROM on its
 * tier's coins once (coin_awards, source 'achievement'), and saves the running totals
 * (achievement_progress). Back pay (backPayAchievements) pays the earlier ones once.
 *
 * Runs against the local Supabase stack with the server's admin client. Each test makes its own
 * GM; their games are removed afterwards.
 *
 * Invalid input: n/a, nobody calls it with input: the bot pass reads stored rows.
 */
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { ACHIEVEMENT_PAY_FROM, ACHIEVEMENT_PAY_SOURCE, achievementCoins } from "@/domain/progression/achievementTiers";
import { newLocalAccount, useLocalStack } from "../../helpers/localSupabase";
import { addGames } from "../../helpers/adminCronApi";

const { admin } = useLocalStack();

const made: string[] = [];
after(async () => {
  if (made.length) await admin.from("games").delete().in("user_id", made);
});

/** Before achievements paid coins, and after (far ahead, out of every other test's windows). */
const BEFORE = "2026-12-01T12:00:00.000Z";
const AFTER = "2093-05-01T12:00:00.000Z";
const LATER = "2093-05-02T12:00:00.000Z";

async function gm(): Promise<string> {
  const id = await newLocalAccount("Achiever");
  made.push(id);
  return id;
}

async function server() {
  return import("@/server/achievementsServer");
}

/** Ending state: the GM's saved unlocks (id → when), achievement coins (id → amount), balance and progress. */
async function stateOf(id: string) {
  const { data: unlocks } = await admin
    .from("achievement_unlocks")
    .select("achievement_id, unlocked_at")
    .eq("user_id", id);
  const { data: awards } = await admin
    .from("coin_awards")
    .select("ref, amount")
    .eq("user_id", id)
    .eq("source", ACHIEVEMENT_PAY_SOURCE);
  const { data: profile } = await admin.from("profiles").select("coins").eq("id", id).single();
  const { data: progress } = await admin
    .from("achievement_progress")
    .select("last_at, totals, back_paid")
    .eq("user_id", id)
    .maybeSingle();
  return {
    unlocks: new Map(
      (unlocks ?? []).map((u) => [u.achievement_id as string, new Date(u.unlocked_at as string).toISOString()]),
    ),
    awards: new Map((awards ?? []).map((a) => [a.ref as string, a.amount as number])),
    coins: profile!.coins as number,
    progress: progress as { last_at: string; totals: { played: number; won: number }; back_paid: boolean } | null,
  };
}

test("the first time, the whole history is replayed: every unlock saved, only those from the pay date on paid", async () => {
  const id = await gm();
  await addGames([
    { user_id: id, played_at: BEFORE, user_won: false, series_result: "4-2" },
    { user_id: id, played_at: AFTER, user_won: true, series_result: "4-1" },
  ]);
  const start = (await stateOf(id)).coins;
  const { updateAchievements } = await server();

  const r = await updateAchievements(admin, id, null);
  const end = await stateOf(id);

  assert.equal(end.unlocks.get("played-1"), BEFORE, "Tip-Off: unlocked by the first game");
  assert.equal(end.unlocks.get("won-1"), AFTER, "First Banner: by the win");
  assert.deepEqual(new Set(end.unlocks.keys()), new Set(r.unlocked), "every unlock saved");
  const paidIds = r.unlocked.filter((a) => end.unlocks.get(a)! >= ACHIEVEMENT_PAY_FROM);
  assert.ok(paidIds.includes("won-1") && !paidIds.includes("played-1"));
  assert.deepEqual(end.awards, new Map(paidIds.map((a) => [a, achievementCoins(a)])), "one ledger row per paid unlock");
  const paid = paidIds.reduce((s, a) => s + achievementCoins(a), 0);
  assert.equal(r.coins, paid);
  assert.equal(end.coins, start + paid, "credited once");
  assert.equal(end.progress!.last_at && new Date(end.progress!.last_at).toISOString(), AFTER);
  assert.deepEqual([end.progress!.totals.played, end.progress!.totals.won], [2, 1]);
});

test("after that, only games since the last replay count: new unlocks saved and paid, nothing twice", async () => {
  const id = await gm();
  await addGames([{ user_id: id, played_at: AFTER, user_won: true, series_result: "4-0" }]);
  const { updateAchievements } = await server();
  await updateAchievements(admin, id, null);
  const mid = await stateOf(id);

  await addGames([{ user_id: id, played_at: LATER, user_won: true, series_result: "4-0" }]);
  const { data: row } = await admin.from("achievement_progress").select("*").eq("user_id", id).single();
  const r = await updateAchievements(admin, id, row);
  const end = await stateOf(id);

  assert.ok(!r.unlocked.some((a) => mid.unlocks.has(a)), "nothing already unlocked is unlocked again");
  assert.ok(end.unlocks.has("won-1") && end.unlocks.get("won-1") === AFTER, "the first win keeps its time");
  assert.deepEqual([end.progress!.totals.played, end.progress!.totals.won], [2, 2], "the old game isn't counted again");
  const paid = r.unlocked.reduce((s, a) => s + achievementCoins(a), 0);
  assert.equal(end.coins, mid.coins + paid);
  assert.equal(end.awards.size, mid.awards.size + r.unlocked.length);
});

test("with nothing new, a replay unlocks and pays nothing", async () => {
  const id = await gm();
  await addGames([{ user_id: id, played_at: AFTER, user_won: true }]);
  const { updateAchievements } = await server();
  await updateAchievements(admin, id, null);
  const mid = await stateOf(id);
  const { data: row } = await admin.from("achievement_progress").select("*").eq("user_id", id).single();

  const r = await updateAchievements(admin, id, row);

  assert.deepEqual(r, { unlocked: [], coins: 0 });
  const end = await stateOf(id);
  assert.deepEqual([end.unlocks, end.awards, end.coins], [mid.unlocks, mid.awards, mid.coins]);
});

test("back pay pays what was unlocked before the pay date, once, and marks the GM paid", async () => {
  const id = await gm();
  await addGames([{ user_id: id, played_at: BEFORE, user_won: true, series_result: "4-0" }]);
  const { updateAchievements, backPayAchievements } = await server();
  await updateAchievements(admin, id, null);
  const mid = await stateOf(id);
  assert.equal(mid.awards.size, 0, "nothing paid on the replay: all of it is from before the pay date");

  const coins = await backPayAchievements(admin, id);
  const again = await backPayAchievements(admin, id);
  const end = await stateOf(id);

  const owed = Array.from(mid.unlocks.keys()).reduce((s, a) => s + achievementCoins(a), 0);
  assert.ok(owed > 0);
  assert.equal(coins, owed);
  assert.equal(again, 0, "never twice");
  assert.equal(end.coins, mid.coins + owed);
  assert.equal(end.progress!.back_paid, true);
});
