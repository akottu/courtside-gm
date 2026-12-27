"use client";

import { useEffect } from "react";
import { supabase } from "@/data/supabase";
import { reportError } from "@/data/reportError";
import { loadFeaturedGames, loadTeamOfTheWeek, type FeaturedGames, type TeamOfTheWeek } from "@/data/featuredLoaders";
import { featuredWeek } from "@/domain/progression/featuredGames";
import { readCached, useCachedState } from "./useCachedState";

/** One weekly feature. It's settled once its week has closed, so it loads once a week per browser and is kept: a
 *  visit that has this week's already doesn't ask again. Null when there's nothing to show (or no database);
 *  undefined while loading. */
function useWeekly<T>(
  name: string,
  load: (db: NonNullable<typeof supabase>) => Promise<T | null>,
): T | null | undefined {
  const week = featuredWeek(new Date()).ref;
  const key = `${name}:${week}`;
  const [value, setValue] = useCachedState<T | null>(key);
  useEffect(() => {
    // A week with nothing in it (null) asks again next visit: a game saved late can still land in it.
    const kept = readCached<T | null>(key);
    if (kept !== undefined && kept !== null) return;
    const db = supabase;
    if (!db) {
      setValue(null);
      return;
    }
    let cancelled = false;
    load(db)
      .then((v) => {
        if (!cancelled) setValue(v);
      })
      .catch((e: unknown) => {
        reportError(e, name);
        if (!cancelled) setValue(null);
      });
    return () => {
      cancelled = true;
    };
    // `load` is a module function: loading again for it would only repeat the request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, setValue]);
  return value;
}

/** Last week's Featured Games (src/domain/progression/featuredGames). */
export const useFeaturedGames = (): FeaturedGames | null | undefined =>
  useWeekly("featured-games", (db) => loadFeaturedGames(db));

/** Last week's Team of the Week. */
export const useTeamOfTheWeek = (): TeamOfTheWeek | null | undefined =>
  useWeekly("team-of-week", (db) => loadTeamOfTheWeek(db));
