import type { MissionsReport } from "@/domain/progression/missions";
import { postAsUser } from "./getAccessToken";

/**
 * The signed-in player's missions with their progress (POST /api/missions).
 * The server also pays any mission done and not yet paid.
 */
export async function fetchMissions(): Promise<MissionsReport | null> {
  const res = await postAsUser<MissionsReport>("/api/missions", {});
  if (!res.ok) throw new Error(res.error);
  return res;
}
