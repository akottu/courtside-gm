import { addChallengeAttempt } from "@/server/lineupChallenges";
import { challengeRoute } from "@/server/challengeRoute";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Saves a try at a challenge, signed in or as a guest.
 * POST `{ draft: { category, pool, roster, series }, name? }` → `{ id }` (src/server/lineupChallenges).
 */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  return challengeRoute(request, (db, caller, body) => addChallengeAttempt(db, caller, params.id, body));
}
