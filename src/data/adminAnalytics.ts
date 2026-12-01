import type { AnalyticsReport } from "@/domain/site/analyticsReport";
import { getAccessToken } from "./getAccessToken";

/** The admin analytics report (admins only; the route checks). */
export async function fetchAdminAnalytics(days: number, day: string | null): Promise<AnalyticsReport> {
  const token = await getAccessToken();
  if (!token) throw new Error("Sign in with the admin account to see this.");
  const query = new URLSearchParams({ days: String(days), ...(day ? { day } : {}) });
  const res = await fetch(`/api/admin/analytics?${query}`, { headers: { authorization: `Bearer ${token}` } });
  const body = (await res.json().catch(() => null)) as (AnalyticsReport & { error?: string }) | null;
  if (!res.ok || !body) throw new Error(body?.error ?? "Couldn't load the report.");
  return body;
}
