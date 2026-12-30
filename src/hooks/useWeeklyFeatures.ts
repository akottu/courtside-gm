"use client";

import { useEffect } from "react";
import { supabase } from "@/data/supabase";
import { reportError } from "@/data/reportError";
import { loadWeeklyFeatures } from "@/data/weeklyFeatures";
import { featuredWeek, type ShownFeatures } from "@/domain/progression/weeklyFeatures";
import { readCached, useCachedState } from "./useCachedState";

/**
 * Last week's features (src/domain/progression/weeklyFeatures). They're settled once the week has closed, so they
 * load once a week per browser and are kept: a visit that has this week's already doesn't ask again, and neither
 * does one whose page arrived with them (`seeded`). Null when there's nothing to show (or no database); undefined
 * while loading.
 */
export function useWeeklyFeatures(seeded?: ShownFeatures | null): ShownFeatures | null | undefined {
  const week = featuredWeek(new Date()).ref;
  const key = `weekly-features:${week}`;
  const fresh = seeded && seeded.week === week ? seeded : undefined;
  const [value, setValue] = useCachedState<ShownFeatures | null>(key, fresh);
  useEffect(() => {
    // Not worked out yet (null) asks again next visit: the bots job saves them early in the week.
    const kept = readCached<ShownFeatures | null>(key);
    if ((kept !== undefined && kept !== null) || fresh) return;
    const db = supabase;
    if (!db) {
      setValue(null);
      return;
    }
    let cancelled = false;
    loadWeeklyFeatures(db)
      .then((v) => {
        if (!cancelled) setValue(v);
      })
      .catch((e: unknown) => {
        reportError(e, "weekly-features");
        if (!cancelled) setValue(null);
      });
    return () => {
      cancelled = true;
    };
  }, [key, fresh, setValue]);
  return value;
}
