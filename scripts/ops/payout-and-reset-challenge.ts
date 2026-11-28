/**
 * One-time script: pay out the current weekly challenge leaderboard
 * and clear entries so everyone starts fresh with the fixed pool.
 *
 * Run with: npx tsx scripts/ops/payout-and-reset-challenge.ts
 */

import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY env vars");
  process.exit(1);
}

const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

// Current week's challenge ID
const WEEK = "2026-W46";

// Coin rewards for top 5
const REWARDS = [1000, 500, 300, 150, 75];

async function main() {
  console.log(`Paying out weekly challenge ${WEEK} and clearing entries...\n`);

  // Fetch current standings
  const { data: standings, error } = await db.rpc("get_challenge_leaderboard", {
    p_week: WEEK,
    p_limit: 50,
  });

  if (error) {
    console.error("Failed to fetch standings:", error.message);
    process.exit(1);
  }

  if (!standings || standings.length === 0) {
    console.log("No entries found for this week.");
    process.exit(0);
  }

  console.log("Current standings:");
  for (let i = 0; i < standings.length; i++) {
    const r = standings[i] as {
      user_id: string;
      display_name: string;
      team_rating: number;
      series_result: string;
      user_won: boolean;
    };
    const reward = i < 5 ? REWARDS[i] : 0;
    console.log(
      `  ${i + 1}. ${r.display_name} — team ${Number(r.team_rating).toFixed(1)}, ${r.user_won ? "W" : "L"} ${r.series_result}${reward ? ` → +${reward} coins` : ""}`,
    );
  }

  // Award coins to top 5
  console.log("\nAwarding coins...");
  for (let i = 0; i < Math.min(5, standings.length); i++) {
    const r = standings[i] as { user_id: string; display_name: string };
    const { error: coinErr } = await db.rpc("award_coins_server", { uid: r.user_id, amount: REWARDS[i] });
    if (coinErr) {
      console.error(`  Failed to award ${REWARDS[i]} to ${r.display_name}: ${coinErr.message}`);
    } else {
      console.log(`  ✓ ${r.display_name} +${REWARDS[i]} coins`);
    }
  }

  // Delete challenge entries for this week
  console.log("\nClearing challenge entries...");
  const { error: deleteErr, count } = await db.from("games").delete({ count: "exact" }).eq("challenge_week", WEEK);

  if (deleteErr) {
    console.error("Failed to delete entries:", deleteErr.message);
  } else {
    console.log(`  ✓ Deleted ${count} challenge game entries for ${WEEK}`);
  }

  console.log("\nDone! Everyone can now play the fixed pool for the rest of the week.");
}

main().catch(console.error);
