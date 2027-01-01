/**
 * Shared setup for the "beat my lineup" API tests (tests/api/challenges): a real draft to send, requests as a
 * signed-in player or as a guest (each guest with its own address, so the per-caller limit is per test), and the
 * rows a test reads back.
 */
import { randomUUID } from "node:crypto";
import { drawPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { DEFAULT_POOL, ROSTER_SIZE } from "@/domain/types";
import type { ChallengeDraftInput } from "@/domain/pvp/lineupChallenge";
import { useLocalStack, type TestPlayer } from "./localSupabase";

/** A real standard draft (ten dealt from the default pool, a fixed seed): the first five at $5, a 4-1 win. */
export function realDraft(won = true): ChallengeDraftInput {
  const pool = withSeed("challenge-api-test", () => drawPool(DEFAULT_POOL));
  return {
    category: DEFAULT_POOL,
    pool: pool.map((p) => p.id),
    roster: pool.slice(0, ROSTER_SIZE).map((p) => ({ playerId: p.id, paid: 5 })),
    series: won ? { winner: "user", userWins: 4, cpuWins: 1 } : { winner: "cpu", userWins: 2, cpuWins: 4 },
  };
}

/** A caller: a signed-in player, or a guest at its own made-up address. */
export type Caller = TestPlayer | { guest: string };
export const newGuest = (): Caller => ({ guest: `guest-${randomUUID()}` });

/** A POST as the browser sends it, from `caller`. */
export function challengePost(path: string, body: unknown, caller: Caller): Request {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...("guest" in caller ? { "x-forwarded-for": caller.guest } : { authorization: `Bearer ${caller.token}` }),
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

/** Ending state: a challenge's row as saved. */
export async function challengeRow(id: string) {
  const { data, error } = await useLocalStack()
    .admin.from("challenges")
    .select("id, creator_id, creator_name, category, pool, creator_roster, creator_series, creator_team_rating")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

/** Ending state: a challenge's tries, oldest first. */
export async function attemptsOf(challengeId: string) {
  const { data, error } = await useLocalStack()
    .admin.from("challenge_attempts")
    .select("id, user_id, name, roster, series, team_rating")
    .eq("challenge_id", challengeId)
    .order("created_at");
  if (error) throw new Error(error.message);
  return data ?? [];
}
