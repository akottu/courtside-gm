import type { ActivityPage, ModeFilter } from "@/domain/site/activityFeed";
import type { Audience } from "@/domain/site/analyticsReport";
import { getAccessToken } from "./getAccessToken";

/** A page of every saved game, newest first (admins only; the route checks). */
export async function fetchAdminActivity(
  who: Audience,
  mode: ModeFilter,
  before: string | null,
): Promise<ActivityPage> {
  const token = await getAccessToken();
  if (!token) throw new Error("Sign in with the admin account to see this.");
  const query = new URLSearchParams({ who, mode, ...(before ? { before } : {}) });
  const res = await fetch(`/api/admin/activity?${query}`, { headers: { authorization: `Bearer ${token}` } });
  const body = (await res.json().catch(() => null)) as (ActivityPage & { error?: string }) | null;
  if (!res.ok || !body) throw new Error(body?.error ?? "Couldn't load the games.");
  return body;
}
