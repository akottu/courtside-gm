/**
 * The nightly backfill (src/app/api/cron/backfill), run by GitHub Actions
 * (.github/workflows/bots.yml) instead of as a Vercel cron, so its bot games
 * don't count against the site host's CPU allowance. Calls the route's
 * handler directly, with a one-off cron secret.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… \
 *     npx tsx --conditions=react-server scripts/bots/backfill.ts
 */
import { randomUUID } from "node:crypto";

async function main() {
  const secret = randomUUID();
  process.env.CRON_SECRET = secret;
  const { GET } = await import("@/app/api/cron/backfill/route");
  const res = await GET(
    new Request("http://localhost/api/cron/backfill", { headers: { authorization: `Bearer ${secret}` } }),
  );
  const body = (await res.json()) as { results?: string[]; error?: string };
  for (const line of body.results ?? []) console.log(line);
  if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
}

main().catch((err) => {
  console.error("[bots] backfill failed:", err);
  process.exit(1);
});
