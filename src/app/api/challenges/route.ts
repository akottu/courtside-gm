import { createLineupChallenge } from "@/server/lineupChallenges";
import { challengeRoute } from "@/server/challengeRoute";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Makes a "beat my lineup" challenge from a finished draft, signed in or as a guest.
 * POST `{ draft: { category, pool, roster, series }, name? }` → `{ id }` (src/server/lineupChallenges).
 */
export async function POST(request: Request) {
  return challengeRoute(request, createLineupChallenge);
}
