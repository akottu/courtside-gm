"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/data/supabase";

/** Each CPU level's current rating in a mode (they move with every rated game against people). */
export function useCpuRatings(mode: string | null): Record<string, number> {
  const [rows, setRows] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!supabase || !mode) return;
    let cancelled = false;
    setRows({});
    void supabase
      .from("cpu_ratings")
      .select("tier, rating")
      .eq("mode", mode)
      .then(({ data }) => {
        if (!cancelled)
          setRows(
            Object.fromEntries(
              ((data ?? []) as { tier: string; rating: number }[]).map((r) => [r.tier, Math.round(r.rating)]),
            ),
          );
      });
    return () => {
      cancelled = true;
    };
  }, [mode]);
  return rows;
}
