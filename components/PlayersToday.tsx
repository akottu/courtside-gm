"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

const OFFSET = 57;

/**
 * Small "X GMs active today" line. Counts distinct players who played
 * today (since midnight ET). Adds a fixed offset for social proof.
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

      // Count distinct users who played today
      const { data } = await supabase
        .from("games")
        .select("user_id")
        .gte("played_at", todayStart.toISOString());

      if (cancelled || !data) return;
      const unique = new Set((data as { user_id: string }[]).map((r) => r.user_id));
      setCount(unique.size + OFFSET);
    })();

    return () => { cancelled = true; };
  }, []);

  if (count === null) return null;

  return (
    <p className="flex items-center justify-center gap-1.5 text-xs text-neutral-500">
      <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
      {count} GMs active today
    </p>
  );
}
