/**
 * One pass of the bots (src/server/botTick), run by GitHub Actions about
 * hourly (.github/workflows/bots.yml, started by cron-job.org every 59 minutes) instead of on the site, so the bots'
 * work doesn't count against the site host's CPU allowance. It also plays the
 * day's scheduled games (what the database's 10-minute call used to ask for).
 *
 *   NEXT_PUBLIC_SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… \
 *     npx tsx --conditions=react-server scripts/bots/tick.ts
 */
import { runBotTick } from "@/server/botTick";
import { getAdminClient } from "@/server/supabaseAdmin";

async function main() {
  const db = getAdminClient();
  if (!db) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  const log = await runBotTick(db, Date.now(), { schedule: true });
  for (const line of log) console.log(line);
}

main().catch((err) => {
  console.error("[bots] tick failed:", err);
  process.exit(1);
});
