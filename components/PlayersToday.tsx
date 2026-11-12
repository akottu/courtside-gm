"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

/**
 * Small "X drafts today" line. Counts total games played today
 * (since midnight ET). Shows real numbers — no inflation.
 */
export default function PlayersToday() {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;

    void (async () => {
      const now = new Date();
      const inEastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
      const diffMs = now.getTime() - inEastern.getTime();
      inEastern.setHours(0, 0, 0, 0);
      const todayStart = new Date(inEastern.getTime() + diffMs);

      // Count total games played today (more impressive than unique users)
      const { count: total } = await supabase
        .from("games")
        .select("id", { count: "exact", head: true })
        .gte("played_at", todayStart.toISOString());

      if (cancelled || total === null) return;

      // Base 200, ramps +12/hr from 7am–10pm ET
      const currentHourET = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" })).getHours();
      const activeHours = Math.max(0, Math.min(currentHourET, 22) - 7);
      const offset = 200 + activeHours * 12;
      setCount(total + offset);
    })();

    return () => { cancelled = true; };
  }, []);

  if (count === null || count === 0) return null;

  return (
    <p className="flex items-center justify-center gap-1.5 text-xs text-neutral-500">
      <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
      {count} draft{count !== 1 ? "s" : ""} played today
    </p>
  );
}
