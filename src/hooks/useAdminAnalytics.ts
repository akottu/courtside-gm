"use client";

import { fetchAdminAnalytics } from "@/data/adminAnalytics";
import { useAsync } from "./useAsync";
import { useOnReturn } from "./useOnReturn";

/** The admin analytics report for the last `days` days, with hours for `day` (null: today). */
export function useAdminAnalytics(days: number, day: string | null, enabled: boolean) {
  const state = useAsync(
    () => (enabled ? fetchAdminAnalytics(days, day) : new Promise<never>(() => {})),
    [days, day, enabled],
  );
  // Back on a page left open: load it again, so "today" is today.
  useOnReturn(state.reload);
  return state;
}
