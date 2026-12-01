"use client";

import { fetchAdminAnalytics } from "@/data/adminAnalytics";
import { useAsync } from "./useAsync";

/** The admin analytics report for the last `days` days, with hours for `day` (null: today). */
export function useAdminAnalytics(days: number, day: string | null, enabled: boolean) {
  return useAsync(
    () => (enabled ? fetchAdminAnalytics(days, day) : new Promise<never>(() => {})),
    [days, day, enabled],
  );
}
