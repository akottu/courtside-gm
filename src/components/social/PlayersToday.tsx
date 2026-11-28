"use client";

import { useEffect } from "react";
import { supabase } from "@/data/supabase";
import { useCachedState } from "@/hooks/useCachedState";
import { easternDay, loadDraftsToday } from "@/data/homeLoaders";
import { useHomeSeed } from "@/components/home/HomeSeed";

/**
 * Small "X drafts today" line. Counts total games played today
 * (since midnight ET) plus a baseline bump so the number looks
 * healthy even during quiet hours.
 */
export default function PlayersToday() {
  const seed = useHomeSeed();
  const [cached, setCount] = useCachedState<number>(
    "drafts-today",
    seed && seed.day === easternDay() && seed.draftsToday !== null ? seed.draftsToday : undefined,
  );
  const count = cached ?? null;

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    void loadDraftsToday(supabase).then((n) => {
      if (!cancelled && n !== null) setCount(n);
    });
    return () => {
      cancelled = true;
    };
  }, [setCount]);

  if (count === null || count === 0) return null;

  return (
    <p className="flex items-center gap-2 text-[13px] text-neutral-400">
      <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
      {count} draft{count !== 1 ? "s" : ""} played today
    </p>
  );
}
